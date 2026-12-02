/* Dev Recall — NestJS interview cheat sheet.
   Sources consulted: docs.nestjs.com (overview, fundamentals, techniques, security, microservices,
   GraphQL, WebSockets, recipes, FAQ request lifecycle, v12 migration guide), the TypeORM, Prisma and
   Mongoose docs, and common NestJS interview question lists. Written in our own words.
   Nest is not installed here, so framework code is illustrative. Every snippet with `out` is a
   plain strict-TS model of a Nest concept and is executed by tools/check.mjs. */
DR.register({
  id: "nestjs",
  module: "backend",
  title: "NestJS",
  sub: "Modules, DI, the request pipeline, data, microservices and testing",
  lang: "ts",
  intro: "NestJS interviews check that you understand **how the framework is wired**, not just its decorators. Expect questions on modules and encapsulation, the DI container and provider types, injection scopes, the exact **request lifecycle** (middleware, guards, interceptors, pipes, filters), validation with DTOs, auth with guards, and testing. Senior rounds add dynamic modules, circular dependencies, microservices, CQRS and Express vs Fastify. The runnable snippets are small plain-TypeScript models of what Nest does inside, so you can explain the mechanism, not just the API.",
  quick: [
    "Nest = opinionated Node framework on top of **Express (default) or Fastify**. Building blocks: **modules** group code, **controllers** handle routes, **providers** (services, repos, factories) hold logic and are injected.",
    "The **IoC container** reads constructor parameter types (via `emitDecoratorMetadata`), builds the dependency graph at startup and creates **singletons** by default. Interfaces cannot be tokens; use a class, string, symbol or `InjectionToken`.",
    "A provider is visible only inside its module unless the module **exports** it and the consumer **imports** the module. `@Global()` removes the import step; use it sparingly.",
    "Custom providers: `useClass` (swap implementation), `useValue` (constants, mocks), `useFactory` (+ `inject`, can be async), `useExisting` (alias to the same instance).",
    "Scopes: **DEFAULT** (singleton), **REQUEST** (new per request, and it **bubbles up** to every consumer), **TRANSIENT** (new per consumer). Request scope costs performance; prefer singletons.",
    "Dynamic modules return `{ module, providers, exports }` from a static method. Conventions: `forRoot` (configure once), `register` (per use), `forFeature` (per feature module), `*Async` variants take `useFactory` + `inject`.",
    "Request lifecycle: **middleware → guards → interceptors (before) → pipes → handler → interceptors (after) → exception filters** (only on errors). Guards, interceptors and pipes run global → controller → route.",
    "**Pipes** transform or validate arguments. `ValidationPipe` + class-validator DTOs; use `whitelist`, `forbidNonWhitelisted` and `transform`. DTOs must be **classes**, because interfaces disappear at runtime.",
    "**Guards** return true/false to allow a request (auth, roles). They get an `ExecutionContext`, so they know the handler and class and can read metadata with `Reflector`. Middleware cannot.",
    "**Interceptors** wrap the handler with RxJS: log timing, map the response, cache, add timeouts, or map errors. They are the only piece that runs both before and after the handler.",
    "**Exception filters** turn thrown errors into responses. `HttpException` subclasses (`NotFoundException`, ...) become JSON automatically; unknown errors become 500. The closest filter wins (route → controller → global).",
    "Bind globally with `app.useGlobalX()` (no DI) or with `APP_GUARD` / `APP_PIPE` / `APP_INTERCEPTOR` / `APP_FILTER` providers (DI works).",
    "Circular dependency: fix the design first (extract a shared service or use events). Otherwise `forwardRef(() => X)` on both sides, or `ModuleRef` lazy lookup.",
    "Testing: `Test.createTestingModule({...}).overrideProvider(X).useValue(mock).compile()` for unit tests; `createNestApplication()` + **supertest** on `app.getHttpServer()` for e2e.",
    "Microservices: same controllers with `@MessagePattern` (request/response, `client.send`) or `@EventPattern` (fire-and-forget, `client.emit`) over TCP, Redis, NATS, MQTT, RabbitMQ, Kafka or gRPC.",
    "Versions: Nest 11 made **Express 5** the default HTTP engine. Nest 12 ships ESM packages and adds Standard Schema (Zod, Valibot) validation next to the class-validator `ValidationPipe`."
  ],
  groups: [
    {
      g: "Core building blocks",
      items: [
        {
          id: "what-is-nest", t: "What NestJS is & its architecture", level: "basic",
          tldr: "A TypeScript-first Node.js framework that adds Angular-style modules and dependency injection on top of Express or Fastify.",
          points: [
            "Nest gives Node backends a fixed **architecture**: modules, controllers and providers, wired by a DI container. Express alone gives you routing and middleware but no structure.",
            "It is **platform-agnostic**: the HTTP layer is an adapter (`@nestjs/platform-express` by default, or `@nestjs/platform-fastify`). The same building blocks also run microservices, WebSockets and GraphQL.",
            "Entry point: `NestFactory.create(AppModule)` scans the module graph, creates all singleton providers, registers routes and returns an app you `listen()` on.",
            "Heavy use of **decorators** (`@Module`, `@Controller`, `@Get`, `@Injectable`) that attach metadata. Nest reads that metadata at startup. It uses TypeScript's legacy `experimentalDecorators` plus `emitDecoratorMetadata`.",
            "The CLI (`nest new`, `nest g resource users`) scaffolds modules, controllers, services, DTOs and spec files, so projects look alike.",
            "Recent versions: Nest 11 (2025) uses Express 5 by default. Nest 12 ships ESM packages (CommonJS apps still work through `require(esm)`), lets new projects pick CJS or ESM, and adds Standard Schema validation."
          ],
          table: {
            title: "Plain Express vs NestJS",
            head: ["Concern", "Express", "NestJS"],
            rows: [
              ["Structure", "Up to you", "Modules, controllers, providers"],
              ["Dependency injection", "Manual (imports / factories)", "Built-in IoC container"],
              ["Validation", "Add a library by hand", "Pipes + DTOs (`ValidationPipe`)"],
              ["Auth / cross-cutting", "Middleware only", "Guards, interceptors, filters, middleware"],
              ["Testing", "Wire mocks yourself", "`Test.createTestingModule` with overrides"],
              ["Transports", "HTTP", "HTTP, WebSockets, GraphQL, microservice transports"]
            ]
          },
          code: {
            title: "main.ts: bootstrap",
            src: `import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();`
          },
          tips: [
            "Do not describe Nest as a replacement for Express. It **runs on** Express (or Fastify) and you can still reach the underlying instance with `app.getHttpAdapter()`.",
            "Most DI \"magic\" depends on `emitDecoratorMetadata` in tsconfig. Bundlers or test tools that strip type metadata (for example plain esbuild) break constructor injection."
          ],
          qa: [
            ["What is NestJS and why would you choose it over plain Express?", "**NestJS** is a TypeScript-first framework for server-side Node apps. It sits on top of Express or Fastify and adds a module system, a **dependency injection container**, and a clear request pipeline (guards, pipes, interceptors, filters).\nI pick it for medium and large teams: every project has the same layout, DI makes testing easy, and things like validation, auth, config, OpenAPI, queues and microservices have official packages. For a tiny service, plain Express or Fastify may be enough."],
            ["What are the three main building blocks of a Nest app?", "**Modules** (`@Module`) group related code and define what is shared. **Controllers** (`@Controller`) map incoming requests to handler methods. **Providers** (`@Injectable` services, repositories, factories, helpers) hold the business logic and are injected into controllers or other providers. The root `AppModule` imports feature modules and forms a module graph."],
            ["Is Nest tied to Express?", "No. The HTTP layer is an **adapter**. Express is the default; `FastifyAdapter` swaps it for Fastify with no change to controllers, unless you used Express-specific objects like `@Req()` or `@Res()` types. The same modules can also run as a microservice or WebSocket server."]
          ]
        },
        {
          id: "modules", t: "Modules & encapsulation", level: "basic",
          tldr: "A module is a box of providers and controllers. Nothing leaves the box unless it is exported, and nothing enters unless the module is imported.",
          points: [
            "`@Module({ imports, controllers, providers, exports })`. **imports**: modules whose exported providers you need. **providers**: classes this module creates. **exports**: the subset others may inject.",
            "Modules are **singletons**: if `UsersModule` is imported by five modules, they all share the same `UsersService` instance.",
            "A **shared module** is just a module that exports providers. A module can also **re-export** a module it imports (`exports: [CommonModule]`).",
            "`@Global()` makes exported providers available everywhere without importing. Use it for true infrastructure (config, logger, DB), registered once in the root module.",
            "Organise by **feature** (`users`, `orders`, `billing`), each with its own module, controller, service and DTOs. The root module only composes them."
          ],
          code: {
            title: "Feature module that exports its service",
            src: `@Module({
  imports: [TypeOrmModule.forFeature([User])],   // repositories for this feature
  controllers: [UsersController],
  providers: [UsersService, PasswordHasher],
  exports: [UsersService],                        // PasswordHasher stays private
})
export class UsersModule {}

@Module({
  imports: [UsersModule],                         // can now inject UsersService
  providers: [AuthService],
})
export class AuthModule {}`
          },
          tips: [
            "Classic error: \"Nest can't resolve dependencies of AuthService (?)\". It means the provider is not in this module's `providers`, or its module does not **export** it, or you forgot to **import** that module.",
            "Do not add the same service class to `providers` in two modules to \"fix\" that error. You get two separate instances. Export it from one module and import that module instead."
          ],
          qa: [
            ["What does `exports` do in a module?", "It lists which of the module's providers (or imported modules) other modules can inject. Providers are **private by default**. A consumer must import the module and the provider must be exported; both are needed."],
            ["What is a global module and when should you use one?", "A module marked `@Global()` makes its **exported** providers injectable everywhere without an import. It should be registered once, usually in the root module. I use it only for cross-cutting infrastructure like config or a DB client. Making everything global hides dependencies and makes modules harder to reuse and test."],
            ["Are providers shared between modules that import the same module?", "Yes. Modules are **singletons**, so a provider exported by `UsersModule` is created once and the same instance is injected everywhere it is imported (for the default scope). If you list the class in `providers` of two modules, you get two instances instead."]
          ]
        },
        {
          id: "controllers", t: "Controllers & routing", level: "basic",
          tldr: "Controllers map HTTP verbs and paths to methods, and use parameter decorators to pull data out of the request.",
          points: [
            "`@Controller('cats')` sets a path prefix. Method decorators `@Get()`, `@Post()`, `@Put()`, `@Patch()`, `@Delete()`, `@All()` add routes such as `@Get(':id')`.",
            "Parameter decorators: `@Param('id')`, `@Query()`, `@Body()`, `@Headers()`, `@Ip()`, `@Req()`, `@Res()`. Pipes can be attached to them: `@Param('id', ParseIntPipe)`.",
            "Return a value (object, array, promise or Observable) and Nest serialises it as JSON. Default status is **200**, or **201** for POST. Change it with `@HttpCode(204)`.",
            "Other decorators: `@Header()`, `@Redirect()`, `@Version('2')` (URI, header or media-type versioning), `@Sse()` for server-sent events.",
            "Injecting `@Res()` switches the route into **library-specific mode**: you must send the response yourself. Use `@Res({ passthrough: true })` to set cookies or headers and still return a value.",
            "Keep controllers thin: validate input, call a service, return the result. Business logic belongs in providers."
          ],
          code: [
            {
              title: "Typical REST controller",
              src: `@Controller('cats')
export class CatsController {
  constructor(private readonly cats: CatsService) {}

  @Get()
  findAll(@Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number) {
    return this.cats.findAll(limit);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.cats.findOne(id);          // throws NotFoundException if missing
  }

  @Post()
  create(@Body() dto: CreateCatDto) {       // 201 by default
    return this.cats.create(dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.cats.remove(id);
  }
}`
            },
            {
              title: "Model: TS 5 decorators build a route table, then dispatch",
              src: `export {};
// TS 5 standard (stage 3) decorators: no reflect-metadata, no experimentalDecorators.
type Route = { method: string; path: string; handler: string; roles: string[] };
type Ctor = new () => any;

const pendingRoutes: Route[] = [];
const pendingRoles = new Map<string, string[]>();
const controllers = new Map<Ctor, { prefix: string; routes: Route[] }>();

function Controller(prefix: string) {
  // Class decorators run AFTER all member decorators, so we can collect them here.
  return (target: Ctor, _ctx: ClassDecoratorContext) => {
    const routes = pendingRoutes.splice(0).map(r => ({ ...r, roles: pendingRoles.get(r.handler) ?? [] }));
    pendingRoles.clear();
    controllers.set(target, { prefix, routes });
  };
}
const route = (method: string) => (path = '') =>
  (_fn: Function, ctx: ClassMethodDecoratorContext) => {
    pendingRoutes.push({ method, path, handler: String(ctx.name), roles: [] });
  };
const Get = route('GET');
const Post = route('POST');
const Roles = (...roles: string[]) =>
  (_fn: Function, ctx: ClassMethodDecoratorContext) => { pendingRoles.set(String(ctx.name), roles); };

@Controller('cats')
class CatsController {
  @Get()
  findAll() { return ['Tom', 'Kitty']; }

  @Get(':id')
  findOne(id: string) { return \`cat \${id}\`; }

  @Roles('admin')
  @Post()
  create() { return 'created'; }
}

const fullPath = (prefix: string, path: string) => '/' + [prefix, path].filter(Boolean).join('/');

function dispatch(method: string, url: string, userRoles: string[]) {
  for (const [Cls, meta] of controllers) {
    for (const r of meta.routes) {
      const pattern = new RegExp('^' + fullPath(meta.prefix, r.path).replace(/:\\w+/g, '([^/]+)') + '$');
      const m = url.match(pattern);
      if (r.method !== method || !m) continue;
      if (r.roles.length && !r.roles.some(x => userRoles.includes(x))) return '403 Forbidden';
      return (new Cls() as any)[r.handler](...m.slice(1));
    }
  }
  return '404 Not Found';
}

for (const r of controllers.get(CatsController)!.routes)
  console.log(r.method.padEnd(5), fullPath('cats', r.path).padEnd(10), r.handler, r.roles);
console.log(dispatch('GET', '/cats', []));
console.log(dispatch('GET', '/cats/7', []));
console.log(dispatch('POST', '/cats', ['user']));
console.log(dispatch('POST', '/cats', ['admin']));
console.log(dispatch('GET', '/dogs', []));`,
              out: `GET   /cats      findAll []
GET   /cats/:id  findOne []
POST  /cats      create [ 'admin' ]
[ 'Tom', 'Kitty' ]
cat 7
403 Forbidden
created
404 Not Found`
            }
          ],
          tips: [
            "Route order matters: declare `@Get('stats')` **before** `@Get(':id')`, or `stats` is captured as an id.",
            "In Nest 11+ (Express 5), wildcards must be named, for example `'*splat'` or `'{*splat}'`, instead of a bare `'*'`."
          ],
          qa: [
            ["How do you read path params, query strings and the body?", "With parameter decorators: `@Param('id')`, `@Query('page')`, `@Body()`. Each can take pipes for **transformation and validation**, for example `@Param('id', ParseIntPipe) id: number`. Without a pipe, params and query values are always strings."],
            ["What happens when you inject `@Res()`?", "Nest switches that handler to **library-specific mode**: it stops sending the return value and you must call `res.json()` or `res.send()` yourself. Interceptors that map the response stop working too. If you only need to set a header or cookie, use `@Res({ passthrough: true })` and keep returning data."],
            ["What status codes does Nest send by default?", "**200** for every method except POST, which sends **201**. Change it with `@HttpCode()`. Thrown `HttpException`s set their own status, for example 404 for `NotFoundException`."]
          ]
        },
        {
          id: "providers-di", t: "Providers, DI & the IoC container", level: "basic",
          tldr: "You declare what a class needs in its constructor. The container builds the graph at startup and hands each class its dependencies.",
          points: [
            "A **provider** is anything the container can create and inject: usually an `@Injectable()` class, but also values and factories.",
            "**Inversion of Control**: classes do not `new` their dependencies. The framework creates and wires them. This gives loose coupling and easy mocking in tests.",
            "Constructor injection is the norm: `constructor(private readonly users: UsersService) {}`. Property injection with `@Inject()` exists but is rarely used.",
            "The **token** is the class itself. Nest learns parameter types from the `design:paramtypes` metadata that TypeScript emits. For non-class tokens use `@Inject('TOKEN')`.",
            "At bootstrap Nest resolves the graph depth-first and creates each singleton **once**. Missing providers fail fast at startup, not at request time.",
            "`@Optional()` lets a dependency be missing (it becomes `undefined`)."
          ],
          code: [
            {
              title: "Normal Nest service",
              src: `@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly hasher: PasswordHasher,
  ) {}

  async create(dto: CreateUserDto) {
    const passwordHash = await this.hasher.hash(dto.password);
    return this.repo.save({ email: dto.email, passwordHash });
  }
}`
            },
            {
              title: "Model: a tiny IoC container (singletons, depth-first resolution)",
              src: `export {};
type Ctor<T = unknown> = new (...args: any[]) => T;
type Token = string | symbol | Ctor;
const nameOf = (t: Token) => (typeof t === 'function' ? t.name : String(t));

class Container {
  private providers = new Map<Token, Ctor>();
  private instances = new Map<Token, unknown>();
  private resolving = new Set<Token>();

  register(cls: Ctor, token: Token = cls) {
    this.providers.set(token, cls);
    return this;
  }

  get<T>(token: Token): T {
    if (this.instances.has(token)) return this.instances.get(token) as T;
    const cls = this.providers.get(token);
    if (!cls) throw new Error(\`Nest can't resolve dependency \${nameOf(token)}\`);
    if (this.resolving.has(token)) throw new Error(\`Circular dependency: \${nameOf(token)}\`);
    this.resolving.add(token);
    const deps: Token[] = (cls as { inject?: Token[] }).inject ?? [];
    const args = deps.map(d => this.get(d));   // resolve the graph depth-first
    this.resolving.delete(token);
    const instance = new cls(...args);
    console.log(\`created \${cls.name}(\${deps.map(nameOf).join(', ')})\`);
    this.instances.set(token, instance);       // singleton: cache by token
    return instance as T;
  }
}

class Config { readonly dbUrl = 'postgres://db/app'; }
class Db {
  static inject = [Config];                    // stands in for design:paramtypes
  constructor(private cfg: Config) {}
  query(sql: string) { return \`\${sql} on \${this.cfg.dbUrl}\`; }
}
class UsersService {
  static inject = [Db];
  constructor(private db: Db) {}
  findAll() { return this.db.query('SELECT * FROM users'); }
}
class UsersController {
  static inject = [UsersService];
  constructor(private users: UsersService) {}
  list() { return this.users.findAll(); }
}

const app = new Container()
  .register(Config).register(Db).register(UsersService).register(UsersController);
const ctrl = app.get<UsersController>(UsersController);
console.log(ctrl.list());
console.log('same instance:', app.get(UsersService) === app.get(UsersService));
try { new Container().register(Db).get(Db); } catch (e) { console.log((e as Error).message); }`,
              out: `created Config()
created Db(Config)
created UsersService(Db)
created UsersController(UsersService)
SELECT * FROM users on postgres://db/app
same instance: true
Nest can't resolve dependency Config`
            }
          ],
          tips: [
            "Importing a type with `import type` (or an interface) removes it from emitted metadata, so injection fails with `?` in the error. Inject classes or use explicit tokens.",
            "`@Injectable()` is needed so TypeScript emits metadata for the constructor. A class with no dependencies works without it, but add it anyway for consistency."
          ],
          qa: [
            ["What is dependency injection, and how does Nest implement it?", "**Dependency injection** means a class receives its dependencies from outside instead of creating them. Nest has an **IoC container**: at startup it reads each provider's constructor parameter types (from `emitDecoratorMetadata`), builds a dependency graph per module, creates instances in dependency order and caches them. Then it passes them into constructors."],
            ["Why can't you inject an interface?", "TypeScript interfaces **do not exist at runtime**, so there is nothing in the metadata to use as a token. Use an abstract class as the token, or a string, symbol or `InjectionToken` with `@Inject(TOKEN)` and `{ provide: TOKEN, useClass: Impl }`."],
            ["What does the error \"Nest can't resolve dependencies of X (?, Y)\" mean?", "The parameter at the `?` position could not be resolved in X's module. Common causes: the provider is not in `providers`, its module does not export it, the module is not imported, a **circular import** made the type `undefined`, or the type was imported with `import type`."],
            ["When are providers instantiated?", "Default-scope providers are created **eagerly during bootstrap**, before the app listens. Request-scoped ones are created per request, transient ones per consumer. Lazy-loaded modules (`LazyModuleLoader`) are the exception and are created on demand."]
          ],
          hood: {
            impl: "`NestFactory.create` scans modules, records providers in an injector per module, then instantiates them by walking constructor metadata depth-first.",
            diagram: `@Module scan            Injector (per module)        Instances (cached)
┌──────────────┐        ┌──────────────────────┐     ┌────────────────┐
│ AppModule    │──────► │ token → provider def │───► │ Config         │
│  imports ... │        │ design:paramtypes    │     │ Db(Config)     │
└──────────────┘        │ → resolve deps first │     │ UsersService   │
                        └──────────────────────┘     └────────────────┘
lookup: own module → imported modules' exports → global modules → error`,
            points: [
              "Each provider is wrapped in an `InstanceWrapper` that knows its scope, dependencies and the instance (or per-context instances for request scope).",
              "If a dependency token is `undefined` at scan time (usually a circular file import), Nest reports it at that index and suggests `forwardRef`."
            ]
          }
        }
      ]
    },
    {
      g: "Dependency injection in depth",
      items: [
        {
          id: "custom-providers", t: "Custom providers: useClass, useValue, useFactory, useExisting", level: "mid",
          tldr: "The long form `{ provide, useX }` lets you control what gets injected for a token.",
          points: [
            "`providers: [CatsService]` is short for `{ provide: CatsService, useClass: CatsService }`.",
            "**useClass**: pick an implementation for a token, for example by environment (`ConfigService` → `DevConfigService`).",
            "**useValue**: inject a constant, a config object, or a mock in tests.",
            "**useFactory**: build the value in a function. `inject: [ConfigService]` lists the factory's arguments. The factory may be **async**, and Nest waits for it before bootstrap continues.",
            "**useExisting**: an alias. Two tokens resolve to the **same instance**.",
            "Non-class tokens are strings, symbols or `InjectionToken`s. Inject them with `@Inject(TOKEN)`. Keep tokens in a constants file to avoid typos."
          ],
          table: {
            head: ["Kind", "Use when", "Example"],
            rows: [
              ["useClass", "Swap the implementation", "`{ provide: Mailer, useClass: SesMailer }`"],
              ["useValue", "Constants, config, test doubles", "`{ provide: 'API_KEY', useValue: 'abc' }`"],
              ["useFactory", "Needs logic, other deps or async setup", "DB connection built from `ConfigService`"],
              ["useExisting", "Alias an existing provider", "`{ provide: 'AliasedLogger', useExisting: Logger }`"]
            ]
          },
          code: [
            {
              title: "All four forms in a module",
              src: `export const DB_CONNECTION = 'DB_CONNECTION';

@Module({
  providers: [
    { provide: Mailer, useClass: process.env.NODE_ENV === 'test' ? FakeMailer : SesMailer },
    { provide: 'FEATURE_FLAGS', useValue: { newCheckout: true } },
    {
      provide: DB_CONNECTION,
      useFactory: async (config: ConfigService) => createPool(config.getOrThrow('DATABASE_URL')),
      inject: [ConfigService],           // factory arguments, in order
    },
    { provide: 'Logger', useExisting: AppLogger },
  ],
  exports: [DB_CONNECTION],
})
export class InfraModule {}

@Injectable()
export class ReportsService {
  constructor(@Inject(DB_CONNECTION) private readonly db: Pool) {}
}`
            },
            {
              title: "Model: resolving the four provider kinds",
              src: `export {};
type Ctor<T = unknown> = new (...args: any[]) => T;
type Token = string | Ctor;
type Provider =
  | { provide: Token; useClass: Ctor }
  | { provide: Token; useValue: unknown }
  | { provide: Token; useFactory: (...deps: any[]) => unknown; inject?: Token[] }
  | { provide: Token; useExisting: Token };

function createInjector(providers: Provider[]) {
  const defs = new Map(providers.map(p => [p.provide, p] as const));
  const cache = new Map<Token, unknown>();
  const get = (token: Token): any => {
    if (cache.has(token)) return cache.get(token);
    const p = defs.get(token);
    if (!p) throw new Error(\`Unknown token \${String(token)}\`);
    let value: unknown;
    if ('useValue' in p) value = p.useValue;
    else if ('useClass' in p) value = new p.useClass();
    else if ('useFactory' in p) value = p.useFactory(...(p.inject ?? []).map(get));
    else value = get(p.useExisting);           // alias: same instance
    cache.set(token, value);
    return value;
  };
  return get;
}

class ConsoleLogger { log(m: string) { console.log(\`[console] \${m}\`); } }
class JsonLogger { log(m: string) { console.log(JSON.stringify({ msg: m })); } }
const env = 'production';

const get = createInjector([
  { provide: 'CONFIG', useValue: { region: 'eu-west-1', poolSize: 10 } },
  { provide: 'Logger', useClass: env === 'production' ? JsonLogger : ConsoleLogger },
  { provide: 'AliasLogger', useExisting: 'Logger' },
  {
    provide: 'DB_POOL',
    useFactory: (cfg: { region: string; poolSize: number }) =>
      \`pool(\${cfg.poolSize}) in \${cfg.region}\`,
    inject: ['CONFIG'],
  },
]);

get('Logger').log('app started');
console.log(get('DB_POOL'));
console.log('alias is same object:', get('AliasLogger') === get('Logger'));`,
              out: `{"msg":"app started"}
pool(10) in eu-west-1
alias is same object: true`
            }
          ],
          tips: [
            "`useClass` creates a **new** instance of that class for this token; `useExisting` reuses the instance of another token. Mixing them up gives you two loggers with different state.",
            "An async `useFactory` delays bootstrap until the promise resolves, so a slow DB connect slows startup. That is usually what you want (fail fast)."
          ],
          qa: [
            ["Difference between `useClass` and `useExisting`?", "`useClass` tells Nest to **instantiate** the given class for this token, so it is a separate instance. `useExisting` makes the token an **alias** of another token, so both resolve to the same instance."],
            ["How do you provide something that needs async setup, like a DB connection?", "With an **async factory provider**: `{ provide: DB, useFactory: async (cfg) => connect(cfg.get('URL')), inject: [ConfigService] }`. Nest awaits the promise during bootstrap, and no class that depends on `DB` is created until it resolves."],
            ["How would you inject an implementation behind an interface, like a payment gateway?", "Use an **abstract class or token** as the contract: `{ provide: PaymentGateway, useClass: StripeGateway }`, and consumers inject `PaymentGateway`. Tests or other regions swap in `useClass: FakeGateway` or a `useValue` mock. That is the dependency inversion principle with Nest DI."]
          ]
        },
        {
          id: "injection-scopes", t: "Injection scopes: default, request, transient", level: "mid",
          tldr: "Singleton by default. REQUEST creates one instance per request and bubbles up the chain; TRANSIENT gives each consumer its own instance.",
          points: [
            "Set with `@Injectable({ scope: Scope.REQUEST })` or `scope` in a custom provider. Controllers can be scoped too.",
            "**DEFAULT**: one instance for the whole app, created at startup. Safe in Node because a single thread serves all requests. Do not keep per-request state in fields.",
            "**REQUEST**: new instance per incoming request, garbage-collected afterwards. Inject the raw request with `@Inject(REQUEST)` (or `CONTEXT` in GraphQL).",
            "**Scope bubbles up**: anything that depends on a request-scoped provider becomes request-scoped too, up to the controller. One request-scoped logger can make a large part of the graph per-request.",
            "**TRANSIENT**: each consumer gets its own dedicated instance, but the consumer keeps its own scope. Typical use: a logger that stores the consumer's class name as context.",
            "**Durable providers** (`durable: true` plus a `ContextIdStrategy`) keep one sub-tree per tenant instead of per request, which is the usual multi-tenant fix."
          ],
          table: {
            head: ["Scope", "Instances", "Typical use", "Cost"],
            rows: [
              ["DEFAULT", "1 per app", "Almost everything", "Cheapest; created once"],
              ["REQUEST", "1 per request (bubbles up)", "Tenant context, per-request cache, request id", "Objects created per request; slower"],
              ["TRANSIENT", "1 per consumer", "Context-aware logger", "More instances, no bubbling"]
            ]
          },
          code: [
            {
              title: "Request-scoped tenant context",
              src: `@Injectable({ scope: Scope.REQUEST })
export class TenantContext {
  constructor(@Inject(REQUEST) private readonly req: Request) {}
  get tenantId() {
    return this.req.headers['x-tenant-id'] as string;
  }
}

@Injectable()                       // becomes request-scoped because of TenantContext
export class InvoicesService {
  constructor(private readonly tenant: TenantContext, private readonly repo: InvoiceRepo) {}
  list() { return this.repo.findByTenant(this.tenant.tenantId); }
}`
            },
            {
              title: "Model: scope bubbling and instance reuse",
              src: `export {};
type Scope = 'DEFAULT' | 'REQUEST' | 'TRANSIENT';
type Def = { name: string; scope: Scope; deps: string[] };
let counter = 0;

const defs: Record<string, Def> = {
  Repo:       { name: 'Repo', scope: 'DEFAULT', deps: [] },
  Logger:     { name: 'Logger', scope: 'TRANSIENT', deps: [] },
  TenantCtx:  { name: 'TenantCtx', scope: 'REQUEST', deps: [] },
  CatsService:{ name: 'CatsService', scope: 'DEFAULT', deps: ['Repo', 'TenantCtx', 'Logger'] },
};

// REQUEST scope bubbles up: a provider that depends on one becomes request-scoped.
function effectiveScope(key: string): Scope {
  const d = defs[key];
  if (d.scope !== 'DEFAULT') return d.scope;
  return d.deps.some(dep => effectiveScope(dep) === 'REQUEST') ? 'REQUEST' : 'DEFAULT';
}

const singletons = new Map<string, string>();
function resolve(key: string, requestCache: Map<string, string>): string {
  const scope = effectiveScope(key);
  if (scope === 'DEFAULT' && singletons.has(key)) return singletons.get(key)!;
  if (scope === 'REQUEST' && requestCache.has(key)) return requestCache.get(key)!;
  defs[key].deps.forEach(dep => resolve(dep, requestCache));
  const instance = \`\${key}#\${++counter}\`;
  if (scope === 'DEFAULT') singletons.set(key, instance);
  if (scope === 'REQUEST') requestCache.set(key, instance);
  return instance;                              // TRANSIENT: never cached
}

for (const k of Object.keys(defs)) console.log(k.padEnd(12), effectiveScope(k));
for (const req of ['req-1', 'req-2']) {
  const perRequest = new Map<string, string>();
  const a = resolve('CatsService', perRequest);
  const b = resolve('CatsService', perRequest);
  console.log(req, a, 'reused in request:', a === b, '| repo:', resolve('Repo', perRequest));
}
console.log('transient:', resolve('Logger', new Map()), resolve('Logger', new Map()));`,
              out: `Repo         DEFAULT
Logger       TRANSIENT
TenantCtx    REQUEST
CatsService  REQUEST
req-1 CatsService#4 reused in request: true | repo: Repo#1
req-2 CatsService#7 reused in request: true | repo: Repo#1
transient: Logger#8 Logger#9`
            }
          ],
          tips: [
            "For a request id or user in logs, prefer **AsyncLocalStorage** (or the `nestjs-cls` library) over request scope: you get per-request data while services stay singletons.",
            "Lifecycle hooks like `onModuleInit` do not run for request-scoped providers, because they are not created at startup."
          ],
          qa: [
            ["What injection scopes does Nest have?", "**DEFAULT** (singleton for the whole app), **REQUEST** (a new instance per incoming request) and **TRANSIENT** (a new instance for every consumer that injects it). Singleton is the default and recommended for almost everything."],
            ["What does \"request scope bubbles up\" mean?", "If `CatsService` is request-scoped, then `CatsController`, which injects it, must also be created per request, and so must anything else that depends on it. Providers that do not depend on it, like a repository, stay singletons. So one small request-scoped provider can turn a large part of the graph into **per-request objects**, which costs performance."],
            ["Why is singleton scope safe in Node but risky in some other platforms?", "Node runs your JavaScript on **one thread** with an event loop, so there are no parallel threads writing to the same object at the same moment. The real risk is storing **request data in instance fields**: two interleaved async requests would overwrite each other. Keep singletons stateless, or put per-request data in AsyncLocalStorage or request scope."],
            ["How would you build multi-tenancy with a separate DB connection per tenant?", "Option 1: a **request-scoped** provider reads the tenant from the request and returns that tenant's connection. Option 2, better at scale: **durable providers** with a `ContextIdStrategy` that maps each request to a per-tenant context id, so the sub-tree is created once per tenant and reused. Also cache connections in a singleton map so you do not open a pool per request."]
          ],
          hood: {
            impl: "Each request gets a `ContextId`. Request-scoped wrappers store instances in a map keyed by that id; singletons use the static context.",
            diagram: `                 ┌──────────────────────────┐
                 │ CatsRepo#1  (singleton)  │
                 └─────▲──────────────▲─────┘
                       │              │
 request A (ctxId A)   │              │   request B (ctxId B)
┌──────────────────────┴──┐        ┌──┴──────────────────────┐
│ TenantCtx#2 → CatsSvc#3 │        │ TenantCtx#5 → CatsSvc#6 │
│ CatsController#4        │        │ CatsController#7        │
└─────────────────────────┘        └─────────────────────────┘`,
            points: [
              "When the router sees that a controller is not static, it builds that controller's request-scoped sub-tree for the request's `ContextId` before calling the handler.",
              "Durable providers replace the per-request id with a per-tenant id returned by your `ContextIdStrategy`, so the same sub-tree is reused across requests from that tenant."
            ]
          }
        },
        {
          id: "dynamic-modules", t: "Module types & dynamic modules (forRoot / forRootAsync)", level: "mid",
          tldr: "A dynamic module is a static method that returns module metadata at runtime, so callers can configure the module when they import it.",
          points: [
            "**Static** modules have fixed metadata. **Dynamic** modules return a `DynamicModule`: `{ module, imports?, providers?, exports?, global? }`, which extends the static metadata.",
            "Naming convention: **forRoot** configures once for the whole app (DB, config). **register** configures per importing module (an HTTP client with a base URL). **forFeature** adds feature-specific parts on top of a forRoot (repositories, schemas).",
            "**Async** variants (`forRootAsync`, `registerAsync`) take `useFactory` + `inject` + `imports`, or `useClass` / `useExisting` pointing to an options factory. Use them when options depend on other providers like `ConfigService`.",
            "Options are usually exposed as a provider (an `OPTIONS` token) that the module's services inject.",
            "`ConfigurableModuleBuilder` generates `register` / `registerAsync` (or `forRoot` with `setClassMethodName('forRoot')`) plus a `MODULE_OPTIONS_TOKEN`, so you do not write the boilerplate by hand."
          ],
          table: {
            title: "Module kinds",
            head: ["Kind", "What it is", "Example"],
            rows: [
              ["Feature", "Groups one business area", "`UsersModule`, `OrdersModule`"],
              ["Shared", "Exports providers for others", "`CommonModule` exporting `DateService`"],
              ["Global", "`@Global()`; exports visible everywhere", "`ConfigModule.forRoot({ isGlobal: true })`"],
              ["Dynamic", "Configured at import time", "`TypeOrmModule.forRootAsync({...})`"],
              ["Lazy", "Loaded on demand via `LazyModuleLoader`", "Rare reporting module in a serverless app"]
            ]
          },
          code: [
            {
              title: "Hand-written forRoot / forRootAsync",
              src: `export const STORAGE_OPTIONS = Symbol('STORAGE_OPTIONS');
export interface StorageOptions { bucket: string; region: string }

@Module({})
export class StorageModule {
  static forRoot(options: StorageOptions): DynamicModule {
    return {
      module: StorageModule,
      global: true,
      providers: [{ provide: STORAGE_OPTIONS, useValue: options }, StorageService],
      exports: [StorageService],
    };
  }

  static forRootAsync(opts: {
    imports?: any[];
    inject?: any[];
    useFactory: (...args: any[]) => StorageOptions | Promise<StorageOptions>;
  }): DynamicModule {
    return {
      module: StorageModule,
      global: true,
      imports: opts.imports ?? [],
      providers: [
        { provide: STORAGE_OPTIONS, useFactory: opts.useFactory, inject: opts.inject ?? [] },
        StorageService,
      ],
      exports: [StorageService],
    };
  }
}

// app.module.ts
StorageModule.forRootAsync({
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (c: ConfigService) => ({ bucket: c.getOrThrow('BUCKET'), region: c.getOrThrow('REGION') }),
});`
            },
            {
              title: "Same thing with ConfigurableModuleBuilder",
              src: `export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<StorageOptions>().setClassMethodName('forRoot').build();

@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule extends ConfigurableModuleClass {}

@Injectable()
export class StorageService {
  constructor(@Inject(MODULE_OPTIONS_TOKEN) private readonly options: StorageOptions) {}
}`
            }
          ],
          tips: [
            "`forRootAsync` must list `imports: [ConfigModule]` unless that module is global, or `ConfigService` cannot be injected into the factory.",
            "If a dynamic module is imported twice with different options, you get two module instances. That is how `register` is meant to work, but surprising for `forRoot`."
          ],
          qa: [
            ["What is a dynamic module and why does it exist?", "A **dynamic module** is created by a static method that returns `DynamicModule` metadata at import time. It lets a reusable module accept **configuration** (connection strings, API keys) from the app that imports it, like `TypeOrmModule.forRoot(...)` or `JwtModule.register(...)`."],
            ["Difference between `forRoot`, `register` and `forFeature`?", "They are conventions. **forRoot**: configure once, shared across the app. **register**: configure per importing module, each import can get different options. **forFeature**: a feature module adds something to a root configuration, for example `TypeOrmModule.forFeature([User])` registers repositories using the root connection."],
            ["When do you need `forRootAsync`?", "When the options depend on **other providers** or async work, typically `ConfigService` or secrets fetched at startup. You pass `imports`, `inject` and `useFactory` (or `useClass` with an options-factory class), and Nest resolves those before building the module's providers."]
          ]
        },
        {
          id: "circular-deps", t: "Circular dependencies & forwardRef", level: "adv",
          tldr: "When A needs B and B needs A, Nest cannot order construction. Redesign first; use `forwardRef` or `ModuleRef` only when the cycle is real.",
          points: [
            "Two kinds: **provider cycles** (`AService` ↔ `BService`) and **module cycles** (`UsersModule` imports `AuthModule` and the reverse).",
            "Symptom: \"Nest can't resolve dependencies ... (?)\" or \"A circular dependency between modules\", often with `undefined` at an index because of a **file import cycle** or a barrel `index.ts`.",
            "**forwardRef** on both sides: `@Inject(forwardRef(() => BService))` in the constructor, and `imports: [forwardRef(() => BModule)]` for modules.",
            "**ModuleRef**: inject `ModuleRef` and call `this.moduleRef.get(BService, { strict: false })` in `onModuleInit`, so construction no longer depends on B.",
            "Better fixes: extract the shared logic into a **third service**, depend on an abstraction, or decouple with **events** (`EventEmitter2`, CQRS events)."
          ],
          code: {
            title: "forwardRef on providers and modules",
            src: `@Injectable()
export class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private readonly auth: AuthService,
  ) {}
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(forwardRef(() => UsersService)) private readonly users: UsersService,
  ) {}
}

@Module({ imports: [forwardRef(() => AuthModule)], providers: [UsersService], exports: [UsersService] })
export class UsersModule {}

@Module({ imports: [forwardRef(() => UsersModule)], providers: [AuthService], exports: [AuthService] })
export class AuthModule {}`
          },
          tips: [
            "With `forwardRef`, **creation order is undefined**. Do not call the other service in a constructor; wait until `onModuleInit` or a request.",
            "Avoid `forwardRef` with request-scoped providers: one side may be `undefined` at runtime.",
            "Barrel files (`index.ts` re-exporting everything) are a frequent hidden source of import cycles."
          ],
          qa: [
            ["How do you resolve a circular dependency in Nest?", "First, I check if it is a design smell and **break the cycle**: move the shared part into a third provider, or replace a direct call with an event. If the cycle is real, I use **`forwardRef(() => X)`** on both sides (both provider injections and module imports), or inject `ModuleRef` and look up the other provider lazily in `onModuleInit`."],
            ["What does `forwardRef` actually do?", "It wraps the reference in a function so it is evaluated **later**. At file load time one of the classes is still `undefined` because of the import cycle; the arrow function delays reading it until the container resolves the dependency. Nest then creates one side, injects a placeholder, and fills it in after both exist."],
            ["What else can show up as a circular dependency even when the code looks fine?", "**File import cycles** through barrel `index.ts` files, or two files importing constants from each other. TypeScript emits `undefined` in `design:paramtypes`, so Nest reports a `?`. Fix the imports, or import from the concrete file instead of the barrel."]
          ],
          hood: {
            impl: "`forwardRef` returns `{ forwardRef: () => Type }`. The injector skips resolving it eagerly and uses a lazy reference that is filled once the target exists.",
            diagram: `file load:   users.service.ts ──imports──► auth.service.ts
                    ▲                               │
                    └────────── imports ────────────┘
             (one class is still undefined at decoration time)

container:   UsersService ──needs──► forwardRef(() => AuthService)
             create UsersService with a pending dependency
             create AuthService(UsersService)
             set the pending ref → both wired`,
            points: [
              "This is why constructors on either side must not call each other: the other instance may not exist yet.",
              "For modules, `forwardRef` lets the scanner register both modules before linking their imports."
            ]
          }
        }
      ]
    },
    {
      g: "Request pipeline",
      items: [
        {
          id: "request-lifecycle", t: "Request lifecycle & middleware", level: "mid",
          tldr: "Middleware → guards → interceptors (before) → pipes → handler → interceptors (after). Any uncaught error jumps to exception filters.",
          points: [
            "**Middleware** runs first (global `app.use()`, then module-bound by `consumer.apply().forRoutes()`). It sees raw `req`, `res`, `next`, but does **not** know which handler will run.",
            "**Guards** run next: global → controller → route. Return `false` (or throw) and the request stops with 403.",
            "**Interceptors** run before the handler (global → controller → route) and after it in **reverse** order, because they wrap the handler like an onion.",
            "**Pipes** run last before the handler: global → controller → route → parameter pipes. They transform or validate each argument.",
            "**Exception filters** run only if something throws. Unlike the others, the **closest** filter wins: route → controller → global. Only one filter handles an exception.",
            "Errors thrown in middleware only reach **global** filters, because no route is selected yet."
          ],
          table: {
            title: "Which tool for which job",
            head: ["Component", "Knows the handler?", "Typical job"],
            rows: [
              ["Middleware", "No", "Logging, CORS, body parsing, request id, helmet"],
              ["Guard", "Yes (`ExecutionContext`)", "Authentication, roles, permissions, feature flags"],
              ["Interceptor", "Yes", "Timing logs, response mapping, caching, timeouts"],
              ["Pipe", "Argument metadata only", "Validation and type conversion of inputs"],
              ["Exception filter", "Yes (`ArgumentsHost`)", "Turning errors into a consistent response"]
            ]
          },
          code: [
            {
              title: "Class middleware bound in a module",
              src: `@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const id = (req.headers['x-request-id'] as string) ?? randomUUID();
    res.setHeader('x-request-id', id);
    next();                                   // forget this and the request hangs
  }
}

@Module({ controllers: [CatsController] })
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestIdMiddleware)
      .exclude({ path: 'health', method: RequestMethod.GET })
      .forRoutes('*');
  }
}`
            },
            {
              title: "Model: the whole pipeline, happy path and two failures",
              src: `export {};
type Req = { url: string; token?: string; params: Record<string, string> };
type Next = () => Promise<unknown>;
class HttpException extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const middleware = [(req: Req) => console.log(\`1 middleware   \${req.url}\`)];
const guards = [(req: Req) => { console.log('2 guard        auth?'); return req.token === 'ok'; }];
const interceptors = [
  async (next: Next) => {
    console.log('3 interceptor  before');
    const result = await next();
    console.log('6 interceptor  after (wrap result)');
    return { data: result };
  },
];
const pipes = [(v: string) => {
  console.log('4 pipe         ParseInt');
  const n = Number(v);
  if (!Number.isInteger(n)) throw new HttpException(400, 'Validation failed (numeric string is expected)');
  return n;
}];
const handler = (id: number) => { console.log('5 handler      findOne -> service'); return { id, name: 'Tom' }; };
const filter = (e: unknown) => {
  const status = e instanceof HttpException ? e.status : 500;
  const message = e instanceof HttpException ? e.message : 'Internal server error';
  console.log(\`! filter       \${status}\`);
  return { statusCode: status, message };
};

async function handle(req: Req) {
  try {
    middleware.forEach(m => m(req));
    for (const g of guards) if (!g(req)) throw new HttpException(403, 'Forbidden resource');
    const callHandler: Next = async () => {
      const id = pipes.reduce<any>((v, p) => p(v), req.params.id);
      return handler(id);
    };
    const chain = interceptors.reduceRight<Next>((next, i) => () => i(next), callHandler);
    return await chain();
  } catch (e) {
    return filter(e);                  // rest of the pipeline is skipped
  }
}

(async () => {
  console.log(await handle({ url: '/cats/7', token: 'ok', params: { id: '7' } }));
  console.log('---');
  console.log(await handle({ url: '/cats/7', params: { id: '7' } }));
  console.log('---');
  console.log(await handle({ url: '/cats/abc', token: 'ok', params: { id: 'abc' } }));
})();`,
              out: `1 middleware   /cats/7
2 guard        auth?
3 interceptor  before
4 pipe         ParseInt
5 handler      findOne -> service
6 interceptor  after (wrap result)
{ data: { id: 7, name: 'Tom' } }
---
1 middleware   /cats/7
2 guard        auth?
! filter       403
{ statusCode: 403, message: 'Forbidden resource' }
---
1 middleware   /cats/abc
2 guard        auth?
3 interceptor  before
4 pipe         ParseInt
! filter       400
{
  statusCode: 400,
  message: 'Validation failed (numeric string is expected)'
}`
            }
          ],
          tips: [
            "Mnemonic: **M-G-I-P-H-I-F** (Middleware, Guards, Interceptors, Pipes, Handler, Interceptors, Filters).",
            "Validation errors happen in pipes, which run **after** interceptors start. So a logging interceptor still sees and can log a 400 through `catchError`.",
            "Global enhancers registered with `app.useGlobalX()` live outside any module, so they cannot use DI. Register them as `APP_GUARD`, `APP_INTERCEPTOR` and so on when they need injected services."
          ],
          qa: [
            ["Explain the NestJS request lifecycle.", "Incoming request → **middleware** (global then module) → **guards** (global, controller, route) → **interceptors** before the handler → **pipes** (global, controller, route, then param pipes) → **controller handler** and services → interceptors after the handler, in reverse order → response. If anything throws, the rest is skipped and **exception filters** (route, controller, global; first match wins) build the response."],
            ["Difference between middleware and guards?", "**Middleware** is generic Express or Fastify style code that runs before routing decisions; it calls `next()` and has no idea which handler will run. A **guard** runs after middleware and gets an `ExecutionContext`, so it knows the target class and method and can read metadata like `@Roles('admin')`. Use guards for authorization and middleware for request-level plumbing."],
            ["Difference between interceptors and middleware?", "Middleware runs only **before** the route and cannot see the handler's result. An **interceptor** wraps the handler: it runs logic before, gets the result as an Observable, and can transform it, cache it, time it, or map errors. Interceptors also work for microservices and WebSockets; HTTP middleware does not."],
            ["Where would you put request logging, and why?", "For raw access logs (method, URL, status, duration) **middleware** or the HTTP adapter's logger is enough. If I need the controller and handler name or the response body size, an **interceptor** is better because it knows the execution context and sees the result. Error details belong in an exception filter or the interceptor's `catchError`."]
          ],
          hood: {
            impl: "For each route Nest builds a router proxy: middleware is registered on the HTTP adapter, and the rest is composed into one handler function at startup.",
            diagram: `request
  │
  ▼
┌────────────┐  ┌────────┐  ┌──────────────┐  ┌───────┐  ┌─────────┐
│ Middleware │─►│ Guards │─►│ Interceptors │─►│ Pipes │─►│ Handler │
└────────────┘  └────────┘  │   (before)   │  └───────┘  └────┬────┘
                            └──────────────┘                  │
       ┌──────────────────────────────────────────────────────┘
       ▼
┌──────────────┐
│ Interceptors │──► response
│   (after)    │
└──────────────┘
 any throw ──► Exception filter (route → controller → global) ──► response`,
            points: [
              "`RouterExecutionContext` creates the handler: it runs guards via `GuardsConsumer`, then the interceptor chain via `InterceptorsConsumer`, and calls pipes inside the innermost step.",
              "The whole call is wrapped in a `RouterProxy` try/catch that hands errors to the `ExceptionsHandler`, which picks the matching filter."
            ]
          }
        },
        {
          id: "pipes-validation", t: "Pipes, ValidationPipe & DTOs", level: "basic",
          tldr: "Pipes transform or validate handler arguments. `ValidationPipe` + class-validator decorators on DTO classes is the standard way to validate input.",
          points: [
            "Built-in pipes: `ValidationPipe`, `ParseIntPipe`, `ParseFloatPipe`, `ParseBoolPipe`, `ParseArrayPipe`, `ParseUUIDPipe`, `ParseEnumPipe`, `DefaultValuePipe`, `ParseFilePipe`, and `ParseDatePipe` (Nest 11+).",
            "A custom pipe implements `PipeTransform.transform(value, metadata)` and returns the new value or throws (usually `BadRequestException`).",
            "A **DTO** (data transfer object) is a **class** with class-validator decorators: `@IsEmail()`, `@IsString()`, `@Length(8, 64)`, `@IsOptional()`, `@IsInt()`, `@Min(0)`, `@ValidateNested()` + `@Type(() => Address)`.",
            "Key `ValidationPipe` options: **whitelist** (strip unknown properties), **forbidNonWhitelisted** (reject them with 400), **transform** (turn the plain body into a DTO instance and convert primitives), `transformOptions.enableImplicitConversion`, `stopAtFirstError`, `exceptionFactory`.",
            "Mapped types: `PartialType`, `PickType`, `OmitType`, `IntersectionType` (from `@nestjs/mapped-types`, or `@nestjs/swagger` to keep docs) build `UpdateUserDto` from `CreateUserDto` without repetition.",
            "Nest 12 adds a schema-first option: `@Body({ schema })` with a Zod or Valibot schema and `StandardSchemaValidationPipe`. The class-validator flow is still supported."
          ],
          code: [
            {
              title: "DTO + global ValidationPipe",
              src: `export class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Length(8, 64)
  password!: string;

  @IsOptional()
  @IsInt()
  @Min(13)
  age?: number;

  @ValidateNested()
  @Type(() => AddressDto)            // class-transformer: build nested instances
  address!: AddressDto;
}

export class UpdateUserDto extends PartialType(CreateUserDto) {}

// main.ts
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
}));`
            },
            {
              title: "Model: whitelist, transform and error shape",
              src: `export {};
// A tiny ValidationPipe: rules per DTO field, like class-validator decorators.
type Rule = (value: unknown, field: string) => string | null;
const IsString: Rule = (v, f) => (typeof v === 'string' ? null : \`\${f} must be a string\`);
const IsInt: Rule = (v, f) => (Number.isInteger(v) ? null : \`\${f} must be an integer number\`);
const Min = (n: number): Rule => (v, f) => (typeof v === 'number' && v >= n ? null : \`\${f} must not be less than \${n}\`);
const IsOptional = Symbol('optional');
type Schema = Record<string, (Rule | typeof IsOptional)[]>;

const CreateCatDto: Schema = {
  name: [IsString],
  age: [IsInt, Min(0)],
  breed: [IsOptional, IsString],
};

type Options = { whitelist?: boolean; forbidNonWhitelisted?: boolean; transform?: boolean };
function validationPipe(body: Record<string, unknown>, schema: Schema, opts: Options) {
  const errors: string[] = [];
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(body)) {
    if (key in schema) continue;
    if (opts.forbidNonWhitelisted) errors.push(\`property \${key} should not exist\`);
    else if (!opts.whitelist) out[key] = body[key];   // without whitelist, extras pass through
  }
  for (const [field, rules] of Object.entries(schema)) {
    let value = body[field];
    if (value === undefined && rules.includes(IsOptional)) continue;
    if (opts.transform && typeof value === 'string' && rules.includes(IsInt)) value = Number(value); // like enableImplicitConversion
    for (const r of rules) {
      if (r === IsOptional) continue;
      const err = r(value, field);
      if (err) errors.push(err);
    }
    out[field] = value;
  }
  if (errors.length) return { statusCode: 400, message: errors, error: 'Bad Request' };
  return out;
}

const opts = { whitelist: true, transform: true };
console.log(validationPipe({ name: 'Tom', age: '3', isAdmin: true }, CreateCatDto, opts));
console.log(validationPipe({ name: 42, age: -1 }, CreateCatDto, opts));
console.log(validationPipe({ name: 'Tom', age: 3, isAdmin: true }, CreateCatDto,
  { ...opts, forbidNonWhitelisted: true }));`,
              out: `{ name: 'Tom', age: 3 }
{
  statusCode: 400,
  message: [ 'name must be a string', 'age must not be less than 0' ],
  error: 'Bad Request'
}
{
  statusCode: 400,
  message: [ 'property isAdmin should not exist' ],
  error: 'Bad Request'
}`
            }
          ],
          tips: [
            "Without `whitelist`, extra fields like `isAdmin: true` pass straight through to your service: a **mass-assignment** bug.",
            "Without `transform`, `@Body() dto: CreateUserDto` is still a plain object, not an instance, and query or param values stay strings.",
            "Nested objects are validated only with **both** `@ValidateNested()` and `@Type(() => Child)`. Arrays need `{ each: true }`."
          ],
          qa: [
            ["What is a pipe and what are its two uses?", "A **pipe** is a class with `transform(value, metadata)` that runs right before the handler on each argument. Use 1: **transformation**, such as string to number (`ParseIntPipe`). Use 2: **validation**, which returns the value unchanged or throws a `BadRequestException`."],
            ["Why must DTOs be classes and not interfaces?", "Validation needs **runtime metadata**. Interfaces and type aliases are erased by TypeScript, so class-validator has nothing to read and `ValidationPipe` has no class to instantiate. Classes survive compilation and carry the decorator metadata."],
            ["What do `whitelist`, `forbidNonWhitelisted` and `transform` do?", "**whitelist** removes properties that have no validation decorator on the DTO. **forbidNonWhitelisted** rejects the request with 400 instead of silently removing them. **transform** uses class-transformer to turn the payload into a DTO instance and converts primitive params (like `'7'` to `7`) based on the declared type."],
            ["How do you validate an array of objects in the body?", "Wrap it in a DTO with `@ValidateNested({ each: true })` and `@Type(() => ItemDto)` on an `items: ItemDto[]` field. For a top-level array body, use `ParseArrayPipe({ items: ItemDto })`, because generics are erased and `ValidationPipe` cannot know the element type."]
          ]
        },
        {
          id: "guards-auth", t: "Guards & authentication (Passport, JWT, roles)", level: "mid",
          tldr: "A guard's `canActivate` decides whether the request reaches the handler. Use it for auth and role checks, with metadata read via `Reflector`.",
          points: [
            "Implement `CanActivate.canActivate(context)`; return a boolean, a promise or an Observable. `false` gives 403 `ForbiddenException`; throw `UnauthorizedException` yourself for 401.",
            "`ExecutionContext` extends `ArgumentsHost` with `getHandler()` and `getClass()`, so a guard can read metadata set by decorators such as `@Roles('admin')` or `@Public()`.",
            "Bind with `@UseGuards(JwtAuthGuard, RolesGuard)` on a controller or route, or globally with `{ provide: APP_GUARD, useClass: JwtAuthGuard }` and a `@Public()` opt-out.",
            "**JWT flow**: login checks the password (bcrypt or argon2), `JwtService.signAsync({ sub, roles })` returns an access token; the guard verifies the `Authorization: Bearer` header and puts the payload on `request.user`.",
            "**Passport**: `@nestjs/passport` wraps strategies. Extend `PassportStrategy(Strategy)` and implement `validate()`; its return value becomes `req.user`. Use `AuthGuard('jwt')` or `AuthGuard('local')`.",
            "Order matters: authentication guard first (who are you), then authorization guard (what may you do)."
          ],
          code: [
            {
              title: "Global JWT guard with @Public() and a RolesGuard",
              src: `export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = Reflector.createDecorator<string[]>();

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private jwt: JwtService, private reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;
    const req = ctx.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      req.user = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride(Roles, [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const { user } = ctx.switchToHttp().getRequest();
    return roles.some(r => user?.roles?.includes(r));
  }
}

// app.module.ts providers:
// { provide: APP_GUARD, useClass: JwtAuthGuard }, { provide: APP_GUARD, useClass: RolesGuard }`
            },
            {
              title: "Passport JWT strategy",
              src: `@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow('JWT_SECRET'),
    });
  }
  validate(payload: { sub: string; roles: string[] }) {
    return { userId: payload.sub, roles: payload.roles };   // becomes req.user
  }
}

@UseGuards(AuthGuard('jwt'))
@Get('me')
me(@Req() req) { return req.user; }`
            },
            {
              title: "Model: Reflector override vs merge, and a roles guard",
              src: `export {};
// Metadata store keyed by target (class or handler), like Reflect.defineMetadata.
const store = new Map<object, Map<string, unknown>>();
const setMetadata = (key: string, value: unknown) => (target: object) => {
  if (!store.has(target)) store.set(target, new Map());
  store.get(target)!.set(key, value);
};
const get = (key: string, t: object) => store.get(t)?.get(key) as string[] | undefined;

const reflector = {
  // first defined value wins: handler beats class
  getAllAndOverride: (key: string, targets: object[]) =>
    targets.map(t => get(key, t)).find(v => v !== undefined),
  // concatenate arrays from all levels
  getAllAndMerge: (key: string, targets: object[]) =>
    targets.flatMap(t => get(key, t) ?? []),
};

class AdminController {
  stats() { return 'stats'; }
  health() { return 'ok'; }
}
setMetadata('roles', ['admin'])(AdminController);
setMetadata('roles', ['support'])(AdminController.prototype.stats);
setMetadata('isPublic', true)(AdminController.prototype.health);

function rolesGuard(user: { roles: string[] } | null, handler: Function, cls: Function) {
  if (reflector.getAllAndOverride('isPublic', [handler, cls])) return true;
  if (!user) return false;                                  // 401 in real apps
  const required = reflector.getAllAndOverride('roles', [handler, cls]) ?? [];
  return required.length === 0 || required.some(r => user.roles.includes(r));
}

const P = AdminController.prototype;
console.log('override:', reflector.getAllAndOverride('roles', [P.stats, AdminController]));
console.log('merge   :', reflector.getAllAndMerge('roles', [P.stats, AdminController]));
console.log('support -> stats :', rolesGuard({ roles: ['support'] }, P.stats, AdminController));
console.log('anon    -> health:', rolesGuard(null, P.health, AdminController));
console.log('user    -> stats :', rolesGuard({ roles: ['user'] }, P.stats, AdminController));
console.log('admin   -> stats :', rolesGuard({ roles: ['admin'] }, P.stats, AdminController));`,
              out: `override: [ 'support' ]
merge   : [ 'support', 'admin' ]
support -> stats : true
anon    -> health: true
user    -> stats : false
admin   -> stats : false`
            }
          ],
          tips: [
            "`getAllAndOverride` returns the **first** value found (handler beats class). `getAllAndMerge` concatenates both. Picking the wrong one is a common roles bug.",
            "Guards registered with `app.useGlobalGuards(new X())` cannot inject `Reflector` or `JwtService` unless you pass them in by hand. Prefer `APP_GUARD`.",
            "Keep access tokens short-lived and rotate refresh tokens; store a hash of the refresh token so it can be revoked."
          ],
          qa: [
            ["How do you implement role-based access control in Nest?", "Create a `@Roles(...)` decorator (with `SetMetadata` or `Reflector.createDecorator`) and a **RolesGuard** that reads the required roles with `Reflector.getAllAndOverride` on the handler and class, then compares them with `request.user.roles`. The auth guard runs first so `request.user` exists. Register both as `APP_GUARD` and add a `@Public()` decorator for open routes."],
            ["What is the role of Passport in Nest, and do you need it?", "**Passport** is a library of authentication strategies (local, JWT, OAuth, SAML). `@nestjs/passport` turns a strategy into a guard: `AuthGuard('jwt')` runs the strategy and its `validate()` result becomes `req.user`. You do not need it for simple JWT; a small custom guard with `JwtService.verifyAsync` is fine. Passport pays off when you have many providers like Google or GitHub OAuth."],
            ["What status does a guard return when it denies access, and how do you return 401 instead?", "Returning `false` makes Nest throw **ForbiddenException (403)**. For an unauthenticated user you should throw `UnauthorizedException` (401) yourself inside the guard. You can throw any `HttpException` to customise the response."],
            ["How would you protect every route by default?", "Register the auth guard **globally** with `{ provide: APP_GUARD, useClass: JwtAuthGuard }` so it can use DI. Mark exceptions like login and health with `@Public()`, and have the guard return true when `Reflector` finds that metadata. This is safer than remembering `@UseGuards` on every controller."]
          ]
        },
        {
          id: "interceptors", t: "Interceptors: logging, transform, caching, timeout", level: "mid",
          tldr: "An interceptor wraps the handler call. It runs code before, then works on the result stream (RxJS) after.",
          points: [
            "Implement `NestInterceptor.intercept(context, next)`. Call `next.handle()` to run the handler; it returns an **Observable** of the result.",
            "Before-logic goes before `next.handle()`. After-logic goes into RxJS operators: `map` (reshape the response), `tap` (log), `catchError` (map errors), `timeout` (abort slow handlers).",
            "Returning something **without** calling `next.handle()` skips the handler. This is how caching works: return `of(cachedValue)`.",
            "Built-ins: `ClassSerializerInterceptor` (applies class-transformer `@Exclude` / `@Expose` to responses) and `CacheInterceptor` from `@nestjs/cache-manager` (caches GET responses).",
            "Order: global → controller → route on the way in, and the reverse on the way out.",
            "Interceptors work the same for HTTP, GraphQL, WebSockets and microservices, because they use `ExecutionContext`."
          ],
          code: [
            {
              title: "Logging + response envelope + timeout",
              src: `@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = Date.now();
    const name = ctx.getClass().name + '.' + ctx.getHandler().name;
    return next.handle().pipe(
      tap(() => this.logger.log(name + ' ' + (Date.now() - started) + 'ms')),
    );
  }
}

@Injectable()
export class EnvelopeInterceptor<T> implements NestInterceptor<T, { data: T }> {
  intercept(_: ExecutionContext, next: CallHandler<T>) {
    return next.handle().pipe(map(data => ({ data })));
  }
}

@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  intercept(_: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      timeout(5000),
      catchError(err => throwError(() =>
        err instanceof TimeoutError ? new RequestTimeoutException() : err)),
    );
  }
}`
            },
            {
              title: "Model: onion order, envelope, cache hit and timeout",
              src: `export {};
type Handler = () => Promise<unknown>;
type Interceptor = (next: Handler) => Promise<unknown>;

const logging = (name: string): Interceptor => async next => {
  console.log(\`-> \${name}\`);
  const res = await next();
  console.log(\`<- \${name}\`);
  return res;
};
const transform: Interceptor = async next => ({ data: await next(), ok: true });

const cache = new Map<string, unknown>();
const caching = (key: string): Interceptor => async next => {
  if (cache.has(key)) { console.log('   cache hit, handler skipped'); return cache.get(key); }
  const res = await next();
  cache.set(key, res);
  return res;
};

const timeout = (ms: number): Interceptor => next =>
  Promise.race([
    next(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('408 Request Timeout')), ms)),
  ]);

// Bound order: global -> controller -> route. Composed like RxJS pipes (onion).
function run(interceptors: Interceptor[], handler: Handler) {
  const chain = interceptors.reduceRight<Handler>((next, i) => () => i(next), handler);
  return chain();
}
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

(async () => {
  const handler = async () => { console.log('   handler'); return ['Tom']; };
  const stack = [logging('global'), logging('controller'), transform, caching('GET /cats')];
  console.log(await run(stack, handler));
  console.log(await run(stack, handler));
  try {
    await run([timeout(50)], async () => { await sleep(200); return 'late'; });
  } catch (e) { console.log((e as Error).message); }
})();`,
              out: `-> global
-> controller
   handler
<- controller
<- global
{ data: [ 'Tom' ], ok: true }
-> global
-> controller
   cache hit, handler skipped
<- controller
<- global
{ data: [ 'Tom' ], ok: true }
408 Request Timeout`
            }
          ],
          tips: [
            "`CacheInterceptor` only caches **GET** handlers, and the cache key is the URL by default. Per-user data needs a custom `trackBy()` or it leaks between users.",
            "In cache-manager v5+ the TTL is in **milliseconds**, not seconds; many old tutorials are wrong here.",
            "If a handler uses `@Res()` without passthrough, `map` in an interceptor has no effect because Nest no longer sends the return value."
          ],
          qa: [
            ["What can an interceptor do that a guard or pipe cannot?", "It runs **both before and after** the handler. It can transform the result (`map`), measure duration, cache and short-circuit the handler, retry or time out, and map exceptions with `catchError`. Guards only allow or deny, and pipes only touch input arguments."],
            ["Why do interceptors use RxJS Observables?", "`next.handle()` returns an **Observable** so Nest can treat sync values, promises, streams and SSE the same way, and so you can compose operators like `map`, `tap`, `timeout` and `retry`. It also makes the onion order natural: each interceptor pipes the stream of the one inside it."],
            ["How would you add a standard `{ data, meta }` response envelope across the API?", "A global **transform interceptor** registered as `APP_INTERCEPTOR` that maps `data => ({ data, meta })`. For errors, use a global exception filter so both success and error responses share one shape. Exclude raw endpoints such as file downloads with a metadata flag that the interceptor checks."]
          ]
        },
        {
          id: "exception-filters", t: "Exceptions & exception filters", level: "basic",
          tldr: "Throw `HttpException`s from anywhere. The built-in filter turns them into JSON; custom `@Catch()` filters let you control the response shape.",
          points: [
            "Built-in exceptions extend `HttpException`: `BadRequestException` (400), `UnauthorizedException` (401), `ForbiddenException` (403), `NotFoundException` (404), `ConflictException` (409), `UnprocessableEntityException` (422), `InternalServerErrorException` (500), and more.",
            "Default response: `{ statusCode, message, error }`. Any non-HTTP error becomes `{ statusCode: 500, message: 'Internal server error' }`, so internal details are not leaked.",
            "A custom filter: `@Catch(HttpException)` or `@Catch()` (everything) on a class implementing `ExceptionFilter.catch(exception, host)`. Use `host.switchToHttp()` to get the request and response.",
            "Bind with `@UseFilters()` on a route or controller, or globally with `APP_FILTER` or `app.useGlobalFilters()`.",
            "Extend `BaseExceptionFilter` to add logging but keep the default response behaviour.",
            "Map domain errors (like `EmailTakenError`) to HTTP in one filter, so services stay free of HTTP classes."
          ],
          code: [
            {
              title: "Catch-all filter with a consistent error body",
              src: `@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.adapterHost;          // works on Express and Fastify
    const ctx = host.switchToHttp();
    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = exception instanceof HttpException
      ? exception.getResponse()
      : 'Internal server error';
    if (status >= 500) this.logger.error(exception);
    httpAdapter.reply(ctx.getResponse(), {
      statusCode: status,
      path: httpAdapter.getRequestUrl(ctx.getRequest()),
      timestamp: new Date().toISOString(),
      error: message,
    }, status);
  }
}

// app.module.ts: { provide: APP_FILTER, useClass: AllExceptionsFilter }`
            },
            {
              title: "Model: built-in mapping and closest-filter-wins",
              src: `export {};
class HttpException extends Error {
  constructor(readonly response: string | object, readonly status: number) {
    super(typeof response === 'string' ? response : JSON.stringify(response));
  }
}
class NotFoundException extends HttpException {
  constructor(message = 'Not Found') { super({ message, error: 'Not Found', statusCode: 404 }, 404); }
}
class DbError extends Error {}

type Filter = { catches: (new (...a: any[]) => Error)[]; handle: (e: Error) => object };

// Built-in global filter: HttpException -> its body, anything else -> 500.
const baseFilter: Filter = {
  catches: [Error],
  handle: e => e instanceof HttpException
    ? (typeof e.response === 'string' ? { statusCode: e.status, message: e.response } : e.response)
    : { statusCode: 500, message: 'Internal server error' },
};
const dbFilter: Filter = {
  catches: [DbError],
  handle: e => ({ statusCode: 503, message: 'Database unavailable', detail: e.message }),
};

// Nest picks the CLOSEST matching filter: route -> controller -> global. Only one runs.
function handle(fn: () => unknown, route: Filter[], controller: Filter[], global: Filter[]) {
  try { return fn(); } catch (err) {
    const e = err as Error;
    const filter = [...route, ...controller, ...global, baseFilter]
      .find(f => f.catches.some(C => e instanceof C))!;
    return filter.handle(e);
  }
}

console.log(handle(() => { throw new NotFoundException('Cat 7 not found'); }, [], [], []));
console.log(handle(() => { throw new HttpException('Too many cats', 429); }, [], [], []));
console.log(handle(() => { throw new TypeError('x is undefined'); }, [], [], []));
console.log(handle(() => { throw new DbError('pool exhausted'); }, [], [dbFilter], []));`,
              out: `{ message: 'Cat 7 not found', error: 'Not Found', statusCode: 404 }
{ statusCode: 429, message: 'Too many cats' }
{ statusCode: 500, message: 'Internal server error' }
{
  statusCode: 503,
  message: 'Database unavailable',
  detail: 'pool exhausted'
}`
            }
          ],
          tips: [
            "Errors you catch yourself never reach filters. Do not wrap every service call in try/catch only to rethrow; let the filter do its job.",
            "A filter on `@Catch(HttpException)` does **not** see a plain `TypeError`; add a catch-all filter if you need to log unknown errors.",
            "For microservices use `RpcException` and for WebSockets `WsException`; their filters receive a different host type."
          ],
          qa: [
            ["How does Nest handle an error thrown in a service?", "It bubbles up through the handler to the **exceptions layer**. If it is an `HttpException`, the built-in global filter sends its status and body. Anything else becomes a generic **500** with `Internal server error`, and the details are logged, not returned. Custom filters can change this."],
            ["If filters are bound globally, at controller level and at route level, which one runs?", "The **closest** match: route first, then controller, then global. Only **one** filter handles a given exception; it is not passed on to the next level. That is the opposite of guards, pipes and interceptors, which go global first."],
            ["How would you translate database errors, like a unique-constraint violation, into HTTP responses?", "Either catch the specific error in the repository layer and throw a domain error, or add an exception filter `@Catch(QueryFailedError)` (TypeORM) or for the Prisma known-request error that maps the unique-violation code to a **409 Conflict** with a friendly message. Keep the raw SQL error out of the response."]
          ]
        },
        {
          id: "custom-decorators", t: "Custom decorators & metadata", level: "mid",
          tldr: "Use `createParamDecorator` for handler arguments, `SetMetadata` / `Reflector.createDecorator` for metadata, and `applyDecorators` to bundle several.",
          points: [
            "**Param decorators**: `createParamDecorator((data, ctx) => ...)` returns a value that is injected into the handler, such as `@CurrentUser()` reading `request.user`.",
            "**Metadata decorators**: `SetMetadata('roles', ['admin'])` or the typed `Reflector.createDecorator<string[]>()`. Guards and interceptors read them through `Reflector`.",
            "**Composition**: `applyDecorators(UseGuards(JwtAuthGuard, RolesGuard), Roles(['admin']), ApiBearerAuth())` gives one `@Auth('admin')` decorator.",
            "Pipes work on custom param decorators too: `@CurrentUser(new ValidationPipe({ validateCustomDecorators: true }))`.",
            "Decorators run once when the class is defined, not per request. They only **store** metadata; enhancers act on it at request time."
          ],
          code: {
            title: "@CurrentUser and @Auth",
            src: `export const CurrentUser = createParamDecorator(
  (field: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const user = ctx.switchToHttp().getRequest().user as AuthUser;
    return field ? user?.[field] : user;
  },
);

export function Auth(...roles: Role[]) {
  return applyDecorators(
    Roles(roles),
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'Unauthorized' }),
  );
}

@Auth('admin')
@Get('me/email')
myEmail(@CurrentUser('email') email: string) {
  return { email };
}`
          },
          tips: [
            "`ctx.switchToHttp()` only works for HTTP. In GraphQL use `GqlExecutionContext.create(ctx).getContext().req` inside the decorator, or the decorator returns `undefined`.",
            "The runnable snippets on this page use TS 5 standard decorators, which receive a `context` object. Nest itself still uses legacy `experimentalDecorators` with `(target, key, descriptor)`."
          ],
          qa: [
            ["How do you create a `@CurrentUser()` decorator?", "With `createParamDecorator((data, ctx) => ctx.switchToHttp().getRequest().user)`. The `data` argument is what you pass in, like `@CurrentUser('id')`, so you can return a single field. It relies on an auth guard having set `request.user` earlier in the lifecycle."],
            ["What is `applyDecorators` for?", "It **composes** several decorators into one. Instead of repeating `@UseGuards(...)`, `@Roles(...)` and Swagger decorators on every route, you define `@Auth('admin')` once. It keeps controllers readable and makes the security rule consistent."],
            ["What is `Reflector` and how do decorators and guards communicate?", "A decorator like `SetMetadata(key, value)` stores metadata on the handler or class. **`Reflector`** is an injectable helper that reads it back: `get`, `getAllAndOverride` (first defined value wins, handler before class) or `getAllAndMerge` (combine both). Guards and interceptors use it to decide behaviour per route."]
          ]
        }
      ]
    },
    {
      g: "Config, data & testing",
      items: [
        {
          id: "config-database", t: "Configuration & databases (TypeORM, Prisma, Mongoose)", level: "basic",
          tldr: "Load and validate env vars with `@nestjs/config`, then wire the ORM with a `forRootAsync` that reads from `ConfigService`.",
          points: [
            "`ConfigModule.forRoot({ isGlobal: true, cache: true, envFilePath, load: [dbConfig], validationSchema })` loads `.env`, merges custom config factories and validates at startup.",
            "Read values with `config.get<string>('DB_HOST')` or `getOrThrow()`. For typed groups use `registerAs('db', () => ({...}))` and inject `@Inject(dbConfig.KEY) cfg: ConfigType<typeof dbConfig>`.",
            "Validation: Joi or a `validate()` function with class-validator. Since Nest 12, `validationSchema` takes any **Standard Schema** library, such as Zod.",
            "**TypeORM**: `TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory })`, `forFeature([User])` per module, then `@InjectRepository(User) repo: Repository<User>`. Turn **`synchronize` off** in production and use migrations.",
            "**Prisma**: a `PrismaService extends PrismaClient implements OnModuleInit` that calls `$connect()`, exported from a global `PrismaModule`. Schema-first, generated typed client, migrations with `prisma migrate`.",
            "**Mongoose**: `MongooseModule.forRoot(uri)`, `forFeature([{ name: Cat.name, schema: CatSchema }])`, `@InjectModel(Cat.name) model: Model<Cat>`; schemas via `@Schema()` / `@Prop()` classes."
          ],
          table: {
            title: "Choosing a data layer",
            head: ["", "TypeORM", "Prisma", "Mongoose"],
            rows: [
              ["Database", "SQL (Postgres, MySQL, ...)", "SQL + MongoDB", "MongoDB"],
              ["Model defined by", "Entity classes + decorators", "`schema.prisma` file", "`@Schema` classes"],
              ["Nest package", "`@nestjs/typeorm`", "None needed (a service)", "`@nestjs/mongoose`"],
              ["Typing", "Entity types", "Generated from schema, very strong", "Document types"],
              ["Transactions", "`dataSource.transaction()` / QueryRunner", "`prisma.$transaction()`", "Sessions (replica set)"]
            ]
          },
          code: [
            {
              title: "Config + TypeORM wired together",
              src: `export const dbConfig = registerAs('db', () => ({
  url: process.env.DATABASE_URL,
  poolSize: parseInt(process.env.DB_POOL ?? '10', 10),
}));

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, load: [dbConfig] }),
    TypeOrmModule.forRootAsync({
      inject: [dbConfig.KEY],
      useFactory: (db: ConfigType<typeof dbConfig>) => ({
        type: 'postgres',
        url: db.url,
        autoLoadEntities: true,
        synchronize: false,               // use migrations in production
        extra: { max: db.poolSize },
      }),
    }),
    UsersModule,
  ],
})
export class AppModule {}

@Injectable()
export class TransfersService {
  constructor(private readonly dataSource: DataSource) {}
  transfer(from: number, to: number, amount: number) {
    return this.dataSource.transaction(async manager => {
      await manager.decrement(Account, { id: from }, 'balance', amount);
      await manager.increment(Account, { id: to }, 'balance', amount);
    });
  }
}`
            },
            {
              title: "PrismaService",
              src: `@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}`
            }
          ],
          tips: [
            "Reading `process.env` directly inside services makes testing harder and skips validation. Go through `ConfigService` or a typed config namespace.",
            "Validate config at **startup** so a missing secret crashes deploy instead of the first request.",
            "In a transaction, use the `manager` passed to the callback for every query. Using an injected repository runs outside the transaction."
          ],
          qa: [
            ["How do you manage configuration per environment in Nest?", "`@nestjs/config` with `ConfigModule.forRoot({ isGlobal: true })`. Values come from real env vars (they win) and `.env` files chosen by `envFilePath`. I group settings with `registerAs` namespaces, **validate** them with a schema at startup, and inject `ConfigService` or the typed namespace, never `process.env` in business code."],
            ["Why use `TypeOrmModule.forRootAsync` instead of `forRoot`?", "`forRoot` needs options at import time, so you would read `process.env` before config is loaded or validated. **`forRootAsync`** lets a factory **inject `ConfigService`** (or a config namespace) and build the options after config is ready."],
            ["TypeORM vs Prisma in a Nest project?", "**TypeORM** fits Nest's decorator style: entity classes, repositories injected via `@InjectRepository`, and it supports Active Record or Data Mapper. **Prisma** uses a schema file and a generated client with excellent type safety and simple migrations; you wrap it in a `PrismaService`. I lean to Prisma for type safety and DX, TypeORM when the team wants entity classes or already uses it."],
            ["How do you run several writes in one transaction with TypeORM?", "Use `dataSource.transaction(async manager => { ... })` and do every write through that **manager**, or use a `QueryRunner` for manual `startTransaction`, `commitTransaction` and `rollbackTransaction`. If any step throws, the transaction rolls back. Libraries like `typeorm-transactional` use AsyncLocalStorage to avoid passing the manager around."]
          ]
        },
        {
          id: "testing", t: "Testing: unit and e2e", level: "mid",
          tldr: "`Test.createTestingModule` builds a mini DI container where you swap real providers for mocks; e2e tests boot the app and hit it with supertest.",
          points: [
            "**Unit test**: `Test.createTestingModule({ providers: [UsersService, { provide: getRepositoryToken(User), useValue: repoMock }] }).compile()`, then `moduleRef.get(UsersService)`.",
            "**Overrides**: `.overrideProvider(X).useValue(mock)`, `.overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })`, also `overrideInterceptor`, `overridePipe`, `overrideFilter` and `overrideModule`.",
            "`useMocker(token => ...)` auto-mocks every missing dependency, which keeps unit tests short.",
            "**e2e test**: import `AppModule`, `createNestApplication()`, apply the same global pipes as `main.ts`, `await app.init()`, then `request(app.getHttpServer()).get('/users').expect(200)`. Close with `app.close()`.",
            "Use `moduleRef.resolve()` (not `get()`) for request-scoped or transient providers.",
            "Generated projects use Jest; Nest 12 ESM projects default to **Vitest**. `@nestjs/testing` works with either."
          ],
          table: {
            head: ["", "Unit", "Integration", "e2e"],
            rows: [
              ["Scope", "One class", "Module + real DB (test container)", "Whole app over HTTP"],
              ["Dependencies", "Mocked", "Mostly real", "Real or overridden externals"],
              ["Tool", "`Test.createTestingModule`", "Same, with real `TypeOrmModule`", "`createNestApplication` + supertest"],
              ["Speed", "Milliseconds", "Seconds", "Seconds"]
            ]
          },
          code: [
            {
              title: "Unit test with a mocked repository",
              src: `describe('UsersService', () => {
  let service: UsersService;
  const repo = { findOneBy: jest.fn(), save: jest.fn() };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: repo },
        { provide: PasswordHasher, useValue: { hash: async (p: string) => 'hashed:' + p } },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('hashes the password before saving', async () => {
    repo.save.mockImplementation(async (u) => ({ id: 1, ...u }));
    const user = await service.create({ email: 'a@b.co', password: 'secret123' });
    expect(repo.save).toHaveBeenCalledWith({ email: 'a@b.co', passwordHash: 'hashed:secret123' });
    expect(user.id).toBe(1);
  });
});`
            },
            {
              title: "e2e test with supertest",
              src: `describe('Users (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService).useValue({ send: jest.fn() })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(() => app.close());

  it('POST /users rejects an invalid email', () =>
    request(app.getHttpServer())
      .post('/users')
      .send({ email: 'nope', password: 'secret123' })
      .expect(400));
});`
            }
          ],
          tips: [
            "Global pipes and filters set in `main.ts` are **not** applied in e2e tests automatically. Put setup in a shared `configureApp(app)` function, or register them as `APP_PIPE` / `APP_FILTER` providers.",
            "Mocking the repository token needs `getRepositoryToken(User)` (or `getModelToken` for Mongoose), not the entity class itself.",
            "`overrideGuard` cannot replace a guard registered with `APP_GUARD` + `useClass`. Register it as `useExisting: JwtAuthGuard` (with `JwtAuthGuard` also in providers) and override that class with `overrideProvider`."
          ],
          qa: [
            ["How do you unit test a service that depends on a repository?", "Build a testing module with the real service and a **mock** for its dependency: `{ provide: getRepositoryToken(User), useValue: mockRepo }`. Compile it, get the service with `moduleRef.get()`, and assert on the mock calls. No database, no HTTP, so it runs in milliseconds."],
            ["How do you write e2e tests in Nest?", "Create a testing module that imports `AppModule`, override external services (mail, payments) and maybe auth guards, call `createNestApplication()`, apply the same global setup as production, then `app.init()`. Use **supertest** against `app.getHttpServer()` to send real HTTP requests and assert status and body. Use a separate test DB or a container."],
            ["How do you test a guard or an interceptor on its own?", "Instantiate it directly with mocked dependencies (like a fake `Reflector`) and pass a hand-made **`ExecutionContext`** mock with `switchToHttp().getRequest()`, `getHandler()` and `getClass()`. For interceptors, give a `CallHandler` whose `handle()` returns `of(value)` and assert on the emitted value."]
          ]
        }
      ]
    },
    {
      g: "Architecture & scale",
      items: [
        {
          id: "microservices", t: "Microservices & transports", level: "adv",
          tldr: "`@nestjs/microservices` lets the same controllers and DI talk over TCP, Redis, NATS, MQTT, RabbitMQ, Kafka or gRPC instead of HTTP.",
          points: [
            "Start one with `NestFactory.createMicroservice(AppModule, { transport: Transport.RMQ, options })`, or add transports to an HTTP app (**hybrid app**) with `app.connectMicroservice()` + `app.startAllMicroservices()`.",
            "**Request-response**: `@MessagePattern('get_user')` on the server, `client.send(pattern, data)` on the client. `send` returns a **cold Observable**: nothing is sent until you subscribe (or `await firstValueFrom(...)`).",
            "**Event-based**: `@EventPattern('user_created')` on the server, `client.emit()` on the client. No reply is expected; many services can listen.",
            "Clients come from `ClientsModule.register([{ name: 'USERS', transport, options }])` and are injected with `@Inject('USERS') client: ClientProxy`.",
            "Use `@Payload()` and `@Ctx()` to read data and transport context (Kafka partition, RMQ channel for manual ack). Throw `RpcException` for errors.",
            "Guards, pipes, interceptors and filters all work, using `switchToRpc()` instead of `switchToHttp()`."
          ],
          table: {
            title: "Picking a transport",
            head: ["Transport", "Style", "Good for"],
            rows: [
              ["TCP", "Direct request-response", "Simple internal calls, no broker"],
              ["Redis / NATS", "Pub/sub broker", "Fast fan-out, lightweight messaging"],
              ["RabbitMQ", "Queues with acks", "Reliable work queues, retries, DLQs"],
              ["Kafka", "Partitioned log", "High-throughput event streams, replay"],
              ["gRPC", "Protobuf contracts, HTTP/2", "Typed, low-latency service-to-service calls"]
            ]
          },
          code: {
            title: "Hybrid app: HTTP + RabbitMQ consumer",
            src: `// main.ts
const app = await NestFactory.create(AppModule);
app.connectMicroservice<MicroserviceOptions>({
  transport: Transport.RMQ,
  options: { urls: [process.env.AMQP_URL!], queue: 'orders', noAck: false, queueOptions: { durable: true } },
});
await app.startAllMicroservices();
await app.listen(3000);

// orders.controller.ts
@Controller()
export class OrdersController {
  constructor(@Inject('BILLING') private readonly billing: ClientProxy) {}

  @MessagePattern('order.get')                      // request-response
  getOrder(@Payload() id: number) {
    return this.orders.findOne(id);
  }

  @EventPattern('order.placed')                     // fire-and-forget
  async onPlaced(@Payload() evt: OrderPlaced, @Ctx() ctx: RmqContext) {
    await this.orders.reserveStock(evt);
    ctx.getChannelRef().ack(ctx.getMessage());      // manual ack after success
  }

  async charge(orderId: number) {
    return firstValueFrom(this.billing.send('billing.charge', { orderId }).pipe(timeout(3000)));
  }
}`
          },
          tips: [
            "Forgetting to subscribe to `client.send()` is a classic bug: no message is ever sent. `emit()` sends right away.",
            "Message brokers deliver **at least once**. Make event handlers **idempotent** (dedupe by event id) and use acks plus dead-letter queues.",
            "Global pipes and interceptors set on the HTTP app do not apply to connected microservices unless you pass `{ inheritAppConfig: true }`."
          ],
          qa: [
            ["Difference between `@MessagePattern` and `@EventPattern`?", "**MessagePattern** is request-response: the client calls `send()`, waits, and gets the handler's return value. **EventPattern** is fire-and-forget: the client calls `emit()`, nobody replies, and several services can react. Use messages for queries that need an answer, and events for notifying that something happened."],
            ["What is a hybrid application?", "One Nest app that serves **HTTP and one or more microservice transports** at the same time, by calling `connectMicroservice()` and `startAllMicroservices()` on an HTTP app. Common for a service with a REST API that also consumes Kafka or RabbitMQ events."],
            ["How do you keep data consistent across microservices without distributed transactions?", "Use **sagas** with compensating actions and the **transactional outbox** pattern: write the business change and an outbox row in one local DB transaction, then publish from the outbox. Consumers must be **idempotent** because delivery is at least once. CQRS sagas in Nest or an orchestrator service can coordinate the steps."],
            ["How would you handle a slow or failing downstream service?", "Add a **timeout** on `client.send()` with RxJS `timeout`, a **retry** with backoff for safe operations, and a **circuit breaker** (for example opossum) to stop hammering a dead service. Return a clear 503 or a cached fallback, and expose health checks with `@nestjs/terminus`."]
          ]
        },
        {
          id: "graphql-websockets", t: "GraphQL & WebSocket gateways", level: "adv",
          tldr: "`@nestjs/graphql` maps resolvers to classes like controllers; `@WebSocketGateway` does the same for real-time events.",
          points: [
            "GraphQL drivers: Apollo or Mercurius (Fastify). **Code-first** builds the schema from TypeScript classes (`@ObjectType`, `@Field`, `autoSchemaFile`). **Schema-first** starts from `.graphql` files (`typePaths`) and generates TS types.",
            "Resolvers: `@Resolver(() => Cat)` with `@Query()`, `@Mutation()`, `@Subscription()`, `@ResolveField()` for nested fields, and `@Args()` for inputs (`@InputType` classes validated by `ValidationPipe`).",
            "**N+1 problem**: a `@ResolveField` that queries per parent row. Fix with **DataLoader** (batch and cache per request), usually created per request in the GraphQL context.",
            "Guards and interceptors work but need `GqlExecutionContext.create(ctx)` to get `req` and args.",
            "**Gateways**: `@WebSocketGateway({ namespace: 'chat', cors: true })`, `@SubscribeMessage('message')` handlers with `@MessageBody()` and `@ConnectedSocket()`, and `@WebSocketServer() server` for broadcasts. Platforms: socket.io (default) or `ws`.",
            "Hooks: `OnGatewayInit`, `OnGatewayConnection`, `OnGatewayDisconnect`. Throw `WsException` for errors. Scale socket.io across instances with the **Redis adapter**."
          ],
          table: {
            head: ["", "Code-first", "Schema-first"],
            rows: [
              ["Source of truth", "TypeScript classes", "`.graphql` SDL files"],
              ["Setup", "`autoSchemaFile: true`", "`typePaths: ['./**/*.graphql']`"],
              ["Pros", "One place for types and schema, refactor-safe", "Schema is a readable contract; good for API-first teams"],
              ["Cons", "Schema is generated, less visible", "Types and schema can drift without codegen"]
            ]
          },
          code: [
            {
              title: "Code-first resolver with DataLoader",
              src: `@ObjectType()
export class Post {
  @Field(() => ID) id!: string;
  @Field() title!: string;
  authorId!: string;                       // not exposed directly
}

@Resolver(() => Post)
export class PostsResolver {
  constructor(private readonly posts: PostsService) {}

  @Query(() => [Post])
  posts(@Args('first', { type: () => Int, defaultValue: 10 }) first: number) {
    return this.posts.latest(first);
  }

  @ResolveField(() => User)
  author(@Parent() post: Post, @Context('loaders') loaders: Loaders) {
    return loaders.userById.load(post.authorId);    // batched: 1 query per request
  }
}`
            },
            {
              title: "Chat gateway (socket.io)",
              src: `@WebSocketGateway({ namespace: 'chat', cors: { origin: '*' } })
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;

  handleConnection(client: Socket) {
    client.join('lobby');
  }

  @UseGuards(WsJwtGuard)
  @SubscribeMessage('message')
  onMessage(@MessageBody() dto: ChatMessageDto, @ConnectedSocket() client: Socket) {
    this.server.to('lobby').emit('message', { from: client.id, text: dto.text });
    return { event: 'ack', data: true };      // reply to the sender only
  }
}`
            }
          ],
          tips: [
            "Do not create a DataLoader as a singleton: its cache would leak data between users. Create loaders per request.",
            "Nest 12 made GraphiQL the default GraphQL IDE and dropped `subscriptions-transport-ws`; use `graphql-ws` for subscriptions.",
            "WebSocket auth usually reads a token from the handshake (`client.handshake.auth.token`) in `handleConnection` or a WS guard, not from cookies on every message."
          ],
          qa: [
            ["Code-first vs schema-first GraphQL in Nest?", "**Code-first**: you write TypeScript classes with `@ObjectType` and `@Field`, and Nest generates the SDL. Types and schema cannot drift. **Schema-first**: you write SDL files and Nest generates TS definitions. It suits teams that design the API contract first or share it with other teams. Both use the same resolver decorators."],
            ["What is the N+1 problem in GraphQL and how do you fix it in Nest?", "Fetching 50 posts and then their authors runs 1 query for posts plus **50 queries** for authors, one per `@ResolveField` call. Fix it with **DataLoader**: collect all author ids in one tick and load them in a single `WHERE id IN (...)` query, with a per-request cache. Create loaders per request, for example in the GraphQL context factory."],
            ["How do you scale WebSocket gateways across several instances?", "Each instance only knows its own sockets, so a broadcast on instance A misses clients on B. Use the socket.io **Redis adapter** (a custom `IoAdapter` with `createAdapter(pub, sub)`) so events go through Redis pub/sub to all instances. You also need sticky sessions at the load balancer if long-polling is enabled."]
          ]
        },
        {
          id: "cqrs", t: "CQRS with @nestjs/cqrs", level: "adv",
          tldr: "Separate writes (commands) from reads (queries), and react to changes with events. Nest provides CommandBus, QueryBus, EventBus and sagas.",
          points: [
            "**Command**: intent to change state (`PlaceOrderCommand`). Exactly **one** `@CommandHandler` executes it via `commandBus.execute()`.",
            "**Query**: read request (`GetOrderQuery`). One `@QueryHandler`; it can read from a separate, denormalised read model.",
            "**Event**: something that happened (`OrderPlacedEvent`). **Zero or many** `@EventsHandler`s react via `eventBus.publish()`.",
            "**Sagas**: `@Saga()` methods take the event stream (Observable) and return new commands, which is good for multi-step workflows.",
            "`AggregateRoot` collects events with `apply()`; after `publisher.mergeObjectContext(aggregate)`, calling `commit()` publishes them.",
            "Use it when reads and writes have very different shapes or loads, or with event sourcing. For simple CRUD it adds ceremony without benefit."
          ],
          code: [
            {
              title: "Command handler publishing an event",
              src: `export class PlaceOrderCommand {
  constructor(readonly userId: string, readonly items: OrderItem[]) {}
}

@CommandHandler(PlaceOrderCommand)
export class PlaceOrderHandler implements ICommandHandler<PlaceOrderCommand> {
  constructor(private readonly repo: OrdersRepository, private readonly publisher: EventPublisher) {}

  async execute({ userId, items }: PlaceOrderCommand) {
    const order = this.publisher.mergeObjectContext(Order.place(userId, items)); // apply(new OrderPlacedEvent(...))
    await this.repo.save(order);
    order.commit();                        // publishes the collected events
    return order.id;
  }
}

@EventsHandler(OrderPlacedEvent)
export class SendConfirmationHandler implements IEventHandler<OrderPlacedEvent> {
  handle(e: OrderPlacedEvent) { /* send email */ }
}

// controller: return this.commandBus.execute(new PlaceOrderCommand(user.id, dto.items));`
            },
            {
              title: "Model: one handler per command, many per event",
              src: `export {};
type Ctor<T> = new (...args: any[]) => T;

class CommandBus {
  private handlers = new Map<Function, (cmd: any) => Promise<unknown>>();
  register<C>(type: Ctor<C>, h: (cmd: C) => Promise<unknown>) { this.handlers.set(type, h); }
  execute(cmd: object) {
    const h = this.handlers.get(cmd.constructor);       // exactly ONE handler per command
    if (!h) throw new Error(\`No handler for \${cmd.constructor.name}\`);
    return h(cmd);
  }
}
class EventBus {
  private subs = new Map<Function, ((e: any) => void)[]>();
  on<E>(type: Ctor<E>, h: (e: E) => void) { this.subs.set(type, [...(this.subs.get(type) ?? []), h]); }
  publish(e: object) { (this.subs.get(e.constructor) ?? []).forEach(h => h(e)); }  // 0..n handlers
}

class PlaceOrderCommand { constructor(readonly userId: string, readonly items: string[]) {} }
class OrderPlacedEvent { constructor(readonly orderId: number, readonly userId: string) {} }
class GetOrderQuery { constructor(readonly orderId: number) {} }

const commands = new CommandBus();
const queries = new CommandBus();                       // QueryBus has the same shape
const events = new EventBus();
const writeDb = new Map<number, { userId: string; items: string[] }>();
const readModel = new Map<number, string>();            // denormalised view for reads
let nextId = 100;

commands.register(PlaceOrderCommand, async cmd => {
  const id = ++nextId;
  writeDb.set(id, { userId: cmd.userId, items: cmd.items });
  events.publish(new OrderPlacedEvent(id, cmd.userId));
  return id;
});
events.on(OrderPlacedEvent, e => readModel.set(e.orderId, \`order \${e.orderId} for \${e.userId}\`));
events.on(OrderPlacedEvent, e => console.log(\`email sent to \${e.userId}\`));
queries.register(GetOrderQuery, async q => readModel.get(q.orderId) ?? 'not found');

(async () => {
  const id = await commands.execute(new PlaceOrderCommand('u1', ['book']));
  console.log('command returned', id);
  console.log(await queries.execute(new GetOrderQuery(101)));
  try { await commands.execute(new GetOrderQuery(1)); } catch (e) { console.log((e as Error).message); }
})();`,
              out: `email sent to u1
command returned 101
order 101 for u1
No handler for GetOrderQuery`
            }
          ],
          tips: [
            "Event handlers run **asynchronously** and their errors do not reach the command caller. Log them or route them to an unhandled-exceptions stream.",
            "The in-memory EventBus is not durable. If the process dies, events are lost; use an outbox or a broker for cross-service events."
          ],
          qa: [
            ["What is CQRS and when would you use it in Nest?", "**Command Query Responsibility Segregation** splits writes (commands) and reads (queries) into separate models and handlers. In Nest, `@nestjs/cqrs` gives a CommandBus, QueryBus and EventBus. I use it for complex domains where writes enforce business rules and reads need fast, denormalised views, or with event sourcing. For CRUD services it is overkill."],
            ["Difference between a command and an event?", "A **command** is an instruction (`PlaceOrder`) sent to exactly one handler, which may reject it. An **event** is a fact in the past tense (`OrderPlaced`) that cannot be rejected, and any number of handlers can react. Commands are named in the imperative, events in the past tense."],
            ["What is a saga in @nestjs/cqrs?", "A **saga** is a method decorated with `@Saga()` that receives the stream of events as an Observable and returns a stream of **commands**. Example: on `OrderPlaced`, emit `ReserveStock`; on `StockReserved`, emit `ChargePayment`. It coordinates multi-step processes without handlers calling each other directly."]
          ]
        },
        {
          id: "adapters-lifecycle", t: "Express vs Fastify, lifecycle hooks & production", level: "adv",
          tldr: "Swap the HTTP adapter for speed, use lifecycle hooks for startup and graceful shutdown, and know the production checklist.",
          points: [
            "**Fastify**: `NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter())`. Higher throughput and built-in schema-based serialization; Express has the larger middleware ecosystem.",
            "On Fastify, Express-only middleware (for example some passport or multer setups) needs Fastify equivalents (`@fastify/helmet`, `@fastify/multipart`). Listen on `'0.0.0.0'` inside containers.",
            "Startup hooks, in order: `onModuleInit` (per module, after its dependencies are resolved) → `onApplicationBootstrap` (all modules ready).",
            "Shutdown hooks: `onModuleDestroy` → `beforeApplicationShutdown` → `onApplicationShutdown`. They only run on SIGTERM if you call `app.enableShutdownHooks()`.",
            "Production basics: `helmet`, CORS, rate limiting with `@nestjs/throttler`, health checks with `@nestjs/terminus`, structured logs, OpenAPI with `@nestjs/swagger`, and run behind a process manager or orchestrator.",
            "CPU-heavy work blocks the single event loop. Offload it to queues (`@nestjs/bullmq`) or worker threads."
          ],
          table: {
            head: ["", "Express adapter", "Fastify adapter"],
            rows: [
              ["Default", "Yes (Express 5 since Nest 11)", "Opt-in `@nestjs/platform-fastify`"],
              ["Performance", "Good", "Higher throughput, lower overhead"],
              ["Ecosystem", "Huge middleware ecosystem", "Plugins; fewer Express-style middlewares"],
              ["Request object", "Express `req` / `res`", "Fastify request / reply (middleware gets raw Node req/res)"],
              ["GraphQL driver", "Apollo", "Apollo or Mercurius"]
            ]
          },
          code: {
            title: "Fastify bootstrap + graceful shutdown",
            src: `async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: true }),
  );
  await app.register(helmet);                    // @fastify/helmet
  app.enableShutdownHooks();                     // SIGTERM → lifecycle hooks
  await app.listen(3000, '0.0.0.0');
}

@Injectable()
export class QueueWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  onApplicationBootstrap() { this.startPolling(); }
  async onApplicationShutdown(signal?: string) {
    await this.stopPollingAndDrain();            // finish in-flight jobs
  }
}`
          },
          tips: [
            "If you used `@Req() req: Request` from express types across controllers, moving to Fastify needs code changes. Prefer param decorators (`@Body`, `@Headers`) to stay adapter-neutral.",
            "`enableShutdownHooks()` adds signal listeners, which use some memory per app. That matters in tests that start many apps, so enable it only in `main.ts`."
          ],
          qa: [
            ["Express vs Fastify adapter: how do you choose?", "**Express** is the default, with the biggest middleware ecosystem and the most tutorials. **Fastify** gives better throughput and lower overhead with schema-based serialization. If raw performance matters and you do not depend on Express-only middleware, use Fastify. Controllers stay the same as long as you avoid adapter-specific `req`/`res` code."],
            ["What lifecycle hooks does Nest provide, and in what order?", "On startup: **`onModuleInit`** for each module once its providers are resolved, then **`onApplicationBootstrap`** once everything is initialised, before listening. On shutdown: **`onModuleDestroy`**, **`beforeApplicationShutdown`**, then **`onApplicationShutdown`** after connections are closed. Shutdown hooks need `app.enableShutdownHooks()`."],
            ["How do you make a Nest service shut down gracefully in Kubernetes?", "Call `app.enableShutdownHooks()` so SIGTERM triggers the hooks. Fail the **readiness** probe first (Terminus) so no new traffic arrives, then stop consumers, let in-flight requests finish, and close DB pools in `onModuleDestroy` or `onApplicationShutdown`. Keep the pod's termination grace period longer than that drain time."]
          ]
        }
      ]
    }
  ]
});
