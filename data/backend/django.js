/* Dev Recall — Django & DRF interview cheat sheet.
   Sources consulted: docs.djangoproject.com (topics, ref, 5.2 and 6.0 release notes),
   django-rest-framework.org (API guide), docs.celeryq.dev (Django integration), and common
   question lists (InterviewBit, GeeksforGeeks, roadmap.sh). Written in our own words. Every
   snippet with `out` is executed by tools/check.mjs and must print exactly that output.
   Django itself is not run here: framework code has no `out`; SQL snippets show what the ORM
   sends to the database and are executed with sqlite3. */
DR.register({
  id: "django",
  module: "backend",
  title: "Django & DRF",
  sub: "MTV, ORM & querysets, migrations, middleware, signals, auth, Django REST Framework",
  lang: "py",
  intro: "Django interviews check that you understand **what happens between the HTTP request and the SQL query**: the request lifecycle, the ORM and its laziness, N+1 problems, transactions, middleware and security defaults. Backend roles then move to **Django REST Framework**: serializers, viewsets, permissions, throttling and pagination. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud. Current versions: Django 5.2 is the LTS, Django 6.0 (Dec 2025) needs Python 3.12+.",
  quick: [
    "Django is **MTV**: Model (data + ORM), Template (presentation), View (request → response logic). The framework itself plays the MVC 'controller' through its URL dispatcher.",
    "A **project** is the deployable site (settings, root URLconf, WSGI/ASGI entry). An **app** is a reusable feature package listed in `INSTALLED_APPS`.",
    "Request path: server → WSGI/ASGI handler → middleware (top to bottom) → URL resolver → view → middleware (bottom to top) → response.",
    "**QuerySets are lazy**: chaining `filter()` builds SQL but runs nothing. They hit the DB on iteration, `list()`, `len()`, `bool()`, step slicing or `repr()`, then cache the result.",
    "`Q` objects build OR / NOT conditions. `F` objects refer to a column in the DB, so `update(stock=F('stock') - 1)` is atomic and race-free.",
    "`aggregate()` returns **one dict** for the whole queryset. `annotate()` adds a value **per row** (GROUP BY). Filtering after annotate becomes `HAVING`.",
    "**N+1**: one query for the list plus one per row for a relation. Fix with `select_related` (FK / one-to-one, SQL JOIN) or `prefetch_related` (M2M / reverse FK, second query + Python join).",
    "`queryset.update()`, `bulk_create()` and `bulk_update()` **skip `save()` and the save signals**. Remember this before relying on signals.",
    "`transaction.atomic()` wraps work in a transaction; nested blocks become savepoints. Use `transaction.on_commit()` to send emails or Celery tasks only after commit.",
    "`null=True` is about the **database** column. `blank=True` is about **form validation**. For strings, prefer `blank=True` with an empty string instead of NULL.",
    "Create migrations with `makemigrations`, apply them with `migrate`, inspect with `sqlmigrate`. Data migrations use `RunPython` with `apps.get_model()`, never a direct import.",
    "Define a **custom user model** (`AbstractUser`) at the start of every project and point `AUTH_USER_MODEL` at it. Changing it later is painful.",
    "CSRF protection is on by default for unsafe methods. The template output is **auto-escaped** against XSS. The ORM parameterises queries against SQL injection.",
    "Signals run **synchronously inside the same transaction**. Prefer an explicit service function or overriding `save()` when the logic belongs to your own models.",
    "DRF: `Serializer` = validation + conversion, `ModelSerializer` generates fields from the model. `ModelViewSet` + `DefaultRouter` gives full CRUD URLs in a few lines.",
    "Production: `DEBUG=False`, `ALLOWED_HOSTS`, secret from env, `collectstatic`, Gunicorn (WSGI) or Uvicorn (ASGI) behind Nginx, and `manage.py check --deploy`."
  ],
  groups: [
    {
      g: "Architecture & request handling",
      items: [
        {
          id: "mtv", t: "MTV, project vs app & the request lifecycle", level: "basic",
          tldr: "Django splits code into Models, Templates and Views, and routes every request through middleware, the URL resolver and a view.",
          points: [
            "**Model**: a Python class mapped to a table. **Template**: HTML with the Django Template Language. **View**: a callable that takes an `HttpRequest` and returns an `HttpResponse`.",
            "MTV is Django's name for MVC. The Django view is closer to an MVC controller, and the template is the MVC view.",
            "`django-admin startproject site` creates `manage.py`, `settings.py`, the root `urls.py`, `wsgi.py` and `asgi.py`.",
            "`python manage.py startapp blog` creates an app: `models.py`, `views.py`, `admin.py`, `apps.py`, `tests.py` and a `migrations/` package. Add it to `INSTALLED_APPS`.",
            "Each app has an `AppConfig` class. Its `ready()` method is the place to connect signals or do start-up work.",
            "`manage.py` is `django-admin` with `DJANGO_SETTINGS_MODULE` already set for your project."
          ],
          table: {
            title: "Project vs app",
            head: ["", "Project", "App"],
            rows: [
              ["What it is", "The whole site and its configuration", "One feature (blog, billing, accounts)"],
              ["Created by", "`django-admin startproject`", "`manage.py startapp`"],
              ["Contains", "settings, root URLconf, WSGI/ASGI entry", "models, views, urls, admin, migrations"],
              ["Reusable?", "No, it is deployed as one unit", "Yes, can be installed into other projects"],
              ["How many", "One per deployment", "Many per project"]
            ]
          },
          code: {
            title: "Typical layout",
            lang: "text",
            src: `mysite/
├── manage.py
├── mysite/                 # project package
│   ├── settings.py
│   ├── urls.py             # ROOT_URLCONF
│   ├── wsgi.py             # sync servers (Gunicorn)
│   └── asgi.py             # async servers (Uvicorn, Daphne)
└── blog/                   # an app
    ├── apps.py             # BlogConfig(AppConfig)
    ├── models.py
    ├── views.py
    ├── urls.py
    ├── admin.py
    ├── tests.py
    └── migrations/`
          },
          tips: [
            "Keep apps small and focused. A 'core' or 'common' app that everything imports becomes a dumping ground.",
            "Do not put database queries at import time (module level). Apps may not be ready yet, and it runs on every management command."
          ],
          qa: [
            ["What is MTV and how does it map to MVC?", "**MTV** is Model–Template–View. The **model** is the data layer and ORM, the **template** renders HTML, and the **view** holds the request logic.\nIn MVC terms the Django view is the controller and the template is the view. The URL dispatcher and middleware act as the framework part of the controller."],
            ["What is the difference between a project and an app?", "A **project** is the whole configured site: settings, root URLs and the WSGI/ASGI entry point. An **app** is a self-contained feature with its own models, views and migrations, and it is enabled by adding it to `INSTALLED_APPS`. One project has many apps, and a well-written app can be reused in another project."],
            ["Walk me through what happens when a request hits a Django site.", "The **WSGI/ASGI server** calls Django's handler, which builds an `HttpRequest` and sends `request_started`. The request passes **down the middleware** list (sessions, auth, CSRF and so on). The **URL resolver** matches the path against `ROOT_URLCONF` and finds a view. The view runs, often using the ORM and a template, and returns an `HttpResponse`. The response goes **back up the middleware** in reverse order, `request_finished` is sent, and the server writes the response."],
            ["Where should you connect signals or run start-up code?", "In the app's **`AppConfig.ready()`** method. It runs once after the app registry is fully loaded, so models are importable. Module-level code in `models.py` can run too early or more than once."]
          ],
          hood: {
            impl: "Django's handler builds a middleware chain once at start-up, then every request flows through it like layers of an onion around the resolved view.",
            diagram: `  client
    │ HTTP
    ▼
┌────────────────────┐
│ Gunicorn / Uvicorn │  WSGI or ASGI server
└─────────┬──────────┘
          ▼
┌────────────────────┐   request_started signal
│ WSGIHandler /      │   builds HttpRequest
│ ASGIHandler        │
└─────────┬──────────┘
          ▼
┌────────────────────┐   Security → Session → Common
│ Middleware (down)  │   → Csrf → Auth → Messages
└─────────┬──────────┘
          ▼
┌────────────────────┐   ROOT_URLCONF → path() match
│ URL resolver       │   → view + kwargs (404 if none)
└─────────┬──────────┘
          ▼
┌────────────────────┐   ORM queries, templates,
│ View               │   returns HttpResponse
└─────────┬──────────┘
          ▼
┌────────────────────┐   reverse order, can modify
│ Middleware (up)    │   headers / cookies
└─────────┬──────────┘
          ▼
   response sent, request_finished signal`,
            points: [
              "If a middleware returns a response early (e.g. a redirect to login), the view and inner middleware never run.",
              "Uncaught exceptions are turned into 404/500 responses by the handler (using `handler404` / `handler500` views when DEBUG is off).",
              "`request_finished` is where Django closes DB connections older than `CONN_MAX_AGE`."
            ]
          }
        },
        {
          id: "settings-urls", t: "Settings & URLconf", level: "basic",
          tldr: "`settings.py` is plain Python configuration; `urls.py` maps URL patterns to views with `path()` and `include()`.",
          points: [
            "`DJANGO_SETTINGS_MODULE` decides which settings module loads. Read values through `from django.conf import settings`, never by importing your settings file.",
            "Key settings: `DEBUG`, `SECRET_KEY`, `ALLOWED_HOSTS`, `INSTALLED_APPS`, `MIDDLEWARE`, `DATABASES`, `TEMPLATES`, `STATIC_ROOT`, `AUTH_USER_MODEL`, `DEFAULT_AUTO_FIELD`.",
            "Split settings per environment (base / dev / prod modules) or read them from environment variables. Never commit secrets.",
            "`path('posts/<int:pk>/', view, name='post-detail')` uses **converters**: `str`, `int`, `slug`, `uuid`, `path`. Use `re_path()` for regex patterns.",
            "`include('blog.urls')` mounts an app's URLconf under a prefix. Set `app_name = 'blog'` there to namespace names: `reverse('blog:post-detail', args=[1])`.",
            "Patterns are tried **in order**; the first match wins. Name every URL and use `reverse()` in Python and `{% url %}` in templates instead of hard-coding paths."
          ],
          code: {
            title: "Root and app URLconfs",
            src: `# mysite/urls.py
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("blog/", include("blog.urls")),
    path("api/", include("api.urls")),
]

# blog/urls.py
from django.urls import path
from . import views

app_name = "blog"                       # namespace
urlpatterns = [
    path("", views.PostListView.as_view(), name="post-list"),
    path("<int:pk>/", views.post_detail, name="post-detail"),
    path("<slug:slug>/edit/", views.PostUpdateView.as_view(), name="post-edit"),
]

# anywhere in Python
from django.urls import reverse
reverse("blog:post-detail", kwargs={"pk": 42})   # '/blog/42/'`
          },
          tips: [
            "A greedy pattern like `<str:slug>/` placed before `new/` will swallow `/new/`. Put specific patterns first.",
            "`django.conf.settings` is lazy. Tests can change values with `@override_settings` instead of editing the module."
          ],
          qa: [
            ["How do you manage settings for dev, staging and production?", "Keep one **base settings** module and small per-environment modules that import from it, or keep one module that reads **environment variables** (often with django-environ). Choose the module with `DJANGO_SETTINGS_MODULE`. Secrets such as `SECRET_KEY` and DB passwords come from the environment or a secret manager, never from git."],
            ["Why use `reverse()` and URL names instead of hard-coded paths?", "URL names decouple code from URL shapes. If you change `/blog/` to `/articles/`, every `reverse()` call and `{% url %}` tag still works. **Namespaces** (`app_name`) stop two apps that both have a 'detail' URL from colliding."]
          ]
        },
        {
          id: "views", t: "Views: FBV vs CBV & generic views", level: "basic",
          tldr: "A view is any callable that takes a request and returns a response; class-based views add reuse through inheritance and mixins.",
          points: [
            "**Function-based views (FBV)** are explicit and easy to read. You branch on `request.method` yourself.",
            "**Class-based views (CBV)** dispatch by HTTP method (`get()`, `post()`), and `as_view()` creates a **new instance per request**, so storing state on `self` is safe.",
            "**Generic views** cover common patterns: `TemplateView`, `ListView`, `DetailView`, `CreateView`, `UpdateView`, `DeleteView`, `FormView`, `RedirectView`.",
            "Customise generic views by overriding hooks: `get_queryset()`, `get_context_data()`, `get_object()`, `form_valid()`, `get_success_url()`.",
            "Add behaviour with mixins such as `LoginRequiredMixin` and `PermissionRequiredMixin`. They must come **before** the base view in the class list.",
            "Shortcuts: `render()`, `redirect()`, `get_object_or_404()`, `get_list_or_404()`. Return `JsonResponse` for simple JSON."
          ],
          table: {
            title: "FBV vs CBV",
            head: ["", "Function-based", "Class-based / generic"],
            rows: [
              ["Readability", "Explicit, top to bottom", "Logic spread over inherited hooks"],
              ["Reuse", "Decorators, helper functions", "Inheritance and mixins"],
              ["HTTP methods", "`if request.method == 'POST'`", "Separate `get()` / `post()` methods"],
              ["Boilerplate for CRUD", "More", "Very little with generic views"],
              ["Adding auth", "`@login_required`", "`LoginRequiredMixin`"],
              ["Best for", "One-off or unusual logic", "Standard list / detail / form pages"]
            ]
          },
          code: {
            src: `from django.contrib.auth.decorators import login_required
from django.contrib.auth.mixins import LoginRequiredMixin
from django.shortcuts import get_object_or_404, redirect, render
from django.views.generic import ListView, UpdateView
from .forms import CommentForm
from .models import Post

@login_required
def post_detail(request, pk):                       # FBV
    post = get_object_or_404(Post, pk=pk, published=True)
    form = CommentForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        form.instance.post, form.instance.author = post, request.user
        form.save()
        return redirect("blog:post-detail", pk=pk)  # Post/Redirect/Get
    return render(request, "blog/post_detail.html", {"post": post, "form": form})

class PostListView(ListView):                       # generic CBV
    model = Post
    paginate_by = 20
    template_name = "blog/post_list.html"           # default: blog/post_list.html

    def get_queryset(self):
        return Post.objects.filter(published=True).select_related("author")

class PostUpdateView(LoginRequiredMixin, UpdateView):   # mixin first
    model = Post
    fields = ["title", "body"]

    def get_queryset(self):                         # users edit only their posts
        return Post.objects.filter(author=self.request.user)`
          },
          tips: [
            "Put the per-user filter in `get_queryset()`, not just in the template. Otherwise anyone can edit `/posts/7/edit/` by guessing the id.",
            "After a successful POST, always redirect (Post/Redirect/Get) so a browser refresh does not submit the form again."
          ],
          qa: [
            ["When would you choose an FBV over a CBV?", "I use an **FBV** when the logic is unusual or short and I want it readable from top to bottom. I use **generic CBVs** for standard CRUD pages, where `ListView` or `UpdateView` removes most of the code. CBVs are also better when several views share behaviour through mixins."],
            ["How does `as_view()` work?", "`as_view()` is a class method that returns a plain **function**. On each request that function creates a **new instance** of the class, stores `request`, `args` and `kwargs` on it, and calls `dispatch()`, which picks `get()`, `post()` and so on by HTTP method, or returns 405."],
            ["How do you restrict an `UpdateView` so users can only edit their own objects?", "Override **`get_queryset()`** to filter by `self.request.user`. `get_object()` then looks up the pk inside that filtered queryset, so other users' objects give a 404. Add `LoginRequiredMixin` first in the base classes."]
          ]
        }
      ]
    },
    {
      g: "Models, migrations & the ORM",
      items: [
        {
          id: "models", t: "Models, fields & Meta", level: "basic",
          tldr: "A model class maps to a table; fields map to columns, and `Meta` holds table-level options like ordering, constraints and indexes.",
          points: [
            "Common fields: `CharField(max_length)`, `TextField`, `IntegerField`, `DecimalField(max_digits, decimal_places)`, `BooleanField`, `DateTimeField(auto_now_add / auto_now)`, `EmailField`, `SlugField`, `JSONField`, `FileField` / `ImageField`, `UUIDField`.",
            "Relations: `ForeignKey` (many-to-one), `OneToOneField`, `ManyToManyField` (with an optional `through` model for extra columns).",
            "`on_delete` is required on FKs: `CASCADE`, `PROTECT`, `RESTRICT`, `SET_NULL` (needs `null=True`), `SET_DEFAULT`, `SET(...)`, `DO_NOTHING`.",
            "`related_name` names the reverse accessor (`author.books.all()` instead of `author.book_set.all()`).",
            "`Meta` options: `ordering`, `db_table`, `verbose_name`, `constraints` (`UniqueConstraint`, `CheckConstraint`), `indexes`, `abstract`, `proxy`, `permissions`.",
            "Every model gets an auto primary key. New projects set `DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'`. Django 5.2 added `CompositePrimaryKey`."
          ],
          table: {
            title: "Model inheritance",
            head: ["Style", "Tables", "Use when"],
            rows: [
              ["Abstract base (`Meta.abstract = True`)", "Only child tables, fields copied in", "Sharing common fields like `created_at`"],
              ["Multi-table", "Parent + child table joined by a one-to-one", "Child really 'is a' parent and you query parents too"],
              ["Proxy (`Meta.proxy = True`)", "No new table", "Different Python behaviour, manager or admin for the same rows"]
            ]
          },
          code: {
            src: `from django.conf import settings
from django.db import models
from django.db.models import Q

class TimeStamped(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True                         # no table of its own

class Book(TimeStamped):
    title = models.CharField(max_length=200)
    slug = models.SlugField(unique=True)
    price = models.DecimalField(max_digits=8, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="books")
    tags = models.ManyToManyField("Tag", blank=True)
    subtitle = models.CharField(max_length=200, blank=True)   # '' not NULL

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["author", "created_at"])]
        constraints = [
            models.CheckConstraint(condition=Q(price__gte=0), name="price_non_negative"),
        ]

    def __str__(self):
        return self.title

    def get_absolute_url(self):
        from django.urls import reverse
        return reverse("shop:book-detail", args=[self.slug])`
          },
          tips: [
            "`CheckConstraint(check=...)` was renamed to `condition=` in Django 5.1; older code uses `check=`.",
            "Always reference the user model as `settings.AUTH_USER_MODEL` in FKs, never `auth.User` directly.",
            "`Meta.ordering` adds an ORDER BY to every query, which can cost performance on big tables."
          ],
          qa: [
            ["What is the difference between `null=True` and `blank=True`?", "**`null`** is a database setting: the column allows NULL. **`blank`** is a validation setting: forms and `full_clean()` allow an empty value. For text fields Django's convention is `blank=True` without `null=True`, so 'empty' has one representation, the empty string."],
            ["Explain the `on_delete` options.", "`CASCADE` deletes the child rows too. `PROTECT` refuses the delete with `ProtectedError`. `RESTRICT` is like PROTECT but allows the delete when the child is also being deleted through another cascade. `SET_NULL` / `SET_DEFAULT` / `SET()` update the FK. `DO_NOTHING` leaves it to the database. Note that Django **emulates** cascades in Python; it does not create `ON DELETE` clauses in SQL."],
            ["Abstract base class vs multi-table inheritance vs proxy model?", "An **abstract** base just copies fields into each child table, with no joins. **Multi-table** inheritance creates a table per class linked by a one-to-one, so every child query needs a JOIN. A **proxy** model uses the same table and only changes Python behaviour, such as default ordering, methods or the admin."]
          ]
        },
        {
          id: "migrations", t: "Migrations", level: "basic",
          tldr: "Migrations are versioned Python files that describe schema changes; `makemigrations` writes them and `migrate` applies them.",
          points: [
            "`makemigrations` compares models to the **state built from existing migration files** (not the live DB) and writes new operations.",
            "`migrate` applies unapplied migrations and records them in the `django_migrations` table. `migrate app 0003` rolls back to that migration.",
            "Inspect with `showmigrations` and `sqlmigrate app 0004` (prints the SQL). `--fake` marks a migration applied without running it.",
            "**Data migrations** use `RunPython(forwards, backwards)`. Get models with `apps.get_model('shop', 'Book')`, the **historical** version, not by importing.",
            "Two developers creating migration 0005 on different branches causes a conflict. `makemigrations --merge` creates a merge migration.",
            "`squashmigrations` combines a long chain into one file to speed up test DB creation."
          ],
          code: {
            title: "A data migration with a reverse step",
            src: `# shop/migrations/0005_fill_slugs.py  (created with: makemigrations shop --empty)
from django.db import migrations
from django.utils.text import slugify

def fill_slugs(apps, schema_editor):
    Book = apps.get_model("shop", "Book")          # historical model
    for book in Book.objects.filter(slug="").only("id", "title").iterator():
        book.slug = slugify(book.title)
        book.save(update_fields=["slug"])

def clear_slugs(apps, schema_editor):
    apps.get_model("shop", "Book").objects.update(slug="")

class Migration(migrations.Migration):
    dependencies = [("shop", "0004_book_slug")]
    operations = [migrations.RunPython(fill_slugs, clear_slugs)]`
          },
          tips: [
            "Always commit migration files. Never edit a migration that has already run in production; write a new one.",
            "Adding a NOT NULL column to a big table: add it as nullable, backfill in batches, then make it NOT NULL in a later migration to avoid long locks.",
            "On PostgreSQL each migration runs in a transaction by default. Set `atomic = False` for operations that cannot run in one, such as `CREATE INDEX CONCURRENTLY`."
          ],
          qa: [
            ["What is the difference between `makemigrations` and `migrate`?", "**`makemigrations`** only writes files: it diffs your models against the state described by the existing migrations. **`migrate`** talks to the database: it runs unapplied migrations in dependency order and records them in `django_migrations`."],
            ["Why must data migrations use `apps.get_model()`?", "A migration has to work years later. Importing `shop.models.Book` gives you **today's** model, which may have fields that do not exist yet at that migration step. `apps.get_model()` gives the **historical model** that matches the schema at that point. Custom methods are not available on it, only fields (and managers marked `use_in_migrations`)."],
            ["How do you deploy a schema change with zero downtime?", "Make every migration **backwards compatible** with the code that is still running. To rename a column: add the new column, write to both, backfill, switch reads, then drop the old column in a later release. Add columns as nullable or with a default, and build big indexes concurrently. Run `migrate` as a separate release step before switching traffic."],
            ["Two branches both added migration 0007. What do you do?", "Run **`makemigrations --merge`**, which creates a merge migration depending on both leaves. If the two migrations touch the same fields, check the result by hand, or delete the unapplied one and regenerate it on top of the other."]
          ]
        },
        {
          id: "querysets", t: "QuerySets: laziness, Q & F, managers", level: "mid",
          tldr: "A QuerySet is a lazy, chainable description of a SELECT; `Q` combines conditions, `F` references columns, and managers are where querysets start.",
          points: [
            "Chaining `filter()`, `exclude()`, `order_by()`, `values()` returns a **new** QuerySet and runs no SQL.",
            "Evaluation happens on iteration, `list()`, `len()`, `bool()`, `repr()`, pickling or slicing with a step. The rows are then kept in the **result cache**.",
            "Cheap checks: `exists()` instead of `if qs:`, `count()` instead of `len(qs)` when you do not need the rows. A slice like `qs[:10]` becomes `LIMIT` and stays lazy.",
            "`get()` raises `DoesNotExist` or `MultipleObjectsReturned`. `first()` returns `None`. `get_or_create()` and `update_or_create()` return `(obj, created)`.",
            "Keyword lookups are ANDed. Use **`Q`** for `|` (OR), `&` and `~` (NOT). Use **`F`** to compare two columns or update a column from its own value in SQL.",
            "A **manager** (`objects`) is the entry point. Put reusable filters on a custom `QuerySet` and expose it with `QuerySet.as_manager()` so they chain.",
            "Use `iterator()` for huge result sets (no cache, streams in chunks) and `values()` / `values_list(flat=True)` when you do not need model instances."
          ],
          code: [
            {
              title: "Q, F and a custom QuerySet",
              src: `from django.db.models import F, Q

# OR + NOT; joins through the FK automatically
Book.objects.filter(Q(price__lt=20) | Q(author__name="Ann")).exclude(stock=0)

# compare two columns
Book.objects.filter(stock__lt=F("reorder_at"))

# atomic in-database update: UPDATE ... SET stock = stock - 1
Book.objects.filter(pk=book_id, stock__gt=0).update(stock=F("stock") - 1)

class BookQuerySet(models.QuerySet):
    def published(self):
        return self.filter(published=True)

    def cheap(self, limit=20):
        return self.filter(price__lt=limit)

class Book(models.Model):
    ...
    objects = BookQuerySet.as_manager()

Book.objects.published().cheap().order_by("title")   # chainable`
            },
            {
              title: "The SQL those calls produce",
              lang: "sql",
              src: `CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE book (id INTEGER PRIMARY KEY, title TEXT, price INT,
                   stock INT, reorder_at INT, author_id INT REFERENCES author(id));
INSERT INTO author VALUES (1, 'Ann'), (2, 'Bob');
INSERT INTO book VALUES (1, 'Django 101', 30, 5, 10, 1), (2, 'ORM Tricks', 15, 0, 3, 2),
                        (3, 'DRF Basics', 25, 8, 2, 2), (4, 'Async Py', 12, 4, 1, 2);

-- Book.objects.filter(Q(price__lt=20) | Q(author__name="Ann")).exclude(stock=0)
SELECT b.title, b.price, b.stock FROM book b
INNER JOIN author a ON b.author_id = a.id
WHERE (b.price < 20 OR a.name = 'Ann') AND NOT (b.stock = 0);

-- Book.objects.filter(stock__lt=F("reorder_at"))   column vs column
SELECT title, stock, reorder_at FROM book WHERE stock < reorder_at;

-- Book.objects.filter(pk=3).update(stock=F("stock") - 1)   done in the DB
UPDATE book SET stock = stock - 1 WHERE id = 3;
SELECT id, stock FROM book WHERE id = 3;`,
              out: `title       price  stock
----------  -----  -----
Django 101  30     5    
Async Py    12     4    
title       stock  reorder_at
----------  -----  ----------
Django 101  5      10        
ORM Tricks  0      3         
id  stock
--  -----
3   7`
            },
            {
              title: "Laziness and the result cache (toy model in plain Python)",
              src: `class QuerySet:
    """Toy model of Django's lazy, chainable QuerySet."""
    def __init__(self, rows, filters=(), cache=None):
        self.rows, self.filters, self._cache = rows, filters, cache

    def filter(self, **kw):                 # returns a NEW queryset, runs nothing
        return QuerySet(self.rows, self.filters + tuple(kw.items()))

    def _fetch(self):
        if self._cache is None:
            print("  -> SQL executed")
            self._cache = [r for r in self.rows
                           if all(r[k] == v for k, v in self.filters)]
        return self._cache

    def __iter__(self):
        return iter(self._fetch())

    def __len__(self):
        return len(self._fetch())

rows = [{"name": "Ann", "active": True}, {"name": "Bob", "active": False}]
qs = QuerySet(rows).filter(active=True)   # nothing printed: lazy
print("built queryset")
print([r["name"] for r in qs])            # first iteration hits the DB
print(len(qs))                            # reuses the result cache
print(len(QuerySet(rows).filter(active=True)))   # new queryset, new query`,
              out: `built queryset
  -> SQL executed
['Ann']
1
  -> SQL executed
1`
            }
          ],
          tips: [
            "`Book.objects.all()[0]` and then `Book.objects.all()[0]` again run two queries. Assign the queryset to a variable to reuse its cache.",
            "`obj.stock -= 1; obj.save()` is a read-modify-write **race**. Two requests can both read 5 and both write 4. Use `F()` or `select_for_update()`.",
            "`filter(tags__name='a').filter(tags__name='b')` and `filter(tags__name='a', tags__name='b')` mean different things on multi-valued relations: separate filter calls can match different related rows."
          ],
          qa: [
            ["What does it mean that QuerySets are lazy?", "Building a QuerySet only builds a **query object**. No SQL runs until you need the data: iterating, `list()`, `len()`, `bool()`, `repr()` or step slicing. This lets you chain filters cheaply and pass querysets around. After evaluation, the rows are kept in the queryset's **result cache**, so iterating the same object again does not query again."],
            ["What are `Q` and `F` objects?", "**`Q`** wraps a condition so you can combine conditions with `|`, `&` and `~`, which keyword arguments cannot express. **`F`** refers to a column's value inside the database. It lets you compare two fields and do atomic updates like `F('views') + 1` without loading the row into Python."],
            ["`count()` vs `len()`, and `exists()` vs `if qs`?", "`count()` runs `SELECT COUNT(*)`; `len()` loads every row and counts in Python. `exists()` runs a tiny `LIMIT 1` query; `if qs:` loads the full result. Use `len()` / `if qs` only if you are going to use the rows anyway, since then the cache is reused."],
            ["What is a manager and why write a custom one?", "A **manager** is the interface through which a model gets querysets; `objects` is the default. A custom manager or **custom QuerySet** puts business filters like `published()` or `for_user(u)` in one place. With `as_manager()` those methods also chain after `filter()`. You can override `get_queryset()` on a manager to change the default set, for example to hide soft-deleted rows."]
          ],
          hood: {
            impl: "A QuerySet holds a `Query` object (a tree of WHERE nodes, joins and ordering) that the database backend's compiler turns into SQL only when the queryset is evaluated.",
            diagram: `Book.objects            Manager
   .filter(a=1)  ──► QuerySet #1 ─ Query: WHERE a=1
   .exclude(b=2) ──► QuerySet #2 ─ Query: WHERE a=1 AND NOT b=2
   .order_by("c")──► QuerySet #3 ─ Query: ... ORDER BY c
                       │   (clones, nothing sent yet)
     for x in qs:      ▼
┌──────────────────────────────────┐
│ SQLCompiler.as_sql()             │ Query tree → SQL + params
└───────────────┬──────────────────┘
                ▼
┌──────────────────────────────────┐
│ DB cursor.execute(sql, params)   │ parameterised: no injection
└───────────────┬──────────────────┘
                ▼
┌──────────────────────────────────┐
│ rows → model instances           │ stored in qs._result_cache
└──────────────────────────────────┘`,
            points: [
              "Every chained call clones the query, so a base queryset can be reused safely as the start of several different queries.",
              "Values are always passed as separate parameters to the driver, which is why the ORM is safe from SQL injection.",
              "`print(qs.query)` shows the SQL (with parameters inlined for display only); `connection.queries` lists executed queries when DEBUG is on."
            ]
          }
        },
        {
          id: "aggregation", t: "annotate vs aggregate, subqueries", level: "mid",
          tldr: "`aggregate()` collapses the queryset into one dict; `annotate()` adds a computed value to every row using GROUP BY.",
          points: [
            "`Book.objects.aggregate(total=Sum('price'))` → `{'total': ...}`. It is terminal: it returns a dict, not a queryset.",
            "`Author.objects.annotate(n=Count('books'))` → every author gets an `n` attribute. You can then `filter(n__gte=2)` (SQL `HAVING`) or `order_by('-n')`.",
            "**Order matters**: `filter()` before `annotate()` limits which related rows are counted (WHERE); `filter()` on the annotation after it becomes HAVING.",
            "Annotating two multi-valued relations at once (`Count('books')`, `Count('reviews')`) multiplies rows through the joins. Use `distinct=True` or subqueries.",
            "`Subquery` + `OuterRef` embed a correlated subquery; `Exists()` is ideal for 'has any' checks. Use `Coalesce` to turn NULL into a default.",
            "`values('field').annotate(...)` groups by that field, like `GROUP BY field`."
          ],
          table: {
            head: ["", "aggregate()", "annotate()"],
            rows: [
              ["Returns", "A dict", "A QuerySet"],
              ["Result per", "Whole queryset", "Each row (or each `values()` group)"],
              ["SQL", "Aggregate with no GROUP BY", "GROUP BY on the model's columns"],
              ["Chainable", "No (terminal)", "Yes: filter, order_by, values"],
              ["Example", "Total revenue", "Number of books per author"]
            ]
          },
          code: [
            {
              src: `from django.db.models import Avg, Count, Exists, Max, OuterRef, Subquery, Sum

Book.objects.aggregate(total=Sum("price"), max=Max("price"))
# -> {'total': Decimal(...), 'max': Decimal(...)}  one dict

authors = (Author.objects
           .annotate(n=Count("books"), avg=Avg("books__price"))
           .filter(n__gte=2)                 # HAVING COUNT(...) >= 2
           .order_by("-n"))

# latest book title per author, as a correlated subquery
latest = Book.objects.filter(author=OuterRef("pk")).order_by("-created_at")
Author.objects.annotate(latest_title=Subquery(latest.values("title")[:1]))

# "has any out-of-stock book?" without duplicating rows
Author.objects.annotate(
    has_gap=Exists(Book.objects.filter(author=OuterRef("pk"), stock=0)))`
            },
            {
              title: "What the database runs",
              lang: "sql",
              src: `CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE book (id INTEGER PRIMARY KEY, title TEXT, price INT, author_id INT);
INSERT INTO author VALUES (1, 'Ann'), (2, 'Bob'), (3, 'Cy');
INSERT INTO book VALUES (1, 'A', 30, 1), (2, 'B', 15, 2), (3, 'C', 25, 2), (4, 'D', 12, 2);

-- Author.objects.annotate(n=Count("book"), avg=Avg("book__price"))
--   -> one value PER ROW (GROUP BY)
SELECT a.name, COUNT(b.id) AS n, ROUND(AVG(b.price), 1) AS avg FROM author a
LEFT OUTER JOIN book b ON b.author_id = a.id
GROUP BY a.id, a.name ORDER BY a.name;

-- ...annotate(n=Count("book")).filter(n__gte=2)   -> HAVING
SELECT a.name, COUNT(b.id) AS n FROM author a
LEFT OUTER JOIN book b ON b.author_id = a.id
GROUP BY a.id, a.name HAVING COUNT(b.id) >= 2;

-- Book.objects.aggregate(total=Sum("price"), max=Max("price"))
--   -> ONE dict for the whole queryset
SELECT SUM(price) AS total, MAX(price) AS max FROM book;`,
              out: `name  n  avg 
----  -  ----
Ann   1  30.0
Bob   3  17.3
Cy    0      
name  n
----  -
Bob   3
total  max
-----  ---
82     30`
            }
          ],
          tips: [
            "`Count` with a LEFT JOIN returns 0 for authors with no books, but `Avg` returns NULL. Wrap it in `Coalesce` if you need 0.",
            "`Meta.ordering` fields can sneak into GROUP BY in older Django versions; since 3.1 Django ignores `Meta.ordering` in aggregation queries."
          ],
          qa: [
            ["Difference between `aggregate()` and `annotate()`?", "**`aggregate()`** computes values over the whole queryset and returns a **dict**. **`annotate()`** computes a value **per object** using GROUP BY and returns a queryset, so you can keep filtering and ordering by the new field."],
            ["Why does `Count('books')` give a wrong, too-large number when I also count reviews?", "Annotating two **multi-valued relations** joins both tables, so each book row is repeated once per review. The counts multiply. Fix with `Count('books', distinct=True)`, or compute each count in its own `Subquery` so the joins do not interact."],
            ["How would you list authors whose newest book is cheaper than 20?", "Annotate with a **`Subquery`**: `Book.objects.filter(author=OuterRef('pk')).order_by('-created_at').values('price')[:1]`, then `filter(latest_price__lt=20)`. Everything runs as **one SQL query**."]
          ]
        },
        {
          id: "n-plus-one", t: "N+1, select_related, prefetch_related, only/defer", level: "adv",
          tldr: "Accessing a relation inside a loop runs one query per row; `select_related` and `prefetch_related` load the relations up front.",
          points: [
            "**N+1**: `for b in Book.objects.all(): b.author.name` runs 1 query for books plus N queries for authors.",
            "**`select_related('author')`**: forward FK and one-to-one (both directions). One query with a SQL **JOIN**. Can follow chains: `'author__publisher'`.",
            "**`prefetch_related('tags')`**: M2M and reverse FK (and also works for FKs). Runs **one extra query per relation** with `WHERE id IN (...)` and joins in Python.",
            "Use `Prefetch('books', queryset=Book.objects.filter(published=True), to_attr='published_books')` to filter or order the prefetched rows.",
            "Calling `.filter()` on a prefetched relation (`author.books.filter(...)`) ignores the cache and queries again. Filter in the `Prefetch` instead.",
            "**`only()` / `defer()`** limit loaded columns. Touching a deferred field later runs **one query per object**: a new N+1.",
            "Detect it with Django Debug Toolbar, `assertNumQueries` in tests, or nplusone / django-silk in development."
          ],
          table: {
            head: ["", "select_related", "prefetch_related"],
            rows: [
              ["Relations", "FK, one-to-one", "M2M, reverse FK, generic relations (and FK)"],
              ["SQL", "One query with JOIN", "1 + one query per relation (IN list)"],
              ["Join happens in", "Database", "Python"],
              ["Risk", "Wide rows, big joins duplicate data", "Huge IN lists, more memory"],
              ["Filter related rows", "Not applicable", "`Prefetch(queryset=...)`"]
            ]
          },
          code: [
            {
              src: `from django.db.models import Prefetch

# N+1: 1 + N queries
for book in Book.objects.all():
    print(book.title, book.author.name)

# 1 query (JOIN)
for book in Book.objects.select_related("author"):
    print(book.title, book.author.name)

# 2 queries: authors, then books WHERE author_id IN (...)
for author in Author.objects.prefetch_related("books"):
    print(author.name, [b.title for b in author.books.all()])

# filtered + stored on a list attribute
authors = Author.objects.prefetch_related(
    Prefetch("books", queryset=Book.objects.filter(stock__gt=0).only("id", "title", "author_id"),
             to_attr="in_stock"))

# test guard
def test_list_is_constant_queries(self):
    with self.assertNumQueries(2):
        self.client.get("/authors/")`
            },
            {
              title: "JOIN vs IN-list, as the database sees it",
              lang: "sql",
              src: `CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE book (id INTEGER PRIMARY KEY, title TEXT, author_id INT);
INSERT INTO author VALUES (1, 'Ann'), (2, 'Bob');
INSERT INTO book VALUES (1, 'Django 101', 1), (2, 'ORM Tricks', 2), (3, 'DRF Basics', 2);

-- Book.objects.select_related("author")   FK/one-to-one -> one JOIN query
SELECT b.id, b.title, a.name AS author FROM book b
INNER JOIN author a ON b.author_id = a.id;

-- Author.objects.prefetch_related("book_set")   reverse FK/M2M -> 2 queries
SELECT id, name FROM author;
SELECT id, title, author_id FROM book WHERE author_id IN (1, 2);
-- Python then stitches books onto each author in memory.`,
              out: `id  title       author
--  ----------  ------
1   Django 101  Ann   
2   ORM Tricks  Bob   
3   DRF Basics  Bob   
id  name
--  ----
1   Ann 
2   Bob 
id  title       author_id
--  ----------  ---------
1   Django 101  1        
2   ORM Tricks  2        
3   DRF Basics  2`
            }
          ],
          tips: [
            "In DRF, nested serializers are the most common N+1 source. Add `select_related` / `prefetch_related` in the viewset's `get_queryset()`.",
            "With `only()`, keep the FK column (`author_id`) if you will prefetch through it, or Django will load it lazily per row.",
            "The admin has `list_select_related` for the change list."
          ],
          qa: [
            ["What is the N+1 query problem and how do you fix it in Django?", "You run **1 query** to get a list and then **N more** because each row lazily loads a relation in a loop or template. Fix it with **`select_related`** for FK / one-to-one (one JOIN query) or **`prefetch_related`** for many-valued relations (one extra IN query). Confirm with Debug Toolbar or `assertNumQueries`."],
            ["Difference between `select_related` and `prefetch_related`?", "`select_related` does a **SQL JOIN** and works only for single-valued relations (FK, one-to-one). `prefetch_related` runs a **separate query** per relation and joins in Python, so it works for M2M and reverse FKs, where a JOIN would duplicate parent rows."],
            ["When can `only()` make performance worse?", "If code later reads a **deferred field**, Django runs one extra query **per instance** to fetch it. A template that shows a field you deferred turns one query into N+1. Use it only where the set of fields used is clear, or use `values()` instead."],
            ["Your API endpoint makes 300 queries. How do you investigate?", "Reproduce it with **Debug Toolbar** or log `connection.queries`, look for repeated similar queries, and find the loop that triggers them (often a serializer field or template). Add `select_related` / `prefetch_related` / annotations in `get_queryset()`, then lock it with an **`assertNumQueries`** test so it cannot regress."]
          ],
          hood: {
            impl: "`select_related` widens one SELECT with JOINs; `prefetch_related` runs the main query, collects the keys, runs one IN query per relation and attaches the results to each object's prefetch cache.",
            diagram: `select_related("author")
┌─────────────────────────────────────────────┐
│ SELECT book.*, author.* FROM book           │ 1 query
│ JOIN author ON book.author_id = author.id   │
└─────────────────────────────────────────────┘

prefetch_related("books")
┌──────────────────────────┐   ids = [1, 2, ...]
│ SELECT * FROM author     │ ──────────────┐
└──────────────────────────┘               ▼
┌──────────────────────────────────────────────┐
│ SELECT * FROM book WHERE author_id IN (1,2)  │
└──────────────────────┬───────────────────────┘
                       ▼
        Python: group books by author_id,
        fill author._prefetched_objects_cache`,
            points: [
              "A JOIN on a one-to-many would repeat the parent for every child; that is why Django refuses `select_related` on reverse FKs.",
              "`author.books.all()` reads the prefetch cache; any new filter or ordering builds a fresh queryset and bypasses it."
            ]
          }
        },
        {
          id: "bulk-transactions", t: "Bulk operations, transactions & locking", level: "adv",
          tldr: "Bulk APIs cut round trips but skip `save()` and signals; `transaction.atomic` gives all-or-nothing writes, and `select_for_update` locks rows.",
          points: [
            "`bulk_create(objs, batch_size=1000)` inserts many rows in few queries. It does **not** call `save()` or send `pre_save`/`post_save`. Options: `ignore_conflicts`, `update_conflicts`.",
            "`bulk_update(objs, ['price'])` and `queryset.update(...)` run UPDATE statements with **no `save()` and no signals**. `auto_now` fields are not touched by `update()`.",
            "`queryset.delete()` deletes in SQL but still emulates cascades and sends `pre_delete` / `post_delete` per object.",
            "By default Django runs in **autocommit** mode: each query commits on its own. `ATOMIC_REQUESTS = True` wraps every view in a transaction.",
            "`transaction.atomic()` (decorator or `with`) commits on success and rolls back on exception. Nested `atomic` blocks create **savepoints**.",
            "`select_for_update()` takes row locks (`SELECT ... FOR UPDATE`) until the transaction ends. It must run inside `atomic`. Options: `nowait`, `skip_locked`, `of`.",
            "`transaction.on_commit(fn)` runs `fn` only after the outer transaction commits. Use it for emails, cache invalidation and Celery tasks."
          ],
          code: {
            src: `from django.db import transaction
from django.db.models import F

@transaction.atomic
def place_order(user, book_id, qty):
    # lock the row so two buyers cannot oversell
    book = Book.objects.select_for_update().get(pk=book_id)
    if book.stock < qty:
        raise OutOfStock()
    book.stock = F("stock") - qty
    book.save(update_fields=["stock"])
    order = Order.objects.create(user=user, book=book, qty=qty)

    # runs only if the whole transaction commits
    transaction.on_commit(lambda: send_receipt.delay(order.id))
    return order

def import_rows(rows):
    with transaction.atomic():
        Book.objects.bulk_create(
            [Book(title=r["title"], price=r["price"]) for r in rows],
            batch_size=1000, ignore_conflicts=True)

def risky():
    with transaction.atomic():
        log_attempt()
        try:
            with transaction.atomic():        # savepoint
                charge_card()
        except PaymentError:
            pass                              # only the inner block rolled back`
          },
          tips: [
            "Do not catch a database exception **inside** an `atomic` block and keep querying. The transaction is broken; wrap the risky part in its own inner `atomic` instead.",
            "Sending a Celery task inside a transaction without `on_commit` can make the worker read data that is not committed yet (or never will be).",
            "Keep transactions short. Never call slow external APIs while holding row locks."
          ],
          qa: [
            ["Why might `bulk_create` or `update()` break your app's logic?", "They go straight to SQL: **no `save()` override, no `pre_save`/`post_save` signals, no `auto_now` updates** (for `update()`), and no per-object validation. Anything you put in `save()` or a signal (slug generation, audit logs, cache invalidation) is silently skipped."],
            ["How does `transaction.atomic` behave when nested?", "The outermost block opens a **transaction**. Each inner block creates a **savepoint**. If an inner block raises, only work since that savepoint is rolled back and the outer block can continue if it catches the error outside the inner block. If the outer block raises, everything rolls back."],
            ["Two users buy the last item at the same time. How do you prevent overselling?", "Either do the check and decrement in **one atomic UPDATE**: `filter(pk=id, stock__gte=qty).update(stock=F('stock') - qty)` and check that 1 row was updated. Or lock the row with **`select_for_update()`** inside `atomic`, check stock, then save. A DB **CheckConstraint** `stock >= 0` is a good last line of defence."],
            ["What is `transaction.on_commit` for?", "It registers a callback that runs **after the current transaction commits**, and never runs if it rolls back. Use it for side effects outside the database: emails, Celery tasks, webhooks, search indexing. In tests, `TestCase.captureOnCommitCallbacks()` lets you run them, since `TestCase` never really commits."]
          ]
        }
      ]
    },
    {
      g: "Request pipeline, templates & auth",
      items: [
        {
          id: "middleware", t: "Middleware", level: "mid",
          tldr: "Middleware is a chain of callables wrapped around the view that can change the request, the response, or short-circuit both.",
          points: [
            "A middleware is a factory that receives `get_response` and returns a callable taking a request. Code before `get_response(request)` runs on the way in, code after it runs on the way out.",
            "Order in `MIDDLEWARE` matters: top runs **first on the request** and **last on the response**.",
            "Optional hooks on class-based middleware: `process_view()` (after URL resolution, before the view), `process_exception()`, `process_template_response()`.",
            "Typical order: `SecurityMiddleware`, `SessionMiddleware`, `CommonMiddleware`, `CsrfViewMiddleware`, `AuthenticationMiddleware`, `MessageMiddleware`, `XFrameOptionsMiddleware`.",
            "`AuthenticationMiddleware` needs the session, so it must come after `SessionMiddleware`. It sets `request.user` lazily.",
            "Good uses: request IDs, timing, tenant detection, headers. Bad uses: per-view business logic (use decorators or mixins)."
          ],
          code: [
            {
              title: "A real middleware",
              src: `import time, uuid, logging
log = logging.getLogger(__name__)

class RequestIdMiddleware:
    def __init__(self, get_response):          # called once at start-up
        self.get_response = get_response

    def __call__(self, request):               # called per request
        request.id = request.headers.get("X-Request-ID") or uuid.uuid4().hex
        start = time.monotonic()
        response = self.get_response(request)
        response["X-Request-ID"] = request.id
        log.info("%s %s %.1fms", request.method, request.path,
                 (time.monotonic() - start) * 1000)
        return response

# settings.py
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "core.middleware.RequestIdMiddleware",
]`
            },
            {
              title: "The onion, simulated in plain Python",
              src: `# Same shape as Django middleware: a factory gets get_response, returns a callable.
def timing(get_response):
    def middleware(request):
        print("timing: before")
        response = get_response(request)
        print("timing: after")
        return response
    return middleware

def auth(get_response):
    def middleware(request):
        print("auth: before")
        if request.get("user") is None:
            print("auth: short-circuit 401")
            return {"status": 401}          # view and inner layers never run
        response = get_response(request)
        print("auth: after")
        return response
    return middleware

def view(request):
    print("view runs")
    return {"status": 200}

MIDDLEWARE = [timing, auth]                 # top = outermost layer
handler = view
for factory in reversed(MIDDLEWARE):        # Django builds the chain bottom-up
    handler = factory(handler)

print(handler({"user": "ann"}))
print(handler({"user": None}))`,
              out: `timing: before
auth: before
view runs
auth: after
timing: after
{'status': 200}
timing: before
auth: before
auth: short-circuit 401
timing: after
{'status': 401}`
            }
          ],
          tips: [
            "The `__init__` runs once per process, so do not store per-request data on `self`.",
            "For async support, mark middleware with `sync_capable` / `async_capable`; a sync-only middleware in an ASGI stack forces thread switches."
          ],
          qa: [
            ["What is middleware in Django and how is the order applied?", "**Middleware** is a list of layers wrapped around every view. On the request, they run from **top to bottom**; on the response, from **bottom to top**. Any layer can return a response early, and then the inner layers and the view never run."],
            ["Middleware vs decorator vs signal: when do you use each?", "**Middleware** for cross-cutting concerns that apply to almost every request (request IDs, security headers, tenant lookup). A **decorator / mixin** for behaviour on specific views (login required, caching one view). **Signals** for reacting to model or framework events, not to requests."],
            ["What does `process_view` give you that `__call__` does not?", "`process_view(request, view_func, view_args, view_kwargs)` runs **after URL resolution**, so you know which view will run and its arguments. You can check attributes on the view function or return a response to skip it. CSRF protection uses this hook to honour `@csrf_exempt`."]
          ],
          hood: {
            impl: "At start-up Django instantiates middleware from the bottom of the list up, each wrapping the next, so a request call becomes nested function calls around the view.",
            diagram: `request ─►┌─ SecurityMiddleware ──────────────────┐
          │ ┌─ SessionMiddleware ───────────────┐ │
          │ │ ┌─ CsrfViewMiddleware ──────────┐ │ │
          │ │ │ ┌─ AuthenticationMiddleware ┐ │ │ │
          │ │ │ │                           │ │ │ │
          │ │ │ │          view()           │ │ │ │
          │ │ │ │                           │ │ │ │
          │ │ │ └───────────────────────────┘ │ │ │
          │ │ └───────────────────────────────┘ │ │
          │ └───────────────────────────────────┘ │
response ◄└───────────────────────────────────────┘`,
            points: [
              "Short-circuit: returning from an outer layer means the inner layers never see the request.",
              "Exceptions from the view are converted to a response inside each layer, so outer layers still receive a normal response."
            ]
          }
        },
        {
          id: "signals", t: "Signals (and when not to use them)", level: "mid",
          tldr: "Signals let decoupled code react to events like `post_save`, but they are synchronous, hidden and easy to bypass.",
          points: [
            "Model signals: `pre_save`, `post_save` (with `created`), `pre_delete`, `post_delete`, `m2m_changed`. Others: `request_started`, `request_finished`, `post_migrate`, `user_logged_in`.",
            "Connect with `@receiver(post_save, sender=Order)` and import the module in `AppConfig.ready()`. Use `dispatch_uid` to avoid duplicate registration.",
            "Receivers run **synchronously**, in the **same thread and transaction** as the sender. A slow or failing receiver slows or breaks the save.",
            "They are **not** sent by `queryset.update()`, `bulk_create()`, `bulk_update()` or raw SQL.",
            "Good use: reacting to models you do not own (e.g. creating a `Profile` when a third-party `User` is created), or library hooks.",
            "Prefer explicit code for your own models: override `save()`, or call a **service function** like `create_order()` that does everything in sequence."
          ],
          code: {
            src: `# accounts/signals.py
from django.conf import settings
from django.db import transaction
from django.db.models.signals import post_save
from django.dispatch import receiver

@receiver(post_save, sender=settings.AUTH_USER_MODEL, dispatch_uid="create_profile")
def create_profile(sender, instance, created, **kwargs):
    if created:
        Profile.objects.create(user=instance)
        transaction.on_commit(lambda: send_welcome.delay(instance.pk))

# accounts/apps.py
from django.apps import AppConfig

class AccountsConfig(AppConfig):
    name = "accounts"

    def ready(self):
        from . import signals  # noqa: F401  registers the receivers`
          },
          tips: [
            "Signals make control flow invisible: someone reading `order.save()` cannot see that it also charges a card. Explicit beats implicit.",
            "`post_save` is inside the transaction. Use `on_commit` before sending anything to the outside world."
          ],
          qa: [
            ["What are Django signals and how do they work?", "Signals are an **observer pattern**: a sender calls `signal.send()` and every connected **receiver** function is called with the arguments. Django sends built-in ones for model saves and deletes, requests and migrations, and you can define your own with `Signal()`."],
            ["Are signals asynchronous?", "**No.** Receivers run synchronously in the same thread, inside the same database transaction as the save. Django 5.0 added `asend()` for async code, but that is still not a background job. For real background work, use Celery or Django 6's tasks framework from an `on_commit` callback."],
            ["Why do many teams avoid signals for business logic?", "They **hide control flow**, run in an unclear order, are skipped by `update()` and `bulk_create()`, and make tests harder because saving a model has side effects. An explicit service function or a `save()` override is easier to read, test and debug. Signals are best for decoupling from apps you do not own."]
          ]
        },
        {
          id: "templates-forms", t: "Templates, forms & ModelForm", level: "basic",
          tldr: "The Django Template Language renders auto-escaped HTML with inheritance; forms validate input and ModelForms map it onto models.",
          points: [
            "Template syntax: `{{ variable|filter }}`, `{% tag %}`. Inheritance with `{% extends 'base.html' %}` and `{% block content %}`. Reuse with `{% include %}`.",
            "Output is **auto-escaped**. `|safe` and `mark_safe()` turn this off, so never apply them to user input.",
            "**Context processors** add variables to every template (`request`, `user`, `messages`). Custom tags and filters live in `templatetags/`.",
            "Django 6.0 added **template partials**: `{% partialdef name %}` and `{% partial name %}`, also loadable as `'page.html#name'`.",
            "A **Form** declares fields; `is_valid()` runs field cleaning, then `clean_<field>()` methods, then `clean()` for cross-field rules. Read data from `cleaned_data`.",
            "A **ModelForm** builds fields from a model (`Meta.model`, `Meta.fields`), validates model constraints and saves with `save()`. `save(commit=False)` lets you set extra fields first."
          ],
          code: [
            {
              title: "ModelForm with validation",
              src: `from django import forms
from .models import Book

class BookForm(forms.ModelForm):
    class Meta:
        model = Book
        fields = ["title", "price", "stock"]      # never use "__all__" for user forms

    def clean_title(self):                        # single field
        title = self.cleaned_data["title"].strip()
        if title.lower() == "untitled":
            raise forms.ValidationError("Pick a real title.")
        return title

    def clean(self):                              # cross-field
        data = super().clean()
        if data.get("price") == 0 and data.get("stock", 0) > 100:
            self.add_error("price", "Free books are limited to 100 copies.")
        return data

def create_book(request):
    form = BookForm(request.POST or None)
    if form.is_valid():
        book = form.save(commit=False)
        book.author = request.user                # field not in the form
        book.save()
        form.save_m2m()                           # needed after commit=False
        return redirect(book)
    return render(request, "shop/book_form.html", {"form": form})`
            },
            {
              title: "Template inheritance",
              lang: "html",
              src: `{# base.html #}
<html><body>
  <nav>{% if user.is_authenticated %}Hi {{ user.username }}{% endif %}</nav>
  {% block content %}{% endblock %}
</body></html>

{# shop/book_form.html #}
{% extends "base.html" %}
{% block content %}
  <form method="post">
    {% csrf_token %}
    {{ form.as_div }}
    <button>Save</button>
  </form>
{% endblock %}`
            }
          ],
          tips: [
            "`fields = '__all__'` on a user-facing form is a **mass-assignment** risk: a new `is_admin` field becomes editable automatically.",
            "Templates should not run queries in loops. Prepare data in the view with `select_related` / `prefetch_related`."
          ],
          qa: [
            ["Form vs ModelForm?", "A **Form** is a standalone set of fields and validation, used for things like search or contact forms. A **ModelForm** generates its fields from a model, runs model validation (including unique checks) and has `save()` to create or update the instance."],
            ["Explain the form validation order.", "`is_valid()` triggers `full_clean()`: each field's `to_python()`, `validate()` and validators run; then each **`clean_<field>()`**; then the form's **`clean()`** for cross-field rules. For ModelForms, `_post_clean()` also runs the model's `full_clean()`. Errors are collected in `form.errors`."],
            ["How does Django protect templates against XSS?", "**Auto-escaping**: every `{{ var }}` is HTML-escaped (`<` becomes `&lt;`). It is turned off only by `|safe`, `{% autoescape off %}` or `mark_safe()`. Escaping does not cover every context, though: values inside JavaScript or URLs need `json_script` or proper encoding."]
          ]
        },
        {
          id: "auth-admin", t: "Auth, custom user, permissions & admin", level: "mid",
          tldr: "`django.contrib.auth` gives users, groups, permissions and login views; always start with a custom user model, and use the admin for internal CRUD.",
          points: [
            "`authenticate(request, username, password)` checks credentials through `AUTHENTICATION_BACKENDS`; `login()` stores the user id in the session; `logout()` flushes it.",
            "Passwords are **hashed** (PBKDF2 by default, Argon2 / bcrypt available). Use `set_password()`, never assign `user.password` directly.",
            "**Custom user**: extend `AbstractUser` to add fields, or `AbstractBaseUser` + `PermissionsMixin` for full control (e.g. email login). Set `AUTH_USER_MODEL` **before the first migration**.",
            "Reference the user with `get_user_model()` in code and `settings.AUTH_USER_MODEL` in FKs.",
            "Each model gets `add`, `change`, `delete`, `view` permissions. Check with `user.has_perm('shop.change_book')`. Group users with **Groups**. Object-level permissions need a backend such as django-guardian.",
            "Protect views with `@login_required`, `@permission_required`, `LoginRequiredMixin`, or (Django 5.1+) `LoginRequiredMiddleware` with `@login_not_required` on public views.",
            "**Admin**: `@admin.register(Model)` with a `ModelAdmin`: `list_display`, `list_filter`, `search_fields`, `list_select_related`, `autocomplete_fields`, `inlines`, `actions`, `readonly_fields`."
          ],
          table: {
            title: "Custom user options",
            head: ["Base class", "You get", "Choose when"],
            rows: [
              ["`AbstractUser`", "All default fields (username, email, names, flags)", "You only want to add fields"],
              ["`AbstractBaseUser` + `PermissionsMixin`", "Only password + last_login (+ perms)", "Different login field or a very different user"],
              ["Profile model (one-to-one)", "Separate table for extra data", "Optional app-specific data, or the project already shipped"]
            ]
          },
          code: {
            src: `# accounts/models.py
from django.contrib.auth.models import AbstractUser
from django.db import models

class User(AbstractUser):
    email = models.EmailField(unique=True)
    USERNAME_FIELD = "email"                 # log in with email
    REQUIRED_FIELDS = ["username"]

# settings.py
AUTH_USER_MODEL = "accounts.User"

# shop/admin.py
from django.contrib import admin
from .models import Book, Review

class ReviewInline(admin.TabularInline):
    model = Review
    extra = 0

@admin.register(Book)
class BookAdmin(admin.ModelAdmin):
    list_display = ["title", "author", "price", "stock"]
    list_filter = ["created_at"]
    search_fields = ["title", "author__email"]
    list_select_related = ["author"]
    autocomplete_fields = ["author"]
    inlines = [ReviewInline]
    actions = ["mark_out_of_stock"]

    @admin.action(description="Mark selected as out of stock")
    def mark_out_of_stock(self, request, queryset):
        queryset.update(stock=0)`
          },
          tips: [
            "Swapping to a custom user mid-project means rewriting FKs and migrations by hand. Start every project with one, even if it is empty.",
            "The admin is for trusted staff, not end users. Put it on a non-default URL and require 2FA in production."
          ],
          qa: [
            ["Why should every new project use a custom user model?", "Changing `AUTH_USER_MODEL` after tables and FKs exist is **very hard**: migrations, FKs and the `auth_user` table all depend on it. Starting with `class User(AbstractUser): pass` costs nothing and lets you add fields or switch to email login later."],
            ["`AbstractUser` vs `AbstractBaseUser`?", "**`AbstractUser`** is the full default user (username, email, first/last name, is_staff and so on) that you extend. **`AbstractBaseUser`** gives only password hashing and `last_login`; you define every field, `USERNAME_FIELD` and a custom manager, and add `PermissionsMixin` for groups and permissions."],
            ["How do permissions work in Django?", "Django creates **add / change / delete / view** permissions per model, plus custom ones from `Meta.permissions`. They are assigned to users directly or through **groups**, and checked with `user.has_perm('app.codename')`, `@permission_required` or `PermissionRequiredMixin`. Superusers pass every check. Built-in permissions are model-level; object-level checks need a custom backend or django-guardian."],
            ["How are passwords stored?", "As a **salted hash** string `algorithm$iterations$salt$hash`, PBKDF2-SHA256 by default. `PASSWORD_HASHERS` lists the allowed hashers; the first is used for new passwords, and old hashes are **upgraded on login**. `check_password()` compares in constant time."]
          ]
        },
        {
          id: "security", t: "Sessions, CSRF & security settings", level: "mid",
          tldr: "Django ships defences for CSRF, XSS, SQL injection, clickjacking and session fixation; you must still configure HTTPS settings for production.",
          points: [
            "**Sessions**: the cookie holds only a random session key; the data lives in the backend: database (default), cache, `cached_db`, file, or signed cookies.",
            "Login **rotates the session key** (`cycle_key`) to stop session fixation. Session cookies are `HttpOnly` by default.",
            "**CSRF**: `CsrfViewMiddleware` checks POST/PUT/PATCH/DELETE for a token (form field `csrfmiddlewaretoken` or `X-CSRFToken` header) matching the `csrftoken` cookie, and checks `Origin` for HTTPS requests.",
            "Cross-origin front ends must be listed in `CSRF_TRUSTED_ORIGINS`. Use `@csrf_exempt` only for endpoints authenticated another way (e.g. signed webhooks).",
            "Production settings: `DEBUG=False`, `ALLOWED_HOSTS`, `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `SECURE_PROXY_SSL_HEADER` behind a proxy.",
            "SQL injection: the ORM parameterises everything. With `raw()` or `cursor.execute()`, pass values as `params`, never with f-strings.",
            "Django 6.0 adds built-in **Content Security Policy** support (`ContentSecurityPolicyMiddleware`, `SECURE_CSP`). `X_FRAME_OPTIONS = 'DENY'` blocks clickjacking."
          ],
          table: {
            title: "Threat → Django defence",
            head: ["Threat", "Defence", "How you break it"],
            rows: [
              ["CSRF", "`CsrfViewMiddleware` + `{% csrf_token %}`", "`@csrf_exempt` on cookie-auth views"],
              ["XSS", "Template auto-escaping, CSP", "`|safe` / `mark_safe` on user input"],
              ["SQL injection", "Parameterised ORM queries", "f-strings in `raw()` / `extra()`"],
              ["Clickjacking", "`XFrameOptionsMiddleware`", "Removing it or allowing all frames"],
              ["Host header attacks", "`ALLOWED_HOSTS`", "`ALLOWED_HOSTS = ['*']`"],
              ["Session hijacking", "Secure + HttpOnly cookies, HTTPS, key rotation", "`DEBUG=True` / HTTP in production"]
            ]
          },
          code: {
            src: `# settings/prod.py
import os
DEBUG = False
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
ALLOWED_HOSTS = ["shop.example.com"]
CSRF_TRUSTED_ORIGINS = ["https://shop.example.com"]

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")   # behind Nginx/ALB
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

# raw SQL: always parameters
Book.objects.raw("SELECT * FROM shop_book WHERE title = %s", [title])

# then verify:
#   python manage.py check --deploy`
          },
          tips: [
            "`DEBUG=True` in production leaks settings, SQL and stack traces on every error page.",
            "Rotating `SECRET_KEY` invalidates sessions and signed tokens. Use `SECRET_KEY_FALLBACKS` to rotate gradually."
          ],
          qa: [
            ["How does Django's CSRF protection work?", "Django sets a secret in the **`csrftoken` cookie** and puts a masked copy into forms via `{% csrf_token %}`. For unsafe methods, `CsrfViewMiddleware` checks that the submitted token matches the cookie, and on HTTPS also checks `Origin`/`Referer`. An attacker's site can make the browser send the cookie but cannot read it, so it cannot supply a matching token."],
            ["Where is session data stored?", "By default in the **`django_session` table**; the browser only has the session id cookie. You can switch `SESSION_ENGINE` to cache, `cached_db` (cache with DB fallback), files, or **signed cookies**, where the data itself sits in the cookie. That last one is tamper-proof but readable by the client and limited in size."],
            ["Do you need CSRF protection for a JSON API?", "If the API authenticates with **cookies** (session auth), **yes**, because the browser sends cookies automatically. DRF's `SessionAuthentication` enforces CSRF for that reason. With **token or JWT in a header**, the browser does not attach credentials automatically, so CSRF does not apply, though XSS can still steal tokens kept in JavaScript."]
          ]
        }
      ]
    },
    {
      g: "Performance, async & background work",
      items: [
        {
          id: "caching-static", t: "Caching, static & media files", level: "mid",
          tldr: "Django caches at site, view, fragment or low-level granularity through pluggable backends; static files are collected and served by a web server or CDN.",
          points: [
            "Backends: `RedisCache` (built in since 4.0), `PyMemcacheCache`, `LocMemCache` (default, per process), `DatabaseCache`, `FileBasedCache`, `DummyCache`.",
            "Levels: **per-site** (`UpdateCacheMiddleware` + `FetchFromCacheMiddleware`), **per-view** (`@cache_page(60)`), **template fragment** (`{% cache 300 sidebar %}`), **low-level** (`cache.get/set/get_or_set/delete`).",
            "Invalidate explicitly on writes (delete keys in `on_commit`) or use versioned keys. TTL alone means stale data until expiry.",
            "**Static** files (your CSS/JS): `STATIC_URL`, `STATICFILES_DIRS`, and `STATIC_ROOT` as the target of `collectstatic`. Use `ManifestStaticFilesStorage` for hashed names and long cache headers.",
            "**Media** files (user uploads): `MEDIA_URL`, `MEDIA_ROOT`, `FileField(upload_to=...)`. In production store them on S3/GCS with django-storages; never serve them from Django itself.",
            "Since 4.2, storages are configured with the `STORAGES` setting (`default` and `staticfiles` keys)."
          ],
          table: {
            head: ["", "Static", "Media"],
            rows: [
              ["Source", "Shipped with the code", "Uploaded by users at runtime"],
              ["Settings", "`STATIC_URL`, `STATIC_ROOT`", "`MEDIA_URL`, `MEDIA_ROOT`"],
              ["Deploy step", "`collectstatic`", "None, written on upload"],
              ["Served by", "Nginx, CDN or WhiteNoise", "Nginx, S3 / CDN"],
              ["Trust", "Trusted", "Untrusted: validate type and size"]
            ]
          },
          code: {
            src: `from django.core.cache import cache
from django.views.decorators.cache import cache_page

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": "redis://redis:6379/1",
    }
}

@cache_page(60 * 5)                        # whole response for 5 minutes
def bestsellers(request):
    ...

def get_stats(book_id):
    key = f"book:{book_id}:stats:v1"
    return cache.get_or_set(key, lambda: compute_stats(book_id), timeout=600)

def update_book(book):
    book.save()
    transaction.on_commit(lambda: cache.delete(f"book:{book.pk}:stats:v1"))

STORAGES = {
    "default": {"BACKEND": "storages.backends.s3.S3Storage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.ManifestStaticFilesStorage"},
}`
          },
          tips: [
            "`LocMemCache` is per process. With 4 Gunicorn workers you have 4 separate caches, so invalidation does not work across them.",
            "`@cache_page` varies by URL and `Vary` headers. Be careful with pages that show per-user data.",
            "`@cached_property` caches on one instance for its lifetime, not across requests."
          ],
          qa: [
            ["What caching levels does Django offer?", "**Per-site** middleware caches every anonymous GET page; **per-view** `@cache_page` caches one view; **template fragment** `{% cache %}` caches part of a page; the **low-level API** (`cache.get/set`) caches any value you choose. In APIs the low-level API is used most, because it gives control over keys and invalidation."],
            ["Static files vs media files?", "**Static** files are part of your code (CSS, JS, images) and are gathered into `STATIC_ROOT` by `collectstatic` at deploy time. **Media** files are uploaded by users at runtime into `MEDIA_ROOT` or object storage. Both should be served by Nginx, a CDN or S3, not by Django views."],
            ["What does `collectstatic` do?", "It copies static files from every app's `static/` folder and from `STATICFILES_DIRS` into **`STATIC_ROOT`**, through the configured storage. With `ManifestStaticFilesStorage` it also writes **content-hashed** file names and a manifest, so `{% static %}` URLs change when files change and can be cached forever."]
          ]
        },
        {
          id: "async-celery", t: "Async views, ASGI & Celery", level: "adv",
          tldr: "Django supports `async def` views under ASGI and an async ORM interface, but heavy or slow work belongs in background workers such as Celery.",
          points: [
            "**WSGI** is the synchronous Python server interface; **ASGI** adds async, WebSockets and long-lived connections. Run ASGI with Uvicorn, Daphne or Hypercorn.",
            "`async def` views work under both. Under WSGI each async view gets its own event loop, so you lose the benefit. Gains come from **concurrent I/O** (many outbound HTTP calls) under ASGI.",
            "The ORM has async methods: `aget()`, `acreate()`, `acount()`, `aexists()`, `async for obj in qs`. Calling the sync ORM from async code raises `SynchronousOnlyOperation`.",
            "Wrap sync code with `sync_to_async()` (runs in a thread) and async code with `async_to_sync()`. Transactions do not work in async mode yet; wrap them in a sync function.",
            "**Celery**: a separate worker process consumes tasks from a broker (Redis or RabbitMQ). Define with `@shared_task`, call with `.delay()` or `.apply_async(countdown=..., eta=...)`. `celery beat` schedules periodic tasks.",
            "Pass **ids**, not model instances, to tasks. Make tasks **idempotent**, set retries with backoff, and enqueue with `transaction.on_commit` (Celery 5.4+ also has `delay_on_commit()`).",
            "Django 6.0 ships a built-in **Tasks** framework (`@task`, `.enqueue()`), but it defines the API only; you still need a backend and a worker to run tasks."
          ],
          table: {
            title: "Where should this work run?",
            head: ["Work", "Best place", "Why"],
            rows: [
              ["Several slow external API calls in one request", "Async view under ASGI", "Concurrent I/O, user waits for result"],
              ["Sending email, PDFs, image resizing", "Celery task", "User should not wait; needs retries"],
              ["Nightly reports", "Celery beat / cron", "Scheduled, not request driven"],
              ["WebSockets, live updates", "Django Channels on ASGI", "Long-lived connections"],
              ["CPU-heavy work", "Worker process", "Async does not help CPU-bound code (GIL)"]
            ]
          },
          code: [
            {
              title: "Async view",
              src: `import asyncio
import httpx
from django.http import JsonResponse

async def dashboard(request):
    async with httpx.AsyncClient(timeout=5) as client:
        weather, rates = await asyncio.gather(          # concurrent I/O
            client.get("https://api.example.com/weather"),
            client.get("https://api.example.com/rates"),
        )
    orders = [o async for o in Order.objects.filter(user_id=request.user.pk)[:5]]
    count = await Order.objects.filter(user_id=request.user.pk).acount()
    return JsonResponse({"weather": weather.json(), "rates": rates.json(),
                         "recent": [o.pk for o in orders], "total": count})`
            },
            {
              title: "Celery wiring",
              src: `# mysite/celery.py
import os
from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "mysite.settings")
app = Celery("mysite")
app.config_from_object("django.conf:settings", namespace="CELERY")  # CELERY_* settings
app.autodiscover_tasks()                                            # finds app/tasks.py

# shop/tasks.py
from celery import shared_task

@shared_task(bind=True, autoretry_for=(ConnectionError,), retry_backoff=True, max_retries=5)
def send_receipt(self, order_id):
    order = Order.objects.select_related("user").get(pk=order_id)   # fresh data
    if order.receipt_sent:                     # idempotent: safe to retry
        return
    mail_receipt(order)
    Order.objects.filter(pk=order_id).update(receipt_sent=True)

# in a view / service
transaction.on_commit(lambda: send_receipt.delay(order.id))

# run:  celery -A mysite worker -l info     and     celery -A mysite beat`
            }
          ],
          tips: [
            "Making a view `async def` while it still calls the sync ORM and `requests` gives no speed-up, only thread hops.",
            "Celery acknowledges tasks before running by default; with `acks_late=True` a crash re-delivers the task, which is why idempotency matters.",
            "A Celery task that receives a model instance gets a stale pickled snapshot. Re-fetch by id."
          ],
          qa: [
            ["WSGI vs ASGI?", "**WSGI** is a synchronous interface: one request occupies one worker thread or process until it finishes. **ASGI** is its async successor: it supports `async` views, WebSockets, long polling and HTTP/2-style long-lived connections, with servers like Uvicorn or Daphne. Django provides both `wsgi.py` and `asgi.py`."],
            ["Does making views async make Django faster?", "Only for **I/O-bound** work done concurrently, such as several outbound HTTP calls with `asyncio.gather`, and only under **ASGI**. CPU-bound code gains nothing, and sync calls wrapped in `sync_to_async` run in a thread pool. Most CRUD apps run fine on WSGI with enough workers."],
            ["Why pass an id instead of a model object to a Celery task?", "The arguments are **serialised** into the broker. An object would be a stale snapshot by the time the worker runs, might not serialise at all, and is bigger. Passing the **id** lets the task load fresh data and handle the case where the row was deleted."],
            ["A Celery task sometimes cannot find the order it was given. Why?", "The task was queued **inside the transaction** that created the order and the worker ran before the commit, so the row was not visible yet. Fix it by enqueuing with **`transaction.on_commit`** (or `delay_on_commit`)."],
            ["How do you make Celery tasks reliable?", "Make them **idempotent** (check state or use an idempotency key), use **retries with exponential backoff** for transient errors, set time limits, consider `acks_late` with idempotency, monitor with Flower or metrics, and route slow tasks to separate queues so they do not block fast ones."]
          ]
        }
      ]
    },
    {
      g: "Django REST Framework",
      items: [
        {
          id: "drf-serializers", t: "DRF serializers vs ModelSerializer", level: "basic",
          tldr: "Serializers convert model instances to JSON-ready data and validate incoming data back into objects.",
          points: [
            "`Serializer` declares every field by hand and you implement `create()` / `update()`. `ModelSerializer` builds fields and validators from the model and implements create/update for you.",
            "Output: `Serializer(instance).data`. Input: `Serializer(data=request.data)`, then `is_valid(raise_exception=True)`, then `save()`.",
            "Validation order: field validation, `validate_<field>()`, then `validate(attrs)` for cross-field rules. Errors are in `.errors`, clean data in `.validated_data`.",
            "Useful options: `read_only_fields`, `extra_kwargs`, `source='author.email'`, `SerializerMethodField`, `write_only=True` for passwords.",
            "Nested serializers are read-only by default. Writable nesting needs your own `create()` / `update()`.",
            "`many=True` wraps the serializer in a `ListSerializer`. `HyperlinkedModelSerializer` uses URLs instead of primary keys for relations."
          ],
          table: {
            head: ["", "Serializer", "ModelSerializer"],
            rows: [
              ["Fields", "Declared by hand", "Generated from `Meta.model` + `Meta.fields`"],
              ["create / update", "You write them", "Provided"],
              ["Unique validators", "Manual", "Generated from model constraints"],
              ["Use for", "Non-model input, custom payloads", "CRUD on a model"]
            ]
          },
          code: {
            src: `from rest_framework import serializers
from .models import Book

class BookSerializer(serializers.ModelSerializer):
    author_email = serializers.EmailField(source="author.email", read_only=True)
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = Book
        fields = ["id", "title", "price", "stock", "author_email", "in_stock"]
        read_only_fields = ["id"]

    def get_in_stock(self, obj):
        return obj.stock > 0

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Price cannot be negative.")
        return value

    def validate(self, attrs):
        if attrs.get("stock", 0) > 10_000:
            raise serializers.ValidationError({"stock": "Too many copies."})
        return attrs

class ContactSerializer(serializers.Serializer):     # not tied to a model
    email = serializers.EmailField()
    message = serializers.CharField(max_length=2000)

# usage
s = BookSerializer(data=request.data)
s.is_valid(raise_exception=True)        # 400 with field errors if invalid
book = s.save(author=request.user)      # extra kwargs go into validated_data`
          },
          tips: [
            "`fields = '__all__'` exposes every new column automatically, including sensitive ones. List fields explicitly.",
            "A `SerializerMethodField` that queries the DB runs once per object, which is an N+1. Annotate in the queryset instead."
          ],
          qa: [
            ["Serializer vs ModelSerializer?", "A **`Serializer`** is like a Form: you declare every field and write `create()` / `update()`. A **`ModelSerializer`** is like a ModelForm: it **generates fields and validators** from the model and implements create/update. Use the plain one for non-model payloads such as login or contact data."],
            ["How do you validate data in a DRF serializer?", "Field-level types and options run first. Then a **`validate_<field>(value)`** method per field. Then **`validate(attrs)`** for rules across fields. You can also attach reusable validators like `UniqueTogetherValidator`. `is_valid(raise_exception=True)` turns errors into a 400 response."],
            ["How do you pass the current user into a serializer?", "Pass it at save time, `serializer.save(owner=self.request.user)` (in a viewset, inside `perform_create()`), or read `self.context['request'].user` inside the serializer. Generic views put `request` into the serializer **context** automatically. Never let the client send the owner id."]
          ]
        },
        {
          id: "drf-views", t: "APIView, generics, ViewSets & routers", level: "mid",
          tldr: "DRF stacks abstractions: `APIView` → `GenericAPIView` + mixins → concrete generic views → `ViewSet`s wired to URLs by routers.",
          points: [
            "**`APIView`**: like a Django CBV, but uses DRF `Request` / `Response`, content negotiation, and runs authentication, permissions and throttling before your handler.",
            "**`GenericAPIView`** adds `queryset`, `serializer_class`, `get_object()`, pagination and filtering. **Mixins** add `list`, `create`, `retrieve`, `update`, `destroy`.",
            "Concrete generics: `ListCreateAPIView`, `RetrieveUpdateDestroyAPIView` and so on.",
            "**ViewSets** group the actions for one resource. `ModelViewSet` = full CRUD; `ReadOnlyModelViewSet` = list + retrieve. Extra endpoints use `@action(detail=True, methods=['post'])`.",
            "**Routers** generate URLs for viewsets. `DefaultRouter` also adds an API root view; `SimpleRouter` does not.",
            "Override `get_queryset()` (per-user data) and `get_serializer_class()` (different serializers per action). Use `perform_create()` to inject server-side fields."
          ],
          table: {
            head: ["Class", "You write", "Best for"],
            rows: [
              ["`APIView`", "`get()`, `post()` by hand", "Non-CRUD endpoints (login, webhooks)"],
              ["Generic views", "queryset + serializer", "One or two endpoints per resource"],
              ["`ModelViewSet` + router", "queryset + serializer", "Full REST resource, consistent URLs"],
              ["`ViewSet` / `GenericViewSet`", "Only the actions you need", "Custom subsets of actions"]
            ]
          },
          code: {
            src: `from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.routers import DefaultRouter
from rest_framework.views import APIView

class HealthView(APIView):                         # plain APIView
    permission_classes = [permissions.AllowAny]
    def get(self, request):
        return Response({"status": "ok"})

class BookViewSet(viewsets.ModelViewSet):
    serializer_class = BookSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):                        # only my books, no N+1
        return (Book.objects.filter(author=self.request.user)
                .select_related("author").prefetch_related("tags"))

    def get_serializer_class(self):
        return BookListSerializer if self.action == "list" else BookSerializer

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    @action(detail=True, methods=["post"])         # POST /books/{pk}/restock/
    def restock(self, request, pk=None):
        book = self.get_object()                   # runs object permissions
        book.stock += int(request.data.get("qty", 1))
        book.save(update_fields=["stock"])
        return Response({"stock": book.stock})

router = DefaultRouter()
router.register("books", BookViewSet, basename="book")
urlpatterns = [path("health/", HealthView.as_view())] + router.urls
# GET/POST /books/   GET/PUT/PATCH/DELETE /books/{pk}/   POST /books/{pk}/restock/`
          },
          tips: [
            "If you only define `get_queryset()` (no `queryset` attribute), pass `basename` to `router.register`.",
            "`self.action` is `None` for OPTIONS and unknown methods; guard code that branches on it."
          ],
          qa: [
            ["APIView vs ViewSet?", "An **`APIView`** maps HTTP methods to handlers (`get`, `post`) for one URL, and you wire the URL yourself. A **`ViewSet`** maps **actions** (`list`, `retrieve`, `create`, `update`, `destroy`) for a whole resource, and a **router** generates both the list and detail URLs. ViewSets reduce code for standard CRUD; APIViews are clearer for one-off endpoints."],
            ["What do routers do, and SimpleRouter vs DefaultRouter?", "A **router** inspects a viewset's actions and `@action`s and produces URL patterns like `books/` and `books/{pk}/`. **`DefaultRouter`** also adds a browsable **API root** listing all endpoints and optional format suffixes; **`SimpleRouter`** does not."],
            ["How do you add a custom endpoint like `/orders/{id}/cancel/` to a ViewSet?", "Add a method decorated with **`@action(detail=True, methods=['post'])`**. The router builds the URL from the method name (or `url_path`). Inside, call `self.get_object()` so object permissions are checked."]
          ],
          hood: {
            impl: "`APIView.dispatch()` wraps the Django request, runs the `initial()` checks in a fixed order, calls the handler, and finally renders the `Response` with the negotiated renderer.",
            diagram: `HttpRequest
    │ as_view() → dispatch()
    ▼
┌──────────────────────────────┐
│ initialize_request()         │ DRF Request (parsers, lazy auth)
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│ initial()                    │
│  1. perform_authentication   │ request.user / request.auth
│  2. check_permissions        │ has_permission() → 401/403
│  3. check_throttles          │ → 429
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│ handler: list / create / ... │ get_object() → object perms
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│ finalize_response()          │ renderer: JSON / browsable
└──────────────────────────────┘`,
            points: [
              "Exceptions such as `ValidationError`, `NotFound` and `PermissionDenied` are converted to JSON error responses by `handle_exception()` and the configured exception handler.",
              "`has_object_permission()` runs only when the view calls `get_object()`, not for list views."
            ]
          }
        },
        {
          id: "drf-auth-perms", t: "DRF auth, permissions, throttling, pagination & filtering", level: "adv",
          tldr: "Authentication identifies the caller, permissions decide access, throttles limit rate, and pagination and filter backends shape list responses.",
          points: [
            "**Authentication** classes: `SessionAuthentication` (enforces CSRF), `BasicAuthentication`, `TokenAuthentication` (`rest_framework.authtoken`), JWT via `djangorestframework-simplejwt`.",
            "**Permissions**: `AllowAny`, `IsAuthenticated`, `IsAdminUser`, `IsAuthenticatedOrReadOnly`, `DjangoModelPermissions`. Custom ones subclass `BasePermission` with `has_permission()` and `has_object_permission()`.",
            "Failed auth → **401** if the first authenticator provides a `WWW-Authenticate` header (Token, Basic), otherwise **403** (Session). Authenticated but not allowed → 403.",
            "**Throttling**: `AnonRateThrottle`, `UserRateThrottle`, `ScopedRateThrottle` with rates like `'100/hour'`. State lives in the cache, so use a shared cache (Redis). Returns **429**.",
            "**Pagination**: `PageNumberPagination` (`?page=2`), `LimitOffsetPagination` (`?limit=&offset=`), `CursorPagination` (opaque cursor, stable under inserts, needs a fixed ordering).",
            "**Filtering**: override `get_queryset()`, or use backends: `DjangoFilterBackend` (django-filter, `filterset_fields`), `SearchFilter` (`?search=`), `OrderingFilter` (`?ordering=-price`)."
          ],
          table: {
            title: "Pagination styles",
            head: ["Style", "Query", "Pros", "Cons"],
            rows: [
              ["PageNumber", "`?page=3`", "Simple, page links", "Slow deep pages (OFFSET), shifts on insert"],
              ["LimitOffset", "`?limit=20&offset=40`", "Flexible for clients", "Same OFFSET cost and shifting"],
              ["Cursor", "`?cursor=cD0yMDI...`", "Fast, consistent for feeds", "No jumping to page N, needs unique ordering"]
            ]
          },
          code: {
            src: `# settings.py
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {"anon": "50/hour", "user": "1000/hour", "login": "5/min"},
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
}

# permissions.py
from rest_framework.permissions import SAFE_METHODS, BasePermission

class IsOwnerOrReadOnly(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:          # GET, HEAD, OPTIONS
            return True
        return obj.owner_id == request.user.id

# views.py
class BookViewSet(viewsets.ModelViewSet):
    queryset = Book.objects.select_related("owner")
    serializer_class = BookSerializer
    permission_classes = [IsAuthenticated, IsOwnerOrReadOnly]
    filterset_fields = ["author", "stock"]          # ?author=3
    search_fields = ["title", "author__email"]      # ?search=django
    ordering_fields = ["price", "created_at"]       # ?ordering=-price

class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "login"
    throttle_classes = [ScopedRateThrottle]`
          },
          tips: [
            "`has_object_permission` is not checked for list endpoints. Filter the queryset by user as well; permissions alone do not hide rows from lists.",
            "Throttling is for fair use, not a security boundary. Rate limit brute-force targets at the proxy too.",
            "`OrderingFilter` without `ordering_fields` allows ordering by any serializer field. Whitelist them."
          ],
          qa: [
            ["Authentication vs permissions in DRF?", "**Authentication** works out **who** is calling and sets `request.user` and `request.auth`. It does not reject anyone on its own. **Permissions** then decide whether that user **may** perform the action, returning 401 or 403 when not. Throttles run after both."],
            ["`has_permission` vs `has_object_permission`?", "**`has_permission`** runs for every request before the handler (e.g. 'must be logged in'). **`has_object_permission`** runs only when the view calls **`get_object()`**, i.e. on detail routes, and checks the specific instance (e.g. 'must be the owner'). List views never call it, so restrict lists with `get_queryset()`."],
            ["Session vs Token vs JWT authentication in DRF?", "**Session** uses Django's login cookie: good for a same-site SPA, needs CSRF. **TokenAuthentication** stores one random token per user in the DB: simple but needs a DB lookup, has no expiry, and revoking means deleting it. **JWT** (simplejwt) is a signed, stateless token with expiry and refresh tokens; there is no DB lookup, but revoking before expiry needs a blacklist."],
            ["Why choose cursor pagination?", "**Cursor pagination** uses a 'where created_at < last seen' condition instead of OFFSET, so it stays **fast on deep pages** and does not skip or repeat items when new rows are inserted. The trade-off: no jumping to page N and you need a stable, unique ordering. It is ideal for feeds and infinite scroll."],
            ["How does DRF throttling work and what are its limits?", "Each throttle builds a **cache key** (user id, or IP for anonymous users) and keeps a list of request timestamps; if the count inside the window exceeds the rate it returns **429** with `Retry-After`. It relies on a **shared cache**, and the IP comes from `REMOTE_ADDR` / `X-Forwarded-For` (configure `NUM_PROXIES`). It is not strictly atomic, so treat it as fair-use limiting, not hard security."]
          ]
        }
      ]
    },
    {
      g: "Testing & deployment",
      items: [
        {
          id: "testing-deploy", t: "Testing & production deployment", level: "adv",
          tldr: "Django's test runner gives isolated test databases and a test client; production means Gunicorn/Uvicorn behind a proxy with collected static files and safe settings.",
          points: [
            "`TestCase` wraps each test in a transaction and rolls back (fast). `TransactionTestCase` truncates tables (needed to test real commits / `on_commit`). `SimpleTestCase` blocks DB access.",
            "Use `setUpTestData()` for class-level fixtures, `self.client` for full request tests, `RequestFactory` for calling a view directly, and `@override_settings`.",
            "Useful asserts: `assertNumQueries`, `assertContains`, `assertRedirects`, `assertTemplateUsed`. DRF adds `APIClient`, `APITestCase` and `force_authenticate()`.",
            "Many teams use **pytest-django** (fixtures, `@pytest.mark.django_db`) and **factory_boy** for test data instead of JSON fixtures.",
            "Deploy: **Gunicorn** for WSGI (`gunicorn mysite.wsgi`) or Uvicorn / Daphne for ASGI, behind **Nginx** or a load balancer that terminates TLS.",
            "Release steps: install deps → `collectstatic --noinput` → `migrate` (one job, before new code takes traffic) → restart workers. Run `check --deploy` in CI.",
            "DB connections: `CONN_MAX_AGE` for persistent connections, `CONN_HEALTH_CHECKS`, PgBouncer, or the native PostgreSQL pool (`OPTIONS: {'pool': True}`, Django 5.1+ with psycopg 3)."
          ],
          table: {
            title: "Which test class?",
            head: ["Class", "DB access", "Isolation", "Use for"],
            rows: [
              ["`SimpleTestCase`", "No", "n/a", "Pure logic, forms without DB"],
              ["`TestCase`", "Yes", "Transaction rollback per test", "Most tests (fast)"],
              ["`TransactionTestCase`", "Yes", "Truncate tables after each test", "Real commit behaviour, `select_for_update`"],
              ["`LiveServerTestCase`", "Yes", "Runs a real server thread", "Selenium / Playwright tests"]
            ]
          },
          code: [
            {
              title: "Tests",
              src: `from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APITestCase

class BookApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):                       # once per class, rolled back at end
        cls.user = User.objects.create_user(email="a@x.io", username="a", password="pw")
        Book.objects.bulk_create(
            [Book(title=f"B{i}", slug=f"b{i}", price=10, author=cls.user) for i in range(5)])

    def test_list_is_paginated_and_cheap(self):
        self.client.force_authenticate(self.user)
        with self.assertNumQueries(3):            # count + page + tags prefetch
            res = self.client.get(reverse("book-list"))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 5)

    def test_anonymous_gets_401(self):
        res = self.client.get(reverse("book-list"))
        self.assertIn(res.status_code, (401, 403))   # depends on first auth class

class OrderTests(TestCase):
    def test_receipt_sent_after_commit(self):
        with self.captureOnCommitCallbacks(execute=True) as callbacks:
            place_order(self.user, self.book.pk, 1)
        self.assertEqual(len(callbacks), 1)`
            },
            {
              title: "Deploy commands",
              lang: "bash",
              src: `pip install -r requirements.txt
python manage.py check --deploy
python manage.py collectstatic --noinput
python manage.py migrate --noinput        # once per release, not per container

# WSGI: rule of thumb 2 * CPU cores + 1 workers
gunicorn mysite.wsgi:application --bind 0.0.0.0:8000 --workers 5 --timeout 30

# ASGI
uvicorn mysite.asgi:application --host 0.0.0.0 --port 8000 --workers 4

celery -A mysite worker -l info`
            }
          ],
          tips: [
            "Never use `runserver` in production. It is single-process, unhardened and not designed for load.",
            "Running `migrate` from every container start causes races when several replicas boot at once. Run it as one release job.",
            "Log to stdout in containers, add error tracking (Sentry), and expose a health-check endpoint for the load balancer."
          ],
          qa: [
            ["`TestCase` vs `TransactionTestCase`?", "**`TestCase`** wraps each test in a transaction (and the class in an outer one) and **rolls back**, so it is fast, but nothing truly commits: `on_commit` callbacks do not fire unless you use `captureOnCommitCallbacks`. **`TransactionTestCase`** lets code commit and then **truncates** tables, which is slower but needed to test real transaction or locking behaviour."],
            ["How do you deploy a Django app to production?", "Build an image or release with pinned dependencies and production settings from env vars. Run **`collectstatic`** and **`migrate`** as release steps. Serve with **Gunicorn** (or Uvicorn for ASGI) behind **Nginx** or a load balancer that terminates TLS and serves static files (or a CDN / WhiteNoise). Run Celery workers separately, use managed PostgreSQL and Redis, and add logging, monitoring and `check --deploy` in CI."],
            ["How many Gunicorn workers should you run?", "A common starting point is **`2 × CPU cores + 1`** sync workers, then tune by measuring. Workers are processes, so each holds its own DB connections and memory. For I/O-heavy apps, threaded workers (`--threads`) or an ASGI server help. Also set `--timeout` and `--max-requests` to recycle leaky workers."]
          ]
        }
      ]
    }
  ]
});
