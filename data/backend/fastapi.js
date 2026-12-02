/* Dev Recall — FastAPI interview cheat sheet.
   Sources consulted: FastAPI official docs (tutorial, advanced user guide, deployment),
   Starlette docs, Pydantic v2 docs, pydantic-settings docs, SQLAlchemy 2.0 asyncio docs,
   Uvicorn deployment docs, the ASGI spec, and common question lists (GeeksforGeeks,
   InterviewBit, roadmap.sh). Written in our own words. FastAPI is not installed here, so
   framework snippets have no `out`; every snippet with `out` is plain-stdlib Python that
   tools/check.mjs executes and must print exactly that output. */
DR.register({
  id: "fastapi",
  module: "backend",
  title: "FastAPI",
  sub: "Type-driven APIs: Pydantic, dependency injection, async, auth, testing and deployment",
  lang: "py",
  intro: "FastAPI interviews check whether you understand **what the type hints actually do** (parsing, validation, docs), how **dependency injection** works per request, and when code runs on the **event loop vs the threadpool**. Senior rounds add auth with JWT, async SQLAlchemy sessions, testing with `dependency_overrides` and production deployment. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud. The runnable snippets are small stdlib models of what FastAPI does internally.",
  quick: [
    "FastAPI = **Starlette** (ASGI routing, requests, middleware, WebSockets) + **Pydantic** (validation and serialization) + automatic **OpenAPI** docs at `/docs` and `/redoc`.",
    "**ASGI** is the async successor of WSGI: `async def app(scope, receive, send)`. It supports long-lived connections (WebSockets) and many concurrent requests per process. Uvicorn is the usual ASGI server.",
    "Parameter rules: name in the path → **path** param; simple type (`int`, `str`, `bool`…) → **query** param; Pydantic model → **JSON body**. Lists in the query need `Query()`.",
    "Bad input never reaches your code: FastAPI returns **422** with a `detail` list (`loc`, `msg`, `type`) for every failed field.",
    "Use `Annotated[int, Query(ge=1, le=100)]` style. Constraints like `ge`, `max_length` and `pattern` appear in validation **and** in the OpenAPI schema.",
    "Pydantic v2: `Field(...)`, `@field_validator`, `@model_validator`, `model_dump()`, `model_validate()`, `ConfigDict(from_attributes=True)` (was `orm_mode`).",
    "`response_model` (or the return type) **filters** the output. Use separate `UserIn` / `UserOut` models so secrets like passwords never leak.",
    "`raise HTTPException(404, detail=...)` for expected errors. Register `@app.exception_handler(MyError)` to map domain errors to responses in one place.",
    "`Depends()` builds a **graph** of dependencies per request. The same dependency is **cached** within a request unless `use_cache=False`.",
    "A dependency with `yield` is setup + teardown (DB session, lock). Code after `yield` runs **after the response** by default (`scope=\"request\"`).",
    "`async def` runs on the event loop, so never block it. A plain `def` endpoint or dependency runs in a **threadpool** (AnyIO, 40 threads by default).",
    "`BackgroundTasks` run **after the response**, in the same process. Use Celery, RQ or arq for heavy, retryable or cross-process jobs.",
    "Middleware wraps every request; the **last added is the outermost**. Use `CORSMiddleware` with explicit origins when credentials are allowed.",
    "Auth: `OAuth2PasswordBearer(tokenUrl=\"token\")` reads `Authorization: Bearer <jwt>`. Verify the signature and `exp`, then load the user in a dependency. `Security(dep, scopes=[...])` adds scopes.",
    "Use `lifespan` (an async context manager) for startup and shutdown; `@app.on_event` is deprecated. Use `pydantic-settings` `BaseSettings` for env config.",
    "Test with `TestClient` (built on HTTPX) and swap real dependencies via `app.dependency_overrides`. Deploy with `fastapi run` / `uvicorn --workers N`, or one process per container on Kubernetes."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "what-is-fastapi", t: "What FastAPI is (Starlette + Pydantic)", level: "basic",
          tldr: "A thin, type-hint-driven layer on top of Starlette and Pydantic that gives you validation, serialization and OpenAPI docs for free.",
          points: [
            "**Starlette** provides the web part: ASGI app, routing, `Request`/`Response`, middleware, WebSockets, background tasks and the test client.",
            "**Pydantic** provides the data part: parsing JSON into typed objects, validating it, and turning objects back into JSON. Pydantic v2 has a Rust core (`pydantic-core`), so it is fast.",
            "FastAPI reads your **function signature** once at startup. From the type hints it decides where each value comes from, how to validate it and how to document it.",
            "The same type hints give you **editor autocomplete** and type checking, so there is one source of truth for code, validation and docs.",
            "Install with `pip install \"fastapi[standard]\"`. That adds Uvicorn, the `fastapi` CLI (`fastapi dev` for reload, `fastapi run` for production) and other common extras.",
            "It is a **micro-framework** in scope: no ORM, no admin, no template system by default. You choose SQLAlchemy, SQLModel, Alembic and so on."
          ],
          code: {
            title: "Smallest useful app (run with: fastapi dev main.py)",
            src: `from typing import Annotated

from fastapi import FastAPI, Query
from pydantic import BaseModel

app = FastAPI(title="Shop API", version="1.0.0")


class Item(BaseModel):
    name: str
    price: float
    in_stock: bool = True


@app.get("/items/{item_id}")
async def read_item(item_id: int, q: Annotated[str | None, Query(max_length=50)] = None):
    return {"item_id": item_id, "q": q}       # dict -> JSON automatically


@app.post("/items", status_code=201)
async def create_item(item: Item) -> Item:      # body parsed + validated
    return item

# GET /items/abc  -> 422, "Input should be a valid integer"
# Docs: http://127.0.0.1:8000/docs (Swagger UI) and /redoc`
          },
          tips: [
            "FastAPI is not faster than Starlette; it **adds** work (validation, serialization) on top of it. The speed claim is relative to Flask/Django-style sync frameworks.",
            "If you are asked “why FastAPI?”, give three reasons: type-driven validation, async-first on ASGI, and free OpenAPI docs. Do not lead with benchmarks."
          ],
          qa: [
            ["What is FastAPI and what is it built on?", "**FastAPI** is a Python web framework for building APIs from standard type hints. It sits on **Starlette** for the ASGI web layer (routing, middleware, WebSockets) and on **Pydantic** for data validation and serialization.\nFrom one function signature it parses the request, validates it, converts the response and generates the **OpenAPI** schema."],
            ["What happens when a request hits a FastAPI endpoint?", "Uvicorn turns the bytes into an ASGI `scope`. Starlette middleware runs, the router matches the path, then FastAPI **solves the dependencies**, extracts and validates path, query, header, cookie and body values. If validation fails it returns **422**.\nOtherwise it calls your function, validates and serializes the return value through the response model, and sends the JSON response."],
            ["Is FastAPI a full-stack framework like Django?", "No. It is an **API micro-framework**. It has no ORM, admin, migrations or template layer built in. You pick the pieces: SQLAlchemy or SQLModel for data, Alembic for migrations, Jinja2 if you really need templates."]
          ]
        },
        {
          id: "asgi-vs-wsgi", t: "ASGI vs WSGI", level: "mid",
          tldr: "WSGI is a synchronous call-and-return interface. ASGI is an async, event-based interface that also handles WebSockets and long-lived connections.",
          points: [
            "**WSGI** (PEP 3333): `app(environ, start_response)` returns an iterable body. One request holds one worker thread or process until it finishes.",
            "**ASGI**: `async def app(scope, receive, send)`. The server passes a `scope` dict (type, path, headers) and two async callables to receive and send **events**.",
            "Because it is async, one process can keep **thousands of idle connections** open while waiting on I/O. That makes WebSockets, SSE and streaming natural.",
            "ASGI has three scope types: `http`, `websocket` and `lifespan` (startup and shutdown events).",
            "Servers: WSGI → Gunicorn, uWSGI. ASGI → **Uvicorn**, Hypercorn, Granian. Frameworks: WSGI → Flask, classic Django. ASGI → Starlette, FastAPI, Django (ASGI mode), Quart.",
            "ASGI gives concurrency, not parallelism. CPU-bound work still needs more **processes** (workers) because of the GIL."
          ],
          table: {
            title: "WSGI vs ASGI",
            head: ["Aspect", "WSGI", "ASGI"],
            rows: [
              ["Interface", "`app(environ, start_response)`", "`await app(scope, receive, send)`"],
              ["Concurrency model", "Thread or process per request", "Event loop; many requests per thread"],
              ["WebSockets / SSE", "Not part of the spec", "Built in (`websocket` scope, streaming)"],
              ["Startup/shutdown hooks", "Not standard", "`lifespan` protocol"],
              ["Typical servers", "Gunicorn, uWSGI", "Uvicorn, Hypercorn, Granian"],
              ["Typical frameworks", "Flask, Django (WSGI)", "FastAPI, Starlette, Django (ASGI)"]
            ]
          },
          code: {
            title: "A complete ASGI app driven by a fake server, next to a WSGI app",
            src: `import asyncio


async def app(scope, receive, send):          # a complete ASGI application
    assert scope["type"] == "http"
    request = await receive()                 # body arrives as events
    body = b"you sent " + request["body"] + b" to " + scope["path"].encode()
    await send({"type": "http.response.start", "status": 200,
                "headers": [(b"content-type", b"text/plain")]})
    await send({"type": "http.response.body", "body": body})


def wsgi_app(environ, start_response):        # WSGI: sync, one call, one return
    start_response("200 OK", [("Content-Type", "text/plain")])
    return [b"hello from " + environ["PATH_INFO"].encode()]


async def fake_server():
    sent = []

    async def receive():
        return {"type": "http.request", "body": b"ping", "more_body": False}

    async def send(message):
        sent.append(message)

    scope = {"type": "http", "method": "POST", "path": "/echo", "headers": []}
    await app(scope, receive, send)
    for m in sent:
        print(m["type"], m.get("status", m.get("body")))


asyncio.run(fake_server())
print(wsgi_app({"PATH_INFO": "/old"}, lambda status, headers: print("WSGI", status)))`,
            out: `http.response.start 200
http.response.body b'you sent ping to /echo'
WSGI 200 OK
[b'hello from /old']`
          },
          tips: [
            "“ASGI means fast” is only true for **I/O-bound** work with async drivers. A blocking call inside `async def` makes ASGI worse than WSGI.",
            "Mounting a WSGI app (an old Flask app) inside FastAPI is possible with `WSGIMiddleware`, which is handy for gradual migrations."
          ],
          qa: [
            ["What is the difference between WSGI and ASGI?", "**WSGI** is a synchronous interface: the server calls `app(environ, start_response)` and waits for a body, so each in-flight request ties up a thread or process.\n**ASGI** is asynchronous and event-based: `await app(scope, receive, send)`. One event loop can serve many requests concurrently, and the spec also covers WebSockets and lifespan events."],
            ["Why can't Flask (WSGI) do WebSockets natively?", "WSGI models a request as **one call that returns one response**. There is no way to keep a two-way connection open and push messages later. ASGI's `receive`/`send` event channels were designed for exactly that, so WebSockets are a first-class scope type."],
            ["Does ASGI make CPU-heavy endpoints faster?", "No. ASGI gives **concurrency for I/O waits**, not parallel CPU. Python's GIL still lets one thread run Python code at a time. For CPU work, use more worker processes, a process pool, or a task queue."]
          ],
          hood: {
            impl: "Uvicorn parses HTTP bytes into an ASGI `scope`, then awaits the app. FastAPI is just the innermost layer of a Starlette middleware stack.",
            diagram: `Client ──HTTP bytes──► Uvicorn (event loop, httptools/h11)
                          │ builds scope + receive/send
                          ▼
        ┌──────────────────────────────────────────┐
        │ ServerErrorMiddleware   (500 fallback)   │
        │  ┌────────────────────────────────────┐  │
        │  │ user middleware (CORS, GZip, ...)  │  │
        │  │  ┌──────────────────────────────┐  │  │
        │  │  │ ExceptionMiddleware          │  │  │
        │  │  │  Router → APIRoute           │  │  │
        │  │  │   solve deps, validate (422) │  │  │
        │  │  │   call endpoint              │  │  │
        │  │  │   validate + serialize out   │  │  │
        │  │  └──────────────────────────────┘  │  │
        │  └────────────────────────────────────┘  │
        └──────────────────────────────────────────┘
                          │ send(start) → send(body)
                          ▼
                       Client`,
            points: [
              "`HTTPException` and custom handlers are handled by **ExceptionMiddleware**; unhandled errors fall through to **ServerErrorMiddleware**, which returns 500.",
              "The route's dependency graph and Pydantic validators are prepared once at startup, so per-request work is mostly running them."
            ]
          }
        },
        {
          id: "params", t: "Path, query and body parameters", level: "basic",
          tldr: "FastAPI decides where each argument comes from by its name and type, then converts and validates it.",
          points: [
            "**Path params** are declared in the route (`/items/{item_id}`) and in the signature. They are always required.",
            "**Query params** are other arguments with simple types. A default value makes them optional; no default makes them required.",
            "**Body**: an argument typed as a Pydantic model is read from the JSON body. Several models become keys of one JSON object. `Body(embed=True)` wraps a single one.",
            "Other sources need explicit markers: `Header()`, `Cookie()`, `Form()` (needs `python-multipart`), `File()`/`UploadFile`.",
            "Add rules with `Annotated`: `Path(ge=1)`, `Query(min_length=3, max_length=50, pattern=\"^[a-z]+$\")`, `alias`, `deprecated=True`, and descriptions for docs.",
            "Values are **converted** from strings: `\"42\"` → `42`, `\"true\"`/`\"1\"`/`\"yes\"` → `True`. Enums restrict values to a fixed set.",
            "Route order matters: declare `/users/me` **before** `/users/{user_id}`, or `me` will be parsed as an id and fail with 422."
          ],
          table: {
            title: "Where does the value come from?",
            head: ["Declared as", "Source", "Example"],
            rows: [
              ["Name in the path template", "Path", "`def get(item_id: int)` with `/items/{item_id}`"],
              ["`int`, `str`, `float`, `bool`, enum", "Query string", "`?limit=10&active=true`"],
              ["`list[str]` with `Query()`", "Repeated query keys", "`?tag=a&tag=b`"],
              ["Pydantic `BaseModel`", "JSON body", "`def create(item: Item)`"],
              ["`Header()`, `Cookie()`", "Headers / cookies", "`user_agent: Annotated[str, Header()]`"],
              ["`Form()`, `UploadFile`", "Form / multipart", "Login forms, file uploads"]
            ]
          },
          code: [
            {
              title: "Params with Annotated validation",
              src: `from enum import Enum
from typing import Annotated

from fastapi import Body, FastAPI, Header, Path, Query
from pydantic import BaseModel

app = FastAPI()


class Sort(str, Enum):
    newest = "newest"
    price = "price"


class Item(BaseModel):
    name: str
    price: float


@app.get("/users/me")                         # must come before /users/{user_id}
async def me():
    return {"user": "current"}


@app.put("/shops/{shop_id}/items/{item_id}")
async def update_item(
    shop_id: Annotated[int, Path(ge=1)],
    item_id: Annotated[int, Path(ge=1)],
    item: Item,                                         # JSON body
    note: Annotated[str, Body(max_length=200)] = "",    # extra body key
    tags: Annotated[list[str], Query()] = [],           # ?tags=a&tags=b
    sort: Sort = Sort.newest,                           # enum query param
    x_request_id: Annotated[str | None, Header()] = None,  # X-Request-Id header
):
    return {"shop": shop_id, "item": item_id, "data": item, "tags": tags}`
            },
            {
              title: "Model of FastAPI's rules using only the standard library",
              src: `import inspect
import re
from typing import List, Optional, Union, get_type_hints


class Item:  # stands in for a Pydantic BaseModel
    pass


def update_item(item_id: int, item: Item, q: Optional[str] = None,
                tags: Optional[List[str]] = None, limit: int = 10):
    ...


def base_type(t):
    if getattr(t, "__origin__", None) is Union:   # Optional[X] is Union[X, None]
        return t.__args__[0]
    return t


def classify(path, fn):
    path_names = set(re.findall(r"{(\\w+)}", path))
    hints = get_type_hints(fn)
    for name, p in inspect.signature(fn).parameters.items():
        if name in path_names:
            kind = "path"
        elif base_type(hints[name]) in (int, float, str, bool):
            kind = "query"
        else:
            kind = "body"   # models, and lists unless wrapped in Query()
        required = p.default is inspect.Parameter.empty
        print(f"{name:<8} -> {kind:<5} required={required}")


def coerce(raw, t):
    try:
        return t(raw)
    except ValueError:
        return "422 Unprocessable Content"


classify("/items/{item_id}", update_item)
print(coerce("42", int), "|", coerce("abc", int))`,
              out: `item_id  -> path  required=True
item     -> body  required=True
q        -> query required=False
tags     -> body  required=False
limit    -> query required=False
42 | 422 Unprocessable Content`
            }
          ],
          tips: [
            "A `list[str]` parameter **without** `Query()` is treated as a request body, not a query list. This surprises many people.",
            "`Header()` converts underscores to hyphens: `x_request_id` reads the `X-Request-Id` header. Headers are case-insensitive.",
            "`Optional[str]` / `str | None` only says the value may be `None`. It is the **default value** that makes a parameter optional."
          ],
          qa: [
            ["How does FastAPI know if a parameter is path, query or body?", "By **name and type**. If the name appears in the path template, it is a path parameter. If the type is a simple scalar (int, str, float, bool, enum), it is a query parameter. If it is a Pydantic model, it is read from the JSON body. Anything else needs an explicit marker such as `Query()`, `Header()`, `Body()` or `Form()`."],
            ["What happens if a client sends `/items/abc` when `item_id: int`?", "FastAPI cannot convert `abc` to int, so it never calls your function. It returns **422 Unprocessable Content** with a JSON `detail` list. Each entry has `loc` (for example `[\"path\", \"item_id\"]`), `msg` and `type`, so the client knows exactly which field failed."],
            ["How do you make a query parameter required, optional or with a default?", "No default → **required** (`q: str`). Default `None` → optional (`q: str | None = None`). Any other default → optional with that value (`limit: int = 10`). Validation rules go in `Annotated[int, Query(ge=1, le=100)]`."],
            ["Why does `/users/me` return 422 in my app?", "Probably because `/users/{user_id}` is declared **first**. Routes are matched in order, so `me` is captured as `user_id` and fails the int conversion. Declare fixed paths before parameterised ones."]
          ]
        },
        {
          id: "pydantic-models", t: "Pydantic v2 models & response_model", level: "mid",
          tldr: "Pydantic models describe the shape of data in and out. `response_model` validates and filters what you return.",
          points: [
            "A model is a class extending `BaseModel` with typed fields. Defaults make fields optional. Nested models and `list[Model]` work naturally.",
            "`Field()` adds constraints and metadata: `gt`, `ge`, `max_length`, `pattern`, `default_factory`, `alias`, `description`, `examples`.",
            "`@field_validator(\"name\")` checks or transforms one field. `@model_validator(mode=\"after\")` checks rules across fields (such as `start < end`).",
            "v2 method names: `model_dump()` (was `.dict()`), `model_dump_json()`, `model_validate()` (was `parse_obj`), `model_copy(update=...)`, `model_json_schema()`.",
            "`model_config = ConfigDict(from_attributes=True)` lets you build a model from an ORM object (was `orm_mode`). `extra=\"forbid\"` rejects unknown keys.",
            "**`response_model`** (or a return type annotation) validates the output, **drops fields not in the model**, and documents the response schema.",
            "Use `response_model_exclude_unset=True` or `model_dump(exclude_unset=True)` for PATCH, so only fields the client actually sent are applied."
          ],
          table: {
            title: "Pydantic v1 → v2 names you should know",
            head: ["v1", "v2", "Notes"],
            rows: [
              ["`.dict()`, `.json()`", "`.model_dump()`, `.model_dump_json()`", "Old names still exist but are deprecated"],
              ["`parse_obj()`", "`model_validate()`", "`model_validate_json()` parses a JSON string"],
              ["`@validator`", "`@field_validator`", "Must be a classmethod-style validator"],
              ["`@root_validator`", "`@model_validator`", "`mode=\"before\"` or `\"after\"`"],
              ["`class Config: orm_mode`", "`model_config = ConfigDict(from_attributes=True)`", "Read from object attributes"],
              ["`Field(regex=...)`", "`Field(pattern=...)`", "Regex constraint renamed"]
            ]
          },
          code: {
            title: "Input/output models, validators and response_model",
            src: `from datetime import date
from typing import Annotated

from fastapi import FastAPI
from pydantic import (BaseModel, ConfigDict, EmailStr, Field,
                      field_validator, model_validator)

app = FastAPI()


class UserBase(BaseModel):
    email: EmailStr                               # needs pydantic[email]
    full_name: Annotated[str, Field(min_length=1, max_length=80)]


class UserIn(UserBase):
    password: Annotated[str, Field(min_length=8)]

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        return v.strip().title()


class UserOut(UserBase):
    model_config = ConfigDict(from_attributes=True)   # accept ORM objects
    id: int


class Booking(BaseModel):
    model_config = ConfigDict(extra="forbid")
    start: date
    end: date

    @model_validator(mode="after")
    def check_dates(self):
        if self.end <= self.start:
            raise ValueError("end must be after start")
        return self


@app.post("/users", response_model=UserOut, status_code=201)
async def create_user(user: UserIn):
    saved = {"id": 1, **user.model_dump()}      # contains password
    return saved                                 # password filtered out by UserOut`
          },
          tips: [
            "If the return annotation is a model but you return a dict or ORM object, FastAPI still validates it against the model. Use `response_model=` when the annotation and the real return type differ.",
            "`response_model=None` turns off response validation (for example when returning a `Response` directly).",
            "Raising `ValueError` inside a validator becomes a **422**, not a 500. Do not raise `HTTPException` inside validators."
          ],
          qa: [
            ["What does `response_model` do?", "Three things: it **validates** the returned data against the model, **filters** out any fields not declared in the model (so a password hash in your dict is dropped), and **documents** the response schema in OpenAPI. You can return a dict or ORM object and FastAPI converts it."],
            ["Why use separate input and output models?", "The input model contains fields the client sends (such as `password`). The output model contains what is safe to show (such as `id`, no password). Sharing one model risks **leaking secrets** or letting clients set fields like `id` or `is_admin`. A common pattern is `UserBase`, `UserCreate`, `UserUpdate`, `UserOut`."],
            ["Difference between `field_validator` and `model_validator`?", "`@field_validator` runs for **one field** and gets its value, for example to normalize an email. `@model_validator` sees the **whole model**; `mode=\"after\"` is used for cross-field rules like `end > start`, and `mode=\"before\"` can reshape raw input before field validation."],
            ["How do you implement PATCH correctly?", "Make every field optional in an update model, then use `update.model_dump(exclude_unset=True)` so you only get fields the client actually sent. Apply them to the stored object, or use `stored.model_copy(update=data)`. Without `exclude_unset`, missing fields would overwrite data with defaults."]
          ]
        },
        {
          id: "errors", t: "Status codes, HTTPException & exception handlers", level: "basic",
          tldr: "Set success codes on the decorator, raise `HTTPException` for expected errors, and map domain exceptions with handlers.",
          points: [
            "Set the success code with `status_code=201` (or `status.HTTP_201_CREATED`) on the decorator. Use `204` for delete with no body.",
            "`raise HTTPException(status_code=404, detail=\"Item not found\")` stops the request. `detail` can be any JSON-able value; `headers` can be added (for example `WWW-Authenticate`).",
            "Validation errors raise `RequestValidationError`, which becomes **422** with a list of errors.",
            "`@app.exception_handler(MyDomainError)` turns your own exceptions into responses, so service code does not need to know about HTTP.",
            "To change the format of all HTTP errors, register a handler for **Starlette's** `HTTPException`; it also catches FastAPI's subclass and internal 404/405 errors.",
            "Unhandled exceptions become **500** and are logged; the client sees a generic message."
          ],
          table: {
            title: "Status codes interviewers expect you to pick correctly",
            head: ["Code", "Meaning", "Typical FastAPI use"],
            rows: [
              ["200 / 201 / 204", "OK / Created / No Content", "GET, POST that creates, DELETE"],
              ["400", "Bad Request", "Business rule failed (\"email already used\")"],
              ["401", "Unauthenticated", "Missing/invalid token, with `WWW-Authenticate: Bearer`"],
              ["403", "Forbidden", "Logged in but not allowed (missing role or scope)"],
              ["404 / 409", "Not Found / Conflict", "Missing resource / duplicate or version conflict"],
              ["422", "Unprocessable Content", "Automatic request validation failure"],
              ["500", "Server error", "Unhandled exception"]
            ]
          },
          code: {
            title: "HTTPException plus custom and validation handlers",
            src: `from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

app = FastAPI()


class OutOfStock(Exception):
    def __init__(self, sku: str):
        self.sku = sku


@app.exception_handler(OutOfStock)
async def out_of_stock_handler(request: Request, exc: OutOfStock):
    return JSONResponse(status_code=409,
                        content={"error": "out_of_stock", "sku": exc.sku})


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(status_code=422,
                        content={"error": "invalid_input", "fields": exc.errors()})


@app.post("/orders/{sku}", status_code=status.HTTP_201_CREATED)
async def order(sku: str):
    if sku == "missing":
        raise HTTPException(status_code=404, detail="Unknown SKU")
    if sku == "sold-out":
        raise OutOfStock(sku)               # handled by out_of_stock_handler
    return {"sku": sku, "status": "placed"}`
          },
          tips: [
            "Do not `return HTTPException(...)`; it must be **raised**. Returning it sends it as a normal 200 body.",
            "Keep error bodies consistent across the API (same keys everywhere). Clients and frontends depend on that."
          ],
          qa: [
            ["Difference between 401 and 403?", "**401 Unauthorized** really means unauthenticated: no token or an invalid one. Send `WWW-Authenticate: Bearer`. **403 Forbidden** means the server knows who you are, but you lack permission, such as a missing role or scope."],
            ["When does FastAPI return 422 and can you change it?", "When request data fails conversion or validation (path, query, body, headers). FastAPI raises `RequestValidationError` and its default handler returns **422** with `detail`. You can override it with `@app.exception_handler(RequestValidationError)` to change the format or status."],
            ["How do you keep HTTP concerns out of the service layer?", "Raise **domain exceptions** (`NotFound`, `OutOfStock`) in services and register `@app.exception_handler` for each to map them to status codes. The services stay reusable from CLIs or workers, and the HTTP mapping lives in one place."]
          ]
        }
      ]
    },
    {
      g: "Dependency injection & concurrency",
      items: [
        {
          id: "dependencies", t: "Dependency injection with Depends", level: "mid",
          tldr: "`Depends(fn)` tells FastAPI to call `fn` first, with its own resolved parameters, and pass the result in.",
          points: [
            "A dependency is any callable: a function, an `async` function or a **class** (its `__init__` params are resolved). It can declare query params, headers, bodies and other dependencies.",
            "Dependencies form a **graph**. FastAPI resolves sub-dependencies first, then the parent, then the endpoint.",
            "**Per-request caching**: if the same dependency appears several times in one request's graph, it runs **once** and the value is reused. `Depends(fn, use_cache=False)` disables that.",
            "Reuse with type aliases: `CurrentUser = Annotated[User, Depends(get_current_user)]`, then `def ep(user: CurrentUser)`.",
            "Attach dependencies for side effects only (auth checks, rate limits) via `dependencies=[Depends(verify_key)]` on a route, a router or the whole app.",
            "Dependencies are how you share DB sessions, settings, current user, pagination and permission checks, and how tests **swap** them via `dependency_overrides`."
          ],
          code: [
            {
              title: "Sub-dependencies, class dependency, global dependency",
              src: `from typing import Annotated

from fastapi import Depends, FastAPI, Header, HTTPException, Query


async def verify_api_key(x_api_key: Annotated[str, Header()]):
    if x_api_key != "secret":
        raise HTTPException(status_code=401, detail="Bad API key")


app = FastAPI(dependencies=[Depends(verify_api_key)])   # runs for every route


class Pagination:                       # a class works as a dependency
    def __init__(self, page: Annotated[int, Query(ge=1)] = 1,
                 size: Annotated[int, Query(ge=1, le=100)] = 20):
        self.offset = (page - 1) * size
        self.limit = size


def get_db():
    ...                                 # see the yield section


def get_current_user(db=Depends(get_db), authorization: str = Header()):
    ...                                 # sub-dependency on get_db


PageDep = Annotated[Pagination, Depends()]          # Depends() uses the type
UserDep = Annotated[dict, Depends(get_current_user)]


@app.get("/orders")
async def list_orders(page: PageDep, user: UserDep, db=Depends(get_db)):
    # get_db ran only once: get_current_user and the endpoint share it
    return {"offset": page.offset, "limit": page.limit}`
            },
            {
              title: "Model of the resolver: graph, per-request cache, yield cleanup",
              src: `import inspect
from contextlib import ExitStack, contextmanager


class Depends:
    def __init__(self, dependency):
        self.dependency = dependency


calls = []


def get_settings():
    calls.append("settings")
    return {"db_url": "sqlite://"}


def get_db(settings=Depends(get_settings)):
    print("open db", settings["db_url"])
    try:
        yield "session-1"
    finally:
        print("close db")


def get_user(db=Depends(get_db), settings=Depends(get_settings)):
    return f"alice (loaded with {db})"


def endpoint(user=Depends(get_user), db=Depends(get_db)):
    return {"user": user, "db": db}


def solve(fn, cache, stack):
    kwargs = {}
    for name, param in inspect.signature(fn).parameters.items():
        dep = param.default
        if isinstance(dep, Depends):
            if dep.dependency not in cache:          # per-request cache
                cache[dep.dependency] = solve(dep.dependency, cache, stack)
            kwargs[name] = cache[dep.dependency]
    if inspect.isgeneratorfunction(fn):              # yield dependency
        return stack.enter_context(contextmanager(fn)(**kwargs))
    return fn(**kwargs)


with ExitStack() as stack:                           # one request
    response = solve(endpoint, {}, stack)
    print("send response", response)
print("get_settings ran", len(calls), "time(s)")`,
              out: `open db sqlite://
send response {'user': 'alice (loaded with session-1)', 'db': 'session-1'}
close db
get_settings ran 1 time(s)`
            }
          ],
          tips: [
            "Pass the function, do not call it: `Depends(get_db)`, not `Depends(get_db())`.",
            "The cache is **per request**, not global. For an app-wide singleton (settings, HTTP client), use `@lru_cache` on the dependency or create it in `lifespan`."
          ],
          qa: [
            ["What is dependency injection in FastAPI and why use it?", "You declare what a function **needs** (`db = Depends(get_db)`), and FastAPI **creates and passes** it on each request. It removes repeated code (auth, DB sessions, pagination), keeps endpoints small, and makes testing easy because any dependency can be replaced with `app.dependency_overrides`."],
            ["If two dependencies both depend on `get_db`, how many sessions are created?", "**One** per request. FastAPI caches each dependency's result within a request, keyed by the callable (and security scopes). Both consumers get the same session, which is what you want for one transaction. Use `Depends(get_db, use_cache=False)` if you truly need a separate instance."],
            ["How do you apply an auth check to every route in a router without adding a parameter?", "Use `APIRouter(dependencies=[Depends(require_admin)])` or `app.include_router(router, dependencies=[...])`. The dependency runs for each route, and if it raises `HTTPException` the request stops. Its return value is ignored."],
            ["Can a class be a dependency?", "Yes. FastAPI inspects `__init__` and resolves its parameters like a function. `Annotated[Pagination, Depends()]` is shorthand for `Depends(Pagination)`. You can also make an instance with `__call__` to build **parameterised dependencies**, such as `RoleChecker([\"admin\"])`."]
          ],
          hood: {
            impl: "At startup FastAPI builds a `Dependant` tree from each endpoint signature. Per request, `solve_dependencies` walks it depth-first with a cache dict and an `AsyncExitStack`.",
            diagram: `GET /orders ─► solve_dependencies(cache = {})
                     │
   list_orders(page=Depends(), user=Depends(get_current_user),
               db=Depends(get_db))
        │                    │                         │
        ▼                    ▼                         │
   Pagination(page,size)  get_current_user(db=...)     │
                             │                         │
                             └──────► get_db() ◄───────┘
                                        │  first call runs it;
                                        │  second is a cache hit
                                        ▼
                     yield session ─► AsyncExitStack
                     (cleanup runs after the response)`,
            points: [
              "The cache key is the dependency callable plus its security scopes, so the same function with different `Security` scopes runs separately.",
              "Sync dependencies run in the threadpool, async ones on the loop; both can be mixed freely in one graph.",
              "`yield` dependencies are wrapped as context managers and pushed onto an exit stack, which unwinds in reverse order."
            ]
          }
        },
        {
          id: "yield-dependencies", t: "Dependencies with yield (setup and teardown)", level: "mid",
          tldr: "Code before `yield` is setup, the yielded value is injected, and code after `yield` is cleanup that always runs.",
          points: [
            "Typical use: open a DB session or transaction, acquire a lock or a client, `yield` it, and close it in `finally`.",
            "Wrap the `yield` in `try/except/finally`. Exceptions raised in the endpoint or other dependencies are **thrown back** into the dependency at the `yield` point.",
            "If you catch an exception after `yield`, **re-raise** it (or raise another one). Swallowing it hides the error: the client gets a 500 with no server log.",
            "Exit code runs in **reverse order** of setup, so a dependency can still use its sub-dependencies during cleanup.",
            "By default (`scope=\"request\"`) the exit code runs **after the response is sent**. Recent FastAPI versions add `Depends(dep, scope=\"function\")` to clean up right after the endpoint returns, before the response.",
            "Use `yield` exactly once per dependency. FastAPI wraps it with `contextmanager`/`asynccontextmanager` internally."
          ],
          code: {
            title: "Transaction-per-request dependency",
            src: `from typing import Annotated

from fastapi import Depends, FastAPI
from sqlalchemy.ext.asyncio import AsyncSession

from .db import SessionLocal          # async_sessionmaker (see Databases)

app = FastAPI()


async def get_session():
    async with SessionLocal() as session:
        try:
            yield session                  # injected into the endpoint
            await session.commit()         # endpoint finished without error
        except Exception:
            await session.rollback()       # endpoint or later dep raised
            raise                          # always re-raise
        # "async with" closes the session in every case


SessionDep = Annotated[AsyncSession, Depends(get_session)]


@app.post("/transfers")
async def transfer(session: SessionDep):
    ...                                    # several writes, one transaction`
          },
          tips: [
            "Do not raise `HTTPException` after the response has been sent (in default `request` scope cleanup); the client already has its answer.",
            "Committing inside the dependency means the endpoint's data is committed **after** the endpoint returns. If the commit fails, it is better to commit explicitly inside the endpoint/service so the client sees the error."
          ],
          qa: [
            ["How does a `yield` dependency work?", "FastAPI runs the code up to `yield`, injects the yielded value, runs the endpoint, then resumes the generator to run the code after `yield`. Internally it is turned into a **context manager** and pushed onto an exit stack, so cleanup runs even when an exception happens."],
            ["What happens if the endpoint raises an exception?", "The exception is **thrown into** the dependency at the `yield`. An `except` block can roll back a transaction or convert the error, and `finally` releases resources. You must re-raise (or raise a new error); otherwise FastAPI cannot see that something failed."],
            ["Can I use the request's DB session inside a background task?", "Avoid it. The session belongs to the request's dependency lifecycle and may already be closed. Open a **new session** inside the background task, or pass plain IDs and let the task load what it needs."]
          ]
        },
        {
          id: "async-vs-def", t: "async def vs def (event loop and threadpool)", level: "mid",
          tldr: "`async def` runs on the event loop and must only await non-blocking I/O. Plain `def` runs in a threadpool, so blocking calls are safe there.",
          points: [
            "One Uvicorn worker has **one event loop** on one thread. If an `async def` endpoint calls something blocking (`time.sleep`, `requests.get`, a sync DB driver), **every request** in that worker waits.",
            "A plain `def` endpoint or dependency is run with `run_in_threadpool` (AnyIO). The default limiter allows **40 threads** at a time per process.",
            "Rule of thumb: use `async def` when you `await` async libraries (`httpx.AsyncClient`, `asyncpg`, async SQLAlchemy). Use `def` when you call blocking libraries.",
            "Inside `async def`, push unavoidable blocking calls out with `await run_in_threadpool(fn, ...)` or `await asyncio.to_thread(fn, ...)`.",
            "CPU-heavy work (image resizing, ML inference) blocks too. Use a `ProcessPoolExecutor`, more workers or a task queue.",
            "Running independent awaits in parallel needs `asyncio.gather` (or a `TaskGroup` on Python 3.11+); sequential `await`s do not overlap."
          ],
          table: {
            title: "Which one should this endpoint be?",
            head: ["Endpoint does…", "Declare as", "Why"],
            rows: [
              ["`await` an async DB driver or `httpx.AsyncClient`", "`async def`", "Non-blocking; no thread needed"],
              ["Calls `requests`, `psycopg2`, sync SQLAlchemy", "`def`", "Runs in the threadpool; loop stays free"],
              ["Mix of async calls and one blocking call", "`async def` + `to_thread`", "Offload only the blocking part"],
              ["Heavy CPU (hashing, ML)", "Process pool / queue", "GIL: threads don't help Python CPU work"],
              ["Pure in-memory logic, very fast", "Either", "`async def` avoids thread hand-off cost"]
            ]
          },
          code: {
            title: "Why one blocking call in async def hurts everyone",
            src: `import asyncio, time

async def bad():        # async def + blocking call: freezes the event loop
    time.sleep(0.2)

async def good():       # real await: the loop serves others meanwhile
    await asyncio.sleep(0.2)

async def offloaded():  # roughly what FastAPI does with a plain def endpoint
    await asyncio.to_thread(time.sleep, 0.2)

async def five_requests(handler):
    start = time.perf_counter()
    await asyncio.gather(*(handler() for _ in range(5)))
    return round(time.perf_counter() - start, 1)

async def main():
    for h in (bad, good, offloaded):
        print(f"{h.__name__:<9} 5 concurrent requests took ~{await five_requests(h)}s")

asyncio.run(main())`,
            out: `bad       5 concurrent requests took ~1.0s
good      5 concurrent requests took ~0.2s
offloaded 5 concurrent requests took ~0.2s`
          },
          tips: [
            "A slow `async def` endpoint that also makes **unrelated** endpoints (like `/health`) slow is the classic sign of a blocking call on the loop.",
            "Sync endpoints are limited by the threadpool. Under heavy load, 40 slow sync calls can queue all other sync endpoints in that worker."
          ],
          qa: [
            ["When should you use `async def` vs `def` in FastAPI?", "Use **`async def`** when the body awaits non-blocking libraries such as async DB drivers or `httpx.AsyncClient`. Use **`def`** when it calls blocking code, because FastAPI runs plain `def` endpoints in a threadpool so the event loop stays free. The wrong choice in the async direction is the dangerous one: a blocking call in `async def` stalls the whole worker."],
            ["Is a `def` endpoint slower than an `async def` one?", "Not necessarily. A `def` endpoint pays a small cost to hand off to a thread and is limited by the pool size (40 by default), but it is **safe** for blocking code. An `async def` endpoint with proper awaits scales better for many concurrent I/O waits. Choose based on the libraries you call."],
            ["How do you call a blocking library from an async endpoint?", "Offload it: `await run_in_threadpool(func, arg)` from `starlette.concurrency`, or `await asyncio.to_thread(func, arg)`. For CPU-bound work use `loop.run_in_executor` with a **process pool**, or send it to a task queue."],
            ["Your API has p99 latency spikes and even `/health` is slow. What do you check?", "First, look for **blocking calls inside `async def`**: sync HTTP clients, sync DB drivers, `time.sleep`, big JSON or CPU work. Enable asyncio debug mode or profiling to find slow callbacks. Also check threadpool exhaustion from many slow `def` endpoints, DB pool limits and worker count."]
          ],
          hood: {
            impl: "Starlette checks `asyncio.iscoroutinefunction` on the endpoint. Coroutines are awaited directly; plain functions go through `anyio.to_thread.run_sync` with a shared capacity limiter.",
            diagram: `            ┌─────────── event loop (1 thread per worker) ───────────┐
request ──► │ async def endpoint: await db.fetch() ... await http.get │
            │ while one awaits, the loop runs other requests          │
            └──────────────────────────┬──────────────────────────────┘
                                       │ plain def endpoint / dependency
                                       ▼
            ┌──────── AnyIO worker threads (limiter: 40 tokens) ──────┐
            │ thread 1: requests.get(...)        (blocking is fine)   │
            │ thread 2: psycopg2 cursor.execute  (blocking is fine)   │
            │ token 41+: waits for a free thread                      │
            └─────────────────────────────────────────────────────────┘`,
            points: [
              "You can raise the limit at startup: `anyio.to_thread.current_default_thread_limiter().total_tokens = 100`, but more threads mean more memory and GIL contention.",
              "The GIL is released during I/O, which is why threads still help for blocking network or disk calls."
            ]
          }
        },
        {
          id: "background-tasks", t: "Background tasks", level: "basic",
          tldr: "`BackgroundTasks` runs small jobs after the response is sent, inside the same process. Heavy or critical jobs belong in a real task queue.",
          points: [
            "Declare `background_tasks: BackgroundTasks` in an endpoint or dependency, then call `background_tasks.add_task(func, *args, **kwargs)`.",
            "Tasks run **after the response is sent**, in the order they were added. Sync functions go to the threadpool; async ones run on the loop.",
            "Good fits: sending a notification email, writing an audit log, invalidating a cache.",
            "Limits: no retries, no persistence, no scheduling, no visibility. If the process restarts, queued tasks are **lost**, and they use the same worker's CPU.",
            "For heavy, long or must-not-lose work, use **Celery**, **RQ**, **arq**, **Dramatiq** or a cloud queue, with a broker like Redis or RabbitMQ."
          ],
          table: {
            title: "BackgroundTasks vs a task queue",
            head: ["Aspect", "BackgroundTasks", "Celery / RQ / arq"],
            rows: [
              ["Runs where", "Same web process, after response", "Separate worker processes or machines"],
              ["Survives restart / crash", "No", "Yes (broker keeps the message)"],
              ["Retries, scheduling, rate limits", "No", "Yes"],
              ["Setup cost", "Zero", "Broker + workers + monitoring"],
              ["Good for", "Quick, best-effort side effects", "Heavy, critical or scheduled jobs"]
            ]
          },
          code: [
            {
              title: "FastAPI usage",
              src: `from fastapi import BackgroundTasks, FastAPI

app = FastAPI()


def send_welcome_email(to: str) -> None:      # sync -> runs in threadpool
    ...


@app.post("/signup", status_code=201)
async def signup(email: str, background_tasks: BackgroundTasks):
    # ... create the user ...
    background_tasks.add_task(send_welcome_email, email)
    return {"status": "created"}               # client gets this first`
            },
            {
              title: "Model of the ordering",
              src: `import asyncio


class BackgroundTasks:
    def __init__(self):
        self.tasks = []

    def add_task(self, func, *args):
        self.tasks.append((func, args))

    async def run(self):
        for func, args in self.tasks:
            result = func(*args)
            if asyncio.iscoroutine(result):
                await result


def send_welcome_email(to):
    print("email sent to", to)


async def write_audit_log(event):
    print("audit:", event)


async def signup(email, background_tasks):
    background_tasks.add_task(send_welcome_email, email)
    background_tasks.add_task(write_audit_log, "signup " + email)
    return {"status": 201}


async def handle_request():
    tasks = BackgroundTasks()
    response = await signup("ana@example.com", tasks)
    print("response sent:", response)    # client already has its answer
    await tasks.run()                    # then tasks run, in order


asyncio.run(handle_request())`,
              out: `response sent: {'status': 201}
email sent to ana@example.com
audit: signup ana@example.com`
            }
          ],
          tips: [
            "An exception in a background task cannot change the response; it is only logged. Add your own error handling and logging inside the task.",
            "Do not start bare `asyncio.create_task` from endpoints without keeping a reference; the task can be garbage-collected or lost on shutdown."
          ],
          qa: [
            ["When do FastAPI background tasks run?", "**After the response has been sent** to the client, in the same process and event loop. Sync task functions are run in the threadpool. That is why the user gets a fast response while the email is sent."],
            ["BackgroundTasks vs Celery?", "**BackgroundTasks** is in-process and best-effort: no retries, no persistence, lost on restart, and it shares the web worker's resources. **Celery** (or RQ, arq) uses a broker and separate workers, so jobs survive crashes, can retry, be scheduled and scale independently. Use BackgroundTasks for small side effects and a queue for anything important or heavy."],
            ["Design: users upload a video that must be transcoded. How?", "Accept the upload (or a pre-signed URL to object storage), store a job row with status `pending`, push a message to a **task queue**, and return `202 Accepted` with a job id. Workers transcode and update the status. Clients poll `GET /jobs/{id}` or get a WebSocket/webhook notification. BackgroundTasks is wrong here: too heavy and not durable."]
          ]
        },
        {
          id: "middleware-cors", t: "Middleware & CORS", level: "mid",
          tldr: "Middleware wraps every request and response. CORS middleware tells browsers which other origins may call your API.",
          points: [
            "Write HTTP middleware with `@app.middleware(\"http\")` and `async def mw(request, call_next)`. Code before `await call_next(request)` runs on the way in; code after runs on the way out.",
            "For reusable or performance-sensitive middleware, write a **pure ASGI** class (`__call__(scope, receive, send)`) and add it with `app.add_middleware(Cls, **options)`.",
            "Order: each `add_middleware` wraps the current stack, so the **last added runs first** on the request and last on the response.",
            "Built-ins: `CORSMiddleware`, `GZipMiddleware`, `TrustedHostMiddleware`, `HTTPSRedirectMiddleware`.",
            "**CORS**: browsers block cross-origin JS calls unless the server sends `Access-Control-Allow-Origin`. Non-simple requests (JSON body, custom headers, PUT/DELETE) first send an `OPTIONS` **preflight**.",
            "With `allow_credentials=True` (cookies, auth headers), you must list **explicit origins**; the docs say `[\"*\"]` cannot be used for credentialed requests.",
            "Middleware vs dependency: middleware sees **every** request (logging, request IDs, timing, CORS). Dependencies are per route and know about parameters (auth, DB)."
          ],
          table: {
            title: "Middleware vs dependency",
            head: ["", "Middleware", "Dependency"],
            rows: [
              ["Runs for", "Every request, including 404s and static", "Only routes that declare it"],
              ["Can access", "Raw request / response", "Parsed params, other deps, route info"],
              ["Can change response", "Yes (headers, body, status)", "Only by raising or via `Response` param"],
              ["Shows in OpenAPI", "No", "Yes (params, security)"],
              ["Typical use", "CORS, GZip, timing, request ID, logging", "Auth, DB session, pagination, permissions"]
            ]
          },
          code: [
            {
              title: "CORS plus a timing middleware",
              src: `import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://app.example.com"],   # explicit list with credentials
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")                          # added last -> outermost
async def add_timing_and_id(request: Request, call_next):
    request_id = request.headers.get("x-request-id", str(uuid.uuid4()))
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["X-Request-Id"] = request_id
    response.headers["X-Process-Time"] = f"{time.perf_counter() - start:.4f}"
    return response`
            },
            {
              title: "Model of the onion order",
              src: `import asyncio


def make_middleware(name, call_next):
    async def middleware(request):
        print(f"{name}: before")
        response = await call_next(request)
        print(f"{name}: after")
        response["headers"].append(name)
        return response
    return middleware


async def endpoint(request):
    print("endpoint runs")
    return {"status": 200, "headers": []}


# app.add_middleware(Timing); app.add_middleware(Auth)
app = endpoint
for name in ["Timing (added 1st)", "Auth (added 2nd)"]:
    app = make_middleware(name, app)   # each new one wraps the stack

response = asyncio.run(app({"path": "/"}))
print(response["headers"])`,
              out: `Auth (added 2nd): before
Timing (added 1st): before
endpoint runs
Timing (added 1st): after
Auth (added 2nd): after
['Timing (added 1st)', 'Auth (added 2nd)']`
            }
          ],
          tips: [
            "CORS is enforced by **browsers only**. It is not a security control against curl, scripts or other servers.",
            "`@app.middleware(\"http\")` (BaseHTTPMiddleware) can interfere with streaming responses and adds overhead; prefer pure ASGI middleware for heavy use.",
            "If CORS headers are missing on error responses, check middleware order: CORS should wrap everything, so add it last or make sure it is outermost."
          ],
          qa: [
            ["What is CORS and how do you enable it in FastAPI?", "**Cross-Origin Resource Sharing** is a browser rule: JS from origin A can only read responses from origin B if B allows it via `Access-Control-Allow-*` headers. Non-simple requests send an `OPTIONS` preflight first. In FastAPI you add `CORSMiddleware` with `allow_origins`, `allow_methods`, `allow_headers` and `allow_credentials`."],
            ["In what order does middleware run?", "Like an onion. Each `add_middleware` wraps the existing app, so the **last one added is outermost**: it runs first on the request and last on the response. Starlette's error middleware is always the very outer layer, and the exception middleware sits just inside user middleware."],
            ["Would you put authentication in middleware or a dependency?", "Usually a **dependency**. It can be applied per route or router, it shows up in OpenAPI (the Authorize button), it can return the current user to the endpoint, and it is easy to override in tests. Middleware fits only coarse checks that apply to every path, like an IP allowlist."]
          ],
          hood: {
            impl: "Starlette builds the stack once at startup: `ServerErrorMiddleware(user_middleware(ExceptionMiddleware(router)))`, with user middleware in reverse order of addition.",
            diagram: `add_middleware(Timing)  then  add_middleware(Auth)

request ─►┌───────────────── Auth ─────────────────┐
          │ ┌────────────── Timing ──────────────┐ │
          │ │ ┌──────────── router ────────────┐ │ │
          │ │ │ endpoint → response            │ │ │
          │ │ └────────────────────────────────┘ │ │
          │ └────────────────────────────────────┘ │
response ◄└────────────────────────────────────────┘`,
            points: [
              "Pure ASGI middleware can wrap `send` to modify headers without buffering the body, which keeps streaming responses working.",
              "Middleware cannot be added after the app has started, because the stack is built once."
            ]
          }
        }
      ]
    },
    {
      g: "Security",
      items: [
        {
          id: "auth-jwt", t: "Authentication: OAuth2 password flow & JWT", level: "mid",
          tldr: "Log in once to get a signed token, send it as `Authorization: Bearer`, and verify it in a `get_current_user` dependency.",
          points: [
            "`OAuth2PasswordBearer(tokenUrl=\"token\")` is a dependency that reads the `Authorization: Bearer <token>` header and returns the token string, or a 401 if it is missing. It also adds the **Authorize** button in `/docs`.",
            "The `/token` endpoint takes `OAuth2PasswordRequestForm` (form fields `username`, `password`, `scope`; needs `python-multipart`), checks the password hash and returns `{\"access_token\": ..., \"token_type\": \"bearer\"}`.",
            "A **JWT** is `base64url(header).base64url(payload).signature`. The payload is **readable by anyone**; the signature only proves it was not changed.",
            "Verify signature, algorithm and `exp` on every request (`jwt.decode(token, key, algorithms=[\"HS256\"])`). Put the user id in `sub`. Never put secrets in the payload.",
            "Hash passwords with a slow hash (Argon2 or bcrypt). Current FastAPI docs use **PyJWT** and **pwdlib** with Argon2 (older tutorials used python-jose and passlib).",
            "Other schemes: `HTTPBearer`, `HTTPBasic`, `APIKeyHeader`, `APIKeyCookie`. Use short-lived access tokens plus refresh tokens; revoke via a denylist or token version."
          ],
          code: [
            {
              title: "get_current_user dependency (PyJWT)",
              src: `from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jwt.exceptions import InvalidTokenError

SECRET_KEY = "load-me-from-settings"
ALGORITHM = "HS256"
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")
app = FastAPI()


def create_access_token(sub: str, minutes: int = 15) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    return jwt.encode({"sub": sub, "exp": exp}, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]):
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except InvalidTokenError:                  # bad signature, expired, malformed
        raise unauthorized
    user = await load_user(payload.get("sub"))
    if user is None:
        raise unauthorized
    return user


@app.post("/token")
async def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    user = await authenticate(form.username, form.password)   # verify hash
    if not user:
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    return {"access_token": create_access_token(user.username), "token_type": "bearer"}


@app.get("/users/me")
async def me(user: Annotated[dict, Depends(get_current_user)]):
    return user`
            },
            {
              title: "What HS256 signing and checking actually do (stdlib only)",
              src: `import base64
import hashlib
import hmac
import json

SECRET = b"change-me"


def b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def sign(signing_input):
    return b64url(hmac.new(SECRET, signing_input.encode(), hashlib.sha256).digest())


def encode(payload):
    header = {"alg": "HS256", "typ": "JWT"}
    h, p = (b64url(json.dumps(x, separators=(",", ":")).encode()) for x in (header, payload))
    return f"{h}.{p}.{sign(h + '.' + p)}"


def decode(token, now):
    h, p, s = token.split(".")
    if not hmac.compare_digest(s, sign(h + "." + p)):   # constant-time compare
        raise ValueError("signature mismatch")
    payload = json.loads(base64.urlsafe_b64decode(p + "=" * (-len(p) % 4)))
    if payload["exp"] < now:
        raise ValueError("token expired")
    return payload


token = encode({"sub": "alice", "scope": "items:read", "exp": 1000})
print("header part:", token.split(".")[0])
print(decode(token, now=900))

h, _, s = token.split(".")
evil = b64url(json.dumps({"sub": "admin", "exp": 1000}).encode())
forged = f"{h}.{evil}.{s}"          # attacker swaps the payload, keeps old sig
for t, now in ((forged, 900), (token, 1200)):
    try:
        decode(t, now)
    except ValueError as e:
        print("401 Unauthorized:", e)`,
              out: `header part: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
{'sub': 'alice', 'scope': 'items:read', 'exp': 1000}
401 Unauthorized: signature mismatch
401 Unauthorized: token expired`
            }
          ],
          tips: [
            "Always pass `algorithms=[...]` explicitly when decoding. Accepting the algorithm from the token header enables `alg: none` and key-confusion attacks.",
            "Compare signatures and passwords with constant-time functions (`hmac.compare_digest`); hashing libraries already do this.",
            "Return the same error for “unknown user” and “wrong password”, so attackers cannot enumerate accounts."
          ],
          qa: [
            ["How do you implement JWT auth in FastAPI?", "A `/token` endpoint takes `OAuth2PasswordRequestForm`, verifies the password hash and returns a signed JWT with `sub` and `exp`. Protected routes depend on `get_current_user`, which uses `OAuth2PasswordBearer` to read the bearer token, **decodes and verifies** it (signature, algorithm, expiry), loads the user and raises 401 otherwise. Endpoints just declare `user: CurrentUser`."],
            ["Is the JWT payload encrypted?", "No. A standard JWT (JWS) is only **signed**. Anyone can base64-decode the payload and read it. The signature proves integrity, not secrecy. Do not put passwords or personal data in it; use JWE or keep data server-side if you need confidentiality."],
            ["How do you log out or revoke a JWT?", "JWTs are stateless, so you cannot “delete” one. Options: keep access tokens **short-lived** (minutes) with a refresh token you can revoke in the DB; keep a **denylist** of token ids (`jti`) in Redis until they expire; or store a per-user token version and reject older tokens."],
            ["HS256 vs RS256?", "**HS256** uses one shared secret to sign and verify, which is simple when one service does both. **RS256/ES256** sign with a private key and verify with a public key, so many services can verify tokens (for example from an identity provider via JWKS) without being able to mint them."]
          ]
        },
        {
          id: "security-scopes", t: "Authorization: security scopes & roles", level: "adv",
          tldr: "Authentication says who you are; authorization says what you may do. FastAPI models fine-grained permissions with OAuth2 scopes and `Security()`.",
          points: [
            "Declare available scopes on the scheme: `OAuth2PasswordBearer(tokenUrl=\"token\", scopes={\"items:read\": \"Read items\", ...})`. They appear in the docs' Authorize dialog.",
            "Require scopes with `Security(get_current_user, scopes=[\"items:write\"])` instead of `Depends`. `Security` is `Depends` plus a scope list.",
            "The dependency receives `security_scopes: SecurityScopes`. It collects the scopes required by the **whole chain** of dependants, in `security_scopes.scopes` and `.scope_str`.",
            "Check the token's `scope` claim against them and return **401** with `WWW-Authenticate: Bearer scope=\"...\"` when one is missing (403 is also common for “authenticated but not allowed”).",
            "For simple role checks, a parameterised class dependency is clearer: `Depends(RoleChecker([\"admin\"]))`.",
            "Object-level checks (“can this user edit **this** order?”) belong in the service layer or a dependency that loads the resource and compares the owner."
          ],
          code: {
            title: "Scopes with Security and SecurityScopes",
            src: `from typing import Annotated

import jwt
from fastapi import Depends, FastAPI, HTTPException, Security, status
from fastapi.security import OAuth2PasswordBearer, SecurityScopes

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="token",
    scopes={"me": "Read your profile", "items:read": "Read items",
            "items:write": "Create and edit items"},
)
app = FastAPI()


async def get_current_user(security_scopes: SecurityScopes,
                           token: Annotated[str, Depends(oauth2_scheme)]):
    auth_value = f'Bearer scope="{security_scopes.scope_str}"'
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise HTTPException(401, "Invalid token", {"WWW-Authenticate": auth_value})
    granted = set(payload.get("scope", "").split())
    for needed in security_scopes.scopes:          # scopes from the whole chain
        if needed not in granted:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not enough permissions",
                                {"WWW-Authenticate": auth_value})
    return {"username": payload["sub"], "scopes": granted}


class RoleChecker:                                 # simple RBAC alternative
    def __init__(self, allowed: list[str]):
        self.allowed = allowed

    def __call__(self, user: Annotated[dict, Security(get_current_user, scopes=["me"])]):
        if user.get("role") not in self.allowed:
            raise HTTPException(403, "Forbidden")
        return user


@app.get("/items")
async def read_items(user: Annotated[dict, Security(get_current_user, scopes=["items:read"])]):
    return []


@app.delete("/items/{item_id}", dependencies=[Depends(RoleChecker(["admin"]))])
async def delete_item(item_id: int):
    return None`
          },
          tips: [
            "Scopes in the token are only as trustworthy as your `/token` endpoint: grant only scopes the user is allowed, not whatever the form requested.",
            "Because the dependency cache key includes scopes, `get_current_user` may run more than once per request when different scopes are requested."
          ],
          qa: [
            ["Difference between `Depends` and `Security`?", "`Security` is a subclass of `Depends` that also takes `scopes=[...]`. FastAPI merges the scopes from every `Security` in the dependency chain and passes them in `SecurityScopes`, and it documents them in OpenAPI. Functionally it is still dependency injection."],
            ["Authentication vs authorization?", "**Authentication** proves identity (password, token, OAuth login). **Authorization** decides what that identity may do (roles, scopes, ownership). In FastAPI, `get_current_user` handles the first; scope checks, role dependencies and ownership checks handle the second."],
            ["How would you implement “users can only edit their own posts, admins can edit any”?", "A dependency `get_post_for_edit(post_id, user=Depends(get_current_user), db=...)` loads the post, returns 404 if missing, and raises **403** unless `post.owner_id == user.id` or the user has the admin role. Endpoints depend on it, so the rule is enforced in one place and is easy to test."]
          ]
        }
      ]
    },
    {
      g: "Building real applications",
      items: [
        {
          id: "routers-structure", t: "APIRouter & project structure", level: "basic",
          tldr: "Split endpoints into `APIRouter`s by feature and include them in the app with a prefix, tags and shared dependencies.",
          points: [
            "`router = APIRouter(prefix=\"/users\", tags=[\"users\"], dependencies=[...], responses={404: {...}})` groups related routes.",
            "`app.include_router(router)` adds them; options can also be passed there, and routers can include other routers (`/api/v1`).",
            "Keep endpoints thin: parse input, call a **service** function, return a schema. Put DB queries in a repository or CRUD module.",
            "Separate **schemas** (Pydantic) from **models** (SQLAlchemy). Keep settings, DB session and security in a `core` package.",
            "Version APIs with a prefix router (`/api/v1`, `/api/v2`). `app.mount(\"/static\", StaticFiles(...))` or a sub-app can be mounted for separate concerns.",
            "Structure by feature (`users/`, `orders/`) scales better in big codebases than by file type (all routers together)."
          ],
          code: [
            {
              title: "Typical layout",
              lang: "text",
              src: `app/
├── main.py              # create app, lifespan, middleware, include routers
├── core/
│   ├── config.py        # Settings (pydantic-settings)
│   ├── db.py            # engine, async_sessionmaker, get_session
│   └── security.py      # hashing, JWT, get_current_user
├── users/
│   ├── router.py        # APIRouter: HTTP layer only
│   ├── schemas.py       # Pydantic: UserCreate, UserOut
│   ├── models.py        # SQLAlchemy ORM classes
│   └── service.py       # business logic, queries
├── orders/ ...
└── tests/
    ├── conftest.py      # client fixture, dependency_overrides
    └── test_users.py`
            },
            {
              title: "Router and include",
              src: `# app/users/router.py
from fastapi import APIRouter, Depends

from app.core.security import get_current_user
from app.users import service
from app.users.schemas import UserOut

router = APIRouter(prefix="/users", tags=["users"],
                   dependencies=[Depends(get_current_user)])


@router.get("/{user_id}", response_model=UserOut)
async def get_user(user_id: int, session: SessionDep):
    return await service.get_user_or_404(session, user_id)


# app/main.py
from fastapi import APIRouter, FastAPI

from app.orders.router import router as orders_router
from app.users.router import router as users_router

api_v1 = APIRouter(prefix="/api/v1")
api_v1.include_router(users_router)
api_v1.include_router(orders_router)

app = FastAPI(lifespan=lifespan)
app.include_router(api_v1)          # -> /api/v1/users/{user_id}`
            }
          ],
          tips: [
            "Avoid circular imports: routers import services, services import models; `main.py` imports routers, never the reverse.",
            "Tags from routers group endpoints in Swagger UI, which makes large APIs readable."
          ],
          qa: [
            ["What is `APIRouter` used for?", "It is a mini-app for a group of routes. You can give it a **prefix, tags, dependencies and default responses**, write the endpoints in their own module, and then `include_router` it into the app or into another router. It is how FastAPI apps are split into feature modules, similar to Flask blueprints."],
            ["How would you structure a large FastAPI project?", "By **feature**: each domain has its router (HTTP only), schemas (Pydantic), models (ORM) and service (business logic). Cross-cutting code (settings, DB session, security) lives in `core`. `main.py` builds the app with lifespan, middleware and routers. Tests use the app factory and dependency overrides."],
            ["How do you version a FastAPI API?", "Most simply with a **URL prefix**: `/api/v1` and `/api/v2` routers that reuse services but have their own schemas. Alternatives are mounting separate sub-apps (separate docs per version) or header-based versioning, which is harder to test and cache."]
          ]
        },
        {
          id: "lifespan-settings", t: "Lifespan events & settings (pydantic-settings)", level: "basic",
          tldr: "Use a `lifespan` async context manager for startup/shutdown resources, and a `BaseSettings` class for typed configuration from env vars.",
          points: [
            "`@asynccontextmanager async def lifespan(app): <startup>; yield; <shutdown>` and `FastAPI(lifespan=lifespan)`. It replaces the deprecated `@app.on_event(\"startup\")`.",
            "Startup: create the DB engine, an `httpx.AsyncClient`, connect to Redis, load an ML model. Shutdown: dispose and close them.",
            "Store shared objects on `app.state` (or yield a dict as **lifespan state**, read via `request.state`). Lifespan runs **once per worker process**.",
            "`pydantic-settings` (a separate package in v2): `class Settings(BaseSettings)` reads fields from **environment variables**, with types validated, and optionally a `.env` file via `model_config = SettingsConfigDict(env_file=\".env\")`.",
            "Expose settings through a dependency wrapped in `@lru_cache` so the file and env are read once, and tests can override it.",
            "Use `SecretStr` for secrets so they are masked in logs and reprs."
          ],
          code: [
            {
              title: "Lifespan and settings together",
              src: `from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Annotated

import httpx
from fastapi import Depends, FastAPI, Request
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="APP_")
    database_url: str                         # APP_DATABASE_URL (required)
    jwt_secret: SecretStr                     # APP_JWT_SECRET
    debug: bool = False                       # APP_DEBUG=true -> True
    allowed_origins: list[str] = []           # JSON in env: '["https://a.com"]'


@lru_cache
def get_settings() -> Settings:
    return Settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http = httpx.AsyncClient(timeout=5)   # startup
    yield
    await app.state.http.aclose()                    # shutdown


app = FastAPI(lifespan=lifespan)


@app.get("/info")
async def info(request: Request,
               settings: Annotated[Settings, Depends(get_settings)]):
    r = await request.app.state.http.get("https://example.com")
    return {"debug": settings.debug, "upstream": r.status_code}`
            },
            {
              title: "Model of the lifespan protocol",
              src: `import asyncio
from contextlib import asynccontextmanager


@asynccontextmanager
async def lifespan(app):
    print("startup: create DB pool, load ML model")
    app["state"]["pool"] = "pg-pool"
    yield                                  # the app serves requests here
    print("shutdown: close DB pool")
    app["state"].clear()


async def server(app):
    async with lifespan(app):
        for path in ("/a", "/b"):
            print("GET", path, "uses", app["state"]["pool"])
    print("state after shutdown:", app["state"])


asyncio.run(server({"state": {}}))`,
              out: `startup: create DB pool, load ML model
GET /a uses pg-pool
GET /b uses pg-pool
shutdown: close DB pool
state after shutdown: {}`
            }
          ],
          tips: [
            "If you pass `lifespan`, the old `on_event` handlers are not called. Do not mix them.",
            "With `TestClient`, lifespan only runs inside `with TestClient(app) as client:`.",
            "Never commit `.env` files with real secrets. In production use real environment variables or a secret manager."
          ],
          qa: [
            ["How do you run code on startup and shutdown in FastAPI?", "Define an `@asynccontextmanager` **lifespan** function: code before `yield` runs at startup, code after at shutdown, and pass it as `FastAPI(lifespan=lifespan)`. It replaced `@app.on_event`, and keeps setup and teardown of a resource side by side."],
            ["How do you manage configuration?", "With **pydantic-settings**: a `BaseSettings` class with typed fields that are read from environment variables (and optionally `.env`), validated at startup. A `get_settings()` dependency with `@lru_cache` gives one instance, and tests override it with `app.dependency_overrides[get_settings]`."],
            ["You run 4 workers. How many times does lifespan run?", "**Four times**, once per worker process, because each worker is a separate Python process with its own app instance. So each worker has its own DB pool and in-memory caches; size pools accordingly and use Redis for shared state."]
          ]
        },
        {
          id: "databases", t: "Databases: async SQLAlchemy 2.0 & sessions per request", level: "adv",
          tldr: "Create one async engine per process, one `AsyncSession` per request via a yield dependency, and use 2.0-style `select()` queries.",
          points: [
            "`create_async_engine(\"postgresql+asyncpg://...\", pool_size=..., pool_pre_ping=True)` once per process (module level or lifespan). It owns the **connection pool**.",
            "`SessionLocal = async_sessionmaker(engine, expire_on_commit=False)`. A `get_session` yield dependency gives each request its own session and closes it afterwards.",
            "A session is **not thread-safe or task-safe**. Never share one across requests or concurrent `asyncio.gather` calls.",
            "2.0 style: `DeclarativeBase`, `Mapped[int]`, `mapped_column()`, and `await session.execute(select(User).where(User.email == e))` then `.scalars().all()` / `.scalar_one_or_none()`. `await session.get(User, id)` by primary key.",
            "**Lazy loading does not work** with async (it would need implicit I/O; you get `MissingGreenlet`). Eager-load with `selectinload()`/`joinedload()`.",
            "Return ORM objects through a schema with `from_attributes=True`. Use **Alembic** for migrations, not `create_all` in production.",
            "Alternatives: SQLModel (Pydantic + SQLAlchemy in one class, by FastAPI's author), Tortoise ORM, or raw `asyncpg` for maximum speed."
          ],
          table: {
            title: "Sync vs async database access in FastAPI",
            head: ["Choice", "Endpoint style", "Notes"],
            rows: [
              ["Sync SQLAlchemy + psycopg", "`def` endpoints", "Runs in threadpool; simple; pool size ≤ thread limit"],
              ["Async SQLAlchemy + asyncpg", "`async def` endpoints", "No threads; must avoid lazy loads"],
              ["SQLModel", "Either", "One class for table and schema; fewer layers"],
              ["Raw asyncpg", "`async def`", "Fastest, no ORM; write SQL yourself"]
            ]
          },
          code: {
            title: "Engine, models, session dependency and queries",
            src: `# app/core/db.py
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import ForeignKey, String, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, selectinload

engine = create_async_engine("postgresql+asyncpg://app:pw@db/app",
                             pool_size=10, max_overflow=5, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    orders: Mapped[list["Order"]] = relationship(back_populates="user")


class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    user: Mapped[User] = relationship(back_populates="orders")


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:      # one session per request
        yield session


SessionDep = Annotated[AsyncSession, Depends(get_session)]
app = FastAPI()


@app.get("/users/{user_id}")
async def get_user(user_id: int, session: SessionDep):
    stmt = (select(User).where(User.id == user_id)
            .options(selectinload(User.orders)))      # eager load: no lazy I/O
    user = (await session.execute(stmt)).scalar_one_or_none()
    if user is None:
        raise HTTPException(404, "User not found")
    return {"id": user.id, "email": user.email, "orders": [o.id for o in user.orders]}


@app.post("/users", status_code=201)
async def create_user(email: str, session: SessionDep):
    user = User(email=email)
    session.add(user)
    await session.commit()                     # explicit commit
    await session.refresh(user)
    return {"id": user.id}`
          },
          tips: [
            "`expire_on_commit=False` matters in async: otherwise reading `user.id` after commit triggers a refresh, which is implicit I/O and fails.",
            "Total DB connections = workers × (`pool_size` + `max_overflow`). With many pods, this can exceed Postgres `max_connections`; use PgBouncer or smaller pools.",
            "Wrap multi-step writes in `async with session.begin():` so they commit or roll back together."
          ],
          qa: [
            ["How do you manage DB sessions in FastAPI?", "One **engine** (and pool) per process, created at import or in lifespan. A `get_session` **yield dependency** opens an `AsyncSession` from `async_sessionmaker`, yields it and closes it when the request ends. Because dependencies are cached per request, every function in that request shares one session and one transaction."],
            ["Why do I get `MissingGreenlet` with async SQLAlchemy?", "Something triggered **implicit I/O** outside an `await`, usually a lazy-loaded relationship (`user.orders`) or an expired attribute after commit. Fix it by eager loading (`selectinload`), using `expire_on_commit=False`, or awaiting `session.refresh(obj, [\"orders\"])`."],
            ["Should endpoints using a sync ORM be `async def`?", "No. A sync driver blocks, so declare those endpoints with **`def`** to run them in the threadpool. Or switch to an async driver (asyncpg, aiomysql) with `AsyncSession` and `async def`. Mixing a sync session inside `async def` is the classic performance bug."],
            ["How do you avoid exhausting database connections at scale?", "Calculate workers × pods × (`pool_size` + `max_overflow`) and keep it under the DB limit. Use smaller pools, a pooler like **PgBouncer** in transaction mode, short transactions, and `pool_pre_ping`/`pool_recycle` for dropped connections. Do not hold sessions during slow external calls."]
          ]
        },
        {
          id: "testing", t: "Testing: TestClient & dependency_overrides", level: "mid",
          tldr: "Call the app in-process with `TestClient` and replace real dependencies (DB, auth, settings) with `app.dependency_overrides`.",
          points: [
            "`from fastapi.testclient import TestClient`; `client = TestClient(app)`; `client.get(\"/items/1\")`. It is built on **HTTPX**, runs the app in-process and needs no server.",
            "Tests can be plain `def test_...` functions even when endpoints are `async def`; TestClient handles the event loop.",
            "`app.dependency_overrides[get_session] = override_session` swaps a dependency for the whole app. Clear it after the test (`app.dependency_overrides.clear()`).",
            "Use `with TestClient(app) as client:` to run **lifespan** startup/shutdown in tests.",
            "For async tests (when the test itself must await things), use `httpx.AsyncClient(transport=ASGITransport(app=app), base_url=\"http://test\")` with pytest-anyio or pytest-asyncio.",
            "DB strategy: a test database with each test inside a transaction that is rolled back, or SQLite/testcontainers. Override auth to return a fake user instead of minting tokens."
          ],
          code: {
            title: "pytest fixtures with overrides",
            src: `# tests/conftest.py
import pytest
from fastapi.testclient import TestClient

from app.core.db import get_session
from app.core.security import get_current_user
from app.main import app


@pytest.fixture
def client(db_session):                       # db_session: rolled-back transaction
    async def override_session():
        yield db_session

    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_current_user] = lambda: {"id": 1, "role": "admin"}
    with TestClient(app) as c:                # runs lifespan too
        yield c
    app.dependency_overrides.clear()


# tests/test_items.py
def test_create_and_read_item(client):
    r = client.post("/items", json={"name": "pen", "price": 1.5})
    assert r.status_code == 201
    item_id = r.json()["id"]
    assert client.get(f"/items/{item_id}").json()["name"] == "pen"


def test_validation_error(client):
    r = client.post("/items", json={"name": "pen", "price": "free"})
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "price"]


# async variant
import httpx

async def test_async_ping():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
        assert (await ac.get("/ping")).status_code == 200`
          },
          tips: [
            "The override key must be the **exact same function object** used in `Depends`. Overriding a different import of a wrapped function silently does nothing.",
            "Forgetting to clear overrides leaks fakes into later tests and causes order-dependent failures."
          ],
          qa: [
            ["How do you test a FastAPI endpoint that uses a database?", "Use `TestClient` and **override** the session dependency: `app.dependency_overrides[get_session] = fake_or_test_session`. Usually the test session is bound to a test database inside a transaction that is rolled back after each test, so tests are isolated and fast."],
            ["How do you test protected endpoints without real tokens?", "Override `get_current_user` with a function that returns a fake user: `app.dependency_overrides[get_current_user] = lambda: User(id=1, role=\"admin\")`. Keep a few separate tests that go through the real token flow to cover the auth code itself."],
            ["TestClient vs httpx.AsyncClient?", "**TestClient** has a sync API, so tests are plain functions, and it can run lifespan with a `with` block. **AsyncClient with ASGITransport** is used when the test itself is async, for example to await an async DB fixture in the same event loop. Note that ASGITransport does not run lifespan by itself."]
          ]
        }
      ]
    },
    {
      g: "Docs, real-time & production",
      items: [
        {
          id: "openapi-docs", t: "OpenAPI docs", level: "basic",
          tldr: "FastAPI generates an OpenAPI 3.1 schema from your routes and models and serves Swagger UI at `/docs` and ReDoc at `/redoc`.",
          points: [
            "The schema is at `/openapi.json`. It is built lazily from routes, parameters, models, `response_model`, status codes and security schemes.",
            "Enrich it with `title`, `version`, `description` on the app, and `summary`, `description`, `tags`, `responses`, `deprecated=True` on routes. Docstrings become descriptions.",
            "`Field(description=..., examples=[...])` and `model_config = {\"json_schema_extra\": ...}` add examples to models.",
            "Hide routes with `include_in_schema=False`. Disable or move docs with `FastAPI(docs_url=None, redoc_url=None, openapi_url=None)` (for example in production).",
            "Clients can be **generated** from the schema (TypeScript, Kotlin, etc.). Stable `operation_id`s give nicer generated method names.",
            "Pydantic v2 can produce separate input and output schemas for the same model, because defaults make fields required in output but optional in input."
          ],
          code: {
            title: "Documenting a route",
            src: `from fastapi import FastAPI, status
from pydantic import BaseModel, Field

app = FastAPI(title="Shop API", version="2.1.0",
              description="Orders and catalog. **Markdown** works here.",
              docs_url="/docs", redoc_url=None)


class Item(BaseModel):
    name: str = Field(description="Display name", examples=["Blue pen"])
    price: float = Field(gt=0, examples=[1.5])


class Message(BaseModel):
    detail: str


@app.post(
    "/items",
    status_code=status.HTTP_201_CREATED,
    tags=["catalog"],
    summary="Create an item",
    responses={409: {"model": Message, "description": "Duplicate name"}},
)
async def create_item(item: Item) -> Item:
    """Create a catalog item. Names must be unique."""
    return item


@app.get("/internal/metrics", include_in_schema=False)
async def metrics():
    return {}`
          },
          tips: [
            "Extra error responses (404, 409) are not documented automatically; declare them in `responses=` so client generators know about them.",
            "If you expose docs publicly, make sure they do not reveal internal or admin routes."
          ],
          qa: [
            ["How does FastAPI generate documentation?", "It walks all routes at first request to `/openapi.json` and builds an **OpenAPI** schema from path operations, parameter types and constraints, Pydantic models (as JSON Schema), response models, status codes and security dependencies. Swagger UI (`/docs`) and ReDoc (`/redoc`) just render that schema."],
            ["How do you hide or protect the docs in production?", "Set `docs_url=None`, `redoc_url=None` (and optionally `openapi_url=None`) based on a setting. Or keep them and protect them by mounting custom docs routes behind an auth dependency. Use `include_in_schema=False` to hide individual internal endpoints."]
          ]
        },
        {
          id: "websockets", t: "WebSockets", level: "adv",
          tldr: "`@app.websocket` endpoints accept a persistent two-way connection. Broadcasting across workers needs an external pub/sub like Redis.",
          points: [
            "Flow: `await websocket.accept()`, then loop on `receive_text()`/`receive_json()` and `send_text()`/`send_json()`. Catch `WebSocketDisconnect` to clean up.",
            "Dependencies, `Query`, `Cookie` and `Header` work in WebSocket endpoints. Browsers cannot set an `Authorization` header on WebSockets, so tokens usually come via a query param, a cookie or the first message.",
            "To reject, raise `WebSocketException(code=status.WS_1008_POLICY_VIOLATION)` or close with a code. `HTTPException` is not for WebSockets.",
            "A **ConnectionManager** keeps connected sockets in memory to broadcast. That list is **per process**: with several workers or pods, use **Redis pub/sub** or a message broker to fan out.",
            "Each connection holds a coroutine and memory. Add heartbeats/timeouts, limit message size, and plan load-balancer idle timeouts and sticky sessions.",
            "For one-way server push (notifications, progress), **Server-Sent Events** via `StreamingResponse` are simpler than WebSockets."
          ],
          table: {
            title: "Real-time options",
            head: ["Option", "Direction", "Good for"],
            rows: [
              ["Polling", "Client pulls", "Rare updates, simplest"],
              ["Server-Sent Events", "Server → client", "Feeds, progress, LLM token streaming"],
              ["WebSockets", "Both ways", "Chat, games, collaborative editing"],
              ["Webhooks", "Server → server", "Notifying other backends"]
            ]
          },
          code: [
            {
              title: "Chat room endpoint",
              src: `from typing import Annotated

from fastapi import (Depends, FastAPI, Query, WebSocket, WebSocketDisconnect,
                     WebSocketException, status)

app = FastAPI()


class ConnectionManager:
    def __init__(self):
        self.active: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket):
        self.active.remove(ws)

    async def broadcast(self, message: str):
        for ws in self.active:
            await ws.send_text(message)


manager = ConnectionManager()


async def ws_user(token: Annotated[str | None, Query()] = None):
    if token is None:
        raise WebSocketException(code=status.WS_1008_POLICY_VIOLATION)
    return decode_token(token)


@app.websocket("/ws/rooms/{room}")
async def chat(websocket: WebSocket, room: str, user=Depends(ws_user)):
    await manager.connect(websocket)
    try:
        while True:
            text = await websocket.receive_text()
            await manager.broadcast(f"[{room}] {user['name']}: {text}")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        await manager.broadcast(f"{user['name']} left")`
            },
            {
              title: "Model of in-memory broadcast (per worker)",
              src: `import asyncio


class FakeWebSocket:
    def __init__(self, name):
        self.name = name

    async def send_text(self, message):
        print(f"{self.name} <- {message}")


class ConnectionManager:
    def __init__(self):
        self.active = []

    async def connect(self, ws):
        self.active.append(ws)            # real code: await ws.accept() first

    def disconnect(self, ws):
        self.active.remove(ws)

    async def broadcast(self, message):
        await asyncio.gather(*(ws.send_text(message) for ws in self.active))


async def main():
    manager = ConnectionManager()
    ana, bo, cy = FakeWebSocket("ana"), FakeWebSocket("bo"), FakeWebSocket("cy")
    for ws in (ana, bo, cy):
        await manager.connect(ws)
    await manager.broadcast("ana joined")
    manager.disconnect(bo)                # WebSocketDisconnect was raised
    await manager.broadcast("bo left")
    print("open sockets in this worker:", len(manager.active))


asyncio.run(main())`,
              out: `ana <- ana joined
bo <- ana joined
cy <- ana joined
ana <- bo left
cy <- bo left
open sockets in this worker: 2`
            }
          ],
          tips: [
            "One slow client can slow a sequential broadcast loop. Use `gather` with timeouts or per-connection send queues.",
            "Test WebSockets with `with client.websocket_connect(\"/ws/...\") as ws: ws.send_text(...); ws.receive_text()`."
          ],
          qa: [
            ["How do WebSockets work in FastAPI?", "You declare `@app.websocket(\"/ws\")` with a `WebSocket` parameter. The handler calls `await websocket.accept()`, then loops receiving and sending messages over the open connection. When the client leaves, `receive_*` raises **`WebSocketDisconnect`**, where you clean up. It works because ASGI has a `websocket` scope with its own events."],
            ["Your chat works with 1 worker but messages get lost with 4. Why?", "The ConnectionManager list lives **in memory per process**. Users connected to worker A never see broadcasts made in worker B. Fix it with a shared **pub/sub** (Redis, NATS, Kafka): every worker publishes messages and subscribes to the channel, then forwards to its local sockets."],
            ["How do you authenticate a WebSocket?", "Browsers can't send custom headers on the WebSocket handshake, so use a **cookie** (same site), a short-lived token in the **query string**, or a token in the first message. Validate it in a dependency before accepting and close with code 1008 (policy violation) if invalid. Avoid long-lived tokens in URLs because they end up in logs."]
          ]
        },
        {
          id: "deployment", t: "Deployment: Uvicorn, workers & Docker", level: "adv",
          tldr: "Run Uvicorn with several worker processes on a VM, or one Uvicorn process per container and let Kubernetes replicate it.",
          points: [
            "Dev: `fastapi dev main.py` (auto-reload). Prod: `fastapi run main.py --workers 4` or `uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4`.",
            "Each worker is a separate **process** with its own event loop, memory, lifespan and DB pool. A common start is about one worker per CPU core, then load test.",
            "**Gunicorn** as process manager: `gunicorn main:app -w 4 -k uvicorn_worker.UvicornWorker`. The old `uvicorn.workers` module is deprecated in favour of the `uvicorn-worker` package; Uvicorn's own `--workers` now also restarts dead workers.",
            "On **Kubernetes/ECS**, run **one Uvicorn process per container** and scale with replicas; the orchestrator already does restarts, health checks and load balancing.",
            "Behind a proxy (Nginx, ALB, Traefik) terminate TLS there and run Uvicorn with `--proxy-headers` (and `--forwarded-allow-ips`) so client IP and scheme are correct. Set `root_path` if served under a path prefix.",
            "Docker: start from `python:3.x-slim`, copy and install requirements **first** for layer caching, then copy code; use exec-form `CMD` so signals reach Uvicorn for graceful shutdown. The old `tiangolo/uvicorn-gunicorn-fastapi` image is deprecated."
          ],
          table: {
            title: "Process model choices",
            head: ["Setup", "Command", "When"],
            rows: [
              ["Single process", "`fastapi run` / `uvicorn main:app`", "Containers on Kubernetes, small apps"],
              ["Uvicorn workers", "`uvicorn main:app --workers 4`", "VM or single container using all cores"],
              ["Gunicorn + Uvicorn workers", "`gunicorn -k uvicorn_worker.UvicornWorker -w 4`", "Need Gunicorn's mature process management"],
              ["Dev reload", "`fastapi dev` / `uvicorn --reload`", "Local only; `--reload` and `--workers` are exclusive"]
            ]
          },
          code: {
            title: "Dockerfile",
            lang: "text",
            src: `FROM python:3.12-slim

WORKDIR /code
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

# dependencies first: this layer is cached until requirements change
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY ./app ./app
RUN useradd --create-home appuser
USER appuser

EXPOSE 8000
# exec form so SIGTERM reaches uvicorn; one process per container on k8s
CMD ["fastapi", "run", "app/main.py", "--port", "8000", "--proxy-headers"]`
          },
          tips: [
            "Do not use `--reload` in production; it watches files and adds overhead.",
            "Add `/health` (liveness) and `/ready` (readiness, checks DB) endpoints for the orchestrator, and handle SIGTERM gracefully so in-flight requests finish.",
            "Memory = workers × app size. Loading a 2 GB model in 8 workers needs 16 GB; consider a separate model server."
          ],
          qa: [
            ["How do you deploy FastAPI in production?", "Run it on an **ASGI server** (Uvicorn) behind a reverse proxy or load balancer that terminates TLS. On a VM, use multiple worker processes (`--workers` or Gunicorn with Uvicorn workers). In Docker/Kubernetes, run one Uvicorn process per container and scale replicas, with health checks, env-based settings and graceful shutdown."],
            ["How many workers should you run?", "Start near **one per CPU core** for a VM, since each process runs Python on one core at a time, then **load test**. I/O-heavy async apps need fewer; workloads with blocking code may need more. Remember each worker multiplies memory and DB connections. On Kubernetes prefer one process per pod and scale pods."],
            ["Why use Gunicorn with FastAPI if Uvicorn already has `--workers`?", "Historically Uvicorn's worker manager was basic, so Gunicorn supplied robust process management: restarts, graceful reloads with HUP, timeouts. Uvicorn now restarts dead workers itself, so many deployments just use `uvicorn --workers` or one process per container. Gunicorn is still fine with `uvicorn_worker.UvicornWorker`."]
          ],
          hood: {
            impl: "Requests reach one worker; each worker is an independent Python process with its own event loop, threadpool, lifespan state and DB pool.",
            diagram: `Internet ─► Load balancer / Ingress (TLS, health checks)
                 │
        ┌────────┴─────────────────────┐
        ▼                              ▼
 ┌─ Pod / VM A ───────────────┐  ┌─ Pod / VM B ───────────────┐
 │ uvicorn --workers 2        │  │ uvicorn (1 process per pod)│
 │ ┌──────────┐ ┌──────────┐  │  │ ┌──────────┐               │
 │ │ worker 1 │ │ worker 2 │  │  │ │ worker 1 │               │
 │ │ loop     │ │ loop     │  │  │ │ loop     │               │
 │ │ threads  │ │ threads  │  │  │ │ threads  │               │
 │ │ DB pool  │ │ DB pool  │  │  │ │ DB pool  │               │
 │ └──────────┘ └──────────┘  │  │ └──────────┘               │
 └────────────────────────────┘  └────────────────────────────┘
          shared state lives outside: Postgres, Redis, queue`,
            points: [
              "Nothing in memory is shared across workers: caches, rate limit counters and WebSocket lists must move to Redis or similar.",
              "Uvicorn's `--workers` uses the `spawn` start method; each worker imports the app on its own."
            ]
          }
        },
        {
          id: "performance-comparison", t: "Performance & FastAPI vs Flask vs Django", level: "adv",
          tldr: "FastAPI is fast for I/O-bound APIs when the whole stack is async. Pick Django for batteries-included apps and Flask for simple sync services.",
          points: [
            "Speed comes from **ASGI + async I/O** (Uvicorn with uvloop/httptools) and Pydantic v2's Rust core. Most real latency still comes from the database and network calls.",
            "Return Pydantic models or use a `response_model` so serialization is done by Pydantic. Avoid building huge dicts by hand and serializing twice.",
            "Use connection pools, async clients created once in lifespan (`httpx.AsyncClient`), caching (Redis), pagination, and `GZipMiddleware` for large JSON.",
            "Profile before tuning: blocking calls in `async def`, N+1 queries, threadpool exhaustion and too-small DB pools are the usual problems.",
            "Stream large responses with `StreamingResponse` and files with `FileResponse` instead of loading them into memory.",
            "Python limits: the GIL limits CPU parallelism per process. Scale with processes/pods and offload CPU work."
          ],
          table: {
            title: "FastAPI vs Flask vs Django (typical interview comparison)",
            head: ["Aspect", "FastAPI", "Flask", "Django (+ DRF)"],
            rows: [
              ["Interface", "ASGI, async-first", "WSGI (async views run per request in a thread)", "WSGI or ASGI; async views, ORM mostly sync"],
              ["Validation", "Automatic from type hints (Pydantic)", "Manual or extensions (Marshmallow)", "DRF serializers / Django forms"],
              ["API docs", "OpenAPI + Swagger UI built in", "Extensions (flask-smorest, etc.)", "Add-ons (drf-spectacular)"],
              ["ORM / admin / auth", "None built in; bring your own", "None built in", "ORM, migrations, admin, auth built in"],
              ["Dependency injection", "Built in (`Depends`)", "No (uses `g`, app context)", "No (middleware, mixins)"],
              ["WebSockets", "Built in (Starlette)", "Extensions", "Django Channels"],
              ["I/O-bound throughput", "High with async drivers", "Lower; one request per worker thread", "Medium; improving with async"],
              ["Best for", "APIs, microservices, ML serving", "Small services, prototypes", "Full web apps, admin-heavy CRUD"]
            ]
          },
          code: {
            title: "Streaming and reusing a client",
            src: `import asyncio
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import StreamingResponse


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.client = httpx.AsyncClient(timeout=3)   # one pooled client
    yield
    await app.state.client.aclose()


app = FastAPI(lifespan=lifespan)
app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.get("/dashboard")
async def dashboard(request: Request):
    c = request.app.state.client
    users, orders = await asyncio.gather(            # run in parallel
        c.get("http://users/api/stats"), c.get("http://orders/api/stats"))
    return {"users": users.json(), "orders": orders.json()}


@app.get("/export.csv")
async def export():
    async def rows():
        yield "id,name\\n"
        for i in range(100_000):
            yield f"{i},item-{i}\\n"                 # never builds the whole file
    return StreamingResponse(rows(), media_type="text/csv")`
          },
          tips: [
            "Framework benchmarks measure “hello world”. In interviews, say that the DB, network and serialization dominate real latency.",
            "Creating a new `httpx.AsyncClient` per request throws away connection pooling and TLS reuse; create one in lifespan."
          ],
          qa: [
            ["FastAPI vs Flask vs Django: which would you choose?", "**FastAPI** for API-first services, microservices and ML serving: async, automatic validation and OpenAPI. **Django** when you need a full web app quickly: ORM, migrations, admin, auth and a big ecosystem. **Flask** for small sync services or when the team knows it well. The choice is usually about features and team, not raw speed."],
            ["Why is FastAPI considered fast?", "It runs on **ASGI** with Uvicorn (uvloop, httptools), so one process can serve many concurrent I/O-bound requests, and **Pydantic v2** validates and serializes in Rust. But it is only fast if you use async drivers and avoid blocking the loop; with sync code in `async def` it can be slower than Flask."],
            ["Your FastAPI service is slow under load. How do you investigate?", "Measure first: per-endpoint latency, DB query time and counts, event loop lag and threadpool usage. Typical fixes: remove **blocking calls** from `async def`, fix **N+1** queries with eager loading, size DB pools, reuse HTTP clients, add caching and pagination, gather independent calls, and scale workers or pods. Move CPU work to processes or queues."],
            ["Can Django do what FastAPI does now that it supports async?", "Partly. Django supports ASGI and async views, but much of the ORM and middleware ecosystem is still synchronous and runs through thread adapters, and request validation and OpenAPI need DRF or extra packages. **Django Ninja** brings a FastAPI-like, Pydantic-based API style to Django."]
          ]
        }
      ]
    }
  ]
});
