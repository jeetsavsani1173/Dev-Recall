/* Dev Recall — Spring Boot interview cheat sheet.
   Sources consulted: Spring Framework reference (docs.spring.io: core container, AOP, transactions, Web MVC,
   WebFlux), Spring Boot reference and the Spring Boot 3.x / 4.0 release notes and migration guide, Spring
   Security reference (architecture, OAuth2 resource server, 7.0 migration), Baeldung guides, and common
   question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Spring code cannot run
   here, so Spring snippets have no `out`; the plain-Java snippets with `out` model the same ideas and are
   executed by tools/check.mjs, which checks that they print exactly that output. */
DR.register({
  id: "spring-boot",
  module: "backend",
  title: "Spring Boot",
  sub: "IoC/DI, beans, auto-configuration, REST, AOP, transactions, Security, testing",
  lang: "java",
  intro: "Spring Boot rounds usually start with the **container**: IoC, dependency injection, bean scopes and lifecycle. Then they move to **what Boot adds**: auto-configuration, starters and externalized config. Then come the parts you use daily: REST controllers, validation, error handling, `@Transactional` and Security. Senior rounds dig into **proxies** (why self-invocation breaks `@Transactional`), circular dependencies, testing slices and what changed in Boot 3 and 4. Spring itself can't run on this page, so small plain-Java programs show how the machinery works inside. Read the 15-minute revision first, then use **Quiz** mode.",
  quick: [
    "**Spring Framework** gives you the IoC container, DI, AOP, transactions and MVC. **Spring Boot** adds auto-configuration, starters, an embedded server and production features (Actuator) on top.",
    "**IoC**: the container creates objects and wires them; your code does not call `new` on its dependencies. **DI** is how it does that: constructor (preferred), setter or field injection.",
    "`ApplicationContext` is a `BeanFactory` plus events, i18n, resource loading, `Environment` and automatic post-processor registration. It creates singletons **eagerly** at startup.",
    "Scopes: `singleton` (default, one per container), `prototype` (new on each lookup, no destroy callback), and web scopes `request`, `session`, `application`, `websocket`.",
    "Lifecycle: constructor → inject → `Aware` callbacks → `BeanPostProcessor` before → `@PostConstruct` → `afterPropertiesSet` → init-method → `BeanPostProcessor` after (**proxies made here**) → … → `@PreDestroy`.",
    "`@Service`, `@Repository`, `@Controller` are all `@Component`. `@Repository` adds **exception translation** to `DataAccessException`; `@RestController` = `@Controller` + `@ResponseBody`.",
    "`@Configuration` classes are CGLIB-proxied, so calling one `@Bean` method from another returns the **same singleton**. `proxyBeanMethods = false` turns that off (lite mode).",
    "Two beans of one type → `NoUniqueBeanDefinitionException`. Fix with `@Primary` (default choice) or `@Qualifier` (exact choice at the injection point).",
    "Circular references are **banned by default since Boot 2.6**. Constructor cycles can never be solved; redesign, or as a last resort use `@Lazy` or setter injection.",
    "`@SpringBootApplication` = `@SpringBootConfiguration` + `@EnableAutoConfiguration` + `@ComponentScan`. Auto-config classes are listed in `META-INF/spring/...AutoConfiguration.imports` and guarded by `@ConditionalOn...`.",
    "Auto-config **backs off** with `@ConditionalOnMissingBean`: define your own bean and Boot's default disappears. Run with `--debug` to see the conditions report.",
    "Config precedence (high → low): command-line args, Java system properties, OS env vars, profile-specific files, `application.properties|yml`. Bind groups with `@ConfigurationProperties`.",
    "Spring AOP is **proxy-based**: JDK dynamic proxy (interfaces) or CGLIB (subclass, Boot's default). A call to `this.method()` skips the proxy, so `@Transactional`, `@Async` and `@Cacheable` silently do nothing.",
    "`@Transactional` rolls back on **unchecked exceptions and errors only** by default. Default propagation is `REQUIRED`. `REQUIRES_NEW` suspends the outer transaction.",
    "Security: `DelegatingFilterProxy` → `FilterChainProxy` → first matching `SecurityFilterChain` bean. Use the lambda DSL (required in Security 7); JWT APIs use `oauth2ResourceServer(o -> o.jwt(...))`.",
    "Boot 3: Java 17, `javax` → `jakarta`, native images, `ProblemDetail`; 3.2 added virtual threads (`spring.threads.virtual.enabled`). Boot 4 (Nov 2025): Framework 7, Jakarta EE 11, Jackson 3, modular starters, `@MockBean` removed."
  ],
  groups: [
    {
      g: "Core container: IoC, DI & beans",
      items: [
        {
          id: "spring-vs-boot", t: "Spring vs Spring Boot & starters", level: "basic",
          tldr: "Spring is the framework; Boot is an opinionated layer that configures Spring for you and runs it as a self-contained jar.",
          points: [
            "**Spring Framework** gives you the building blocks: the IoC container, AOP, transactions, data access, Spring MVC and WebFlux. You still choose and wire everything yourself.",
            "**Spring Boot** adds **auto-configuration** (sensible beans based on the classpath), **starters** (curated dependency sets), an **embedded server** (Tomcat by default), externalized config and **Actuator**.",
            "A Boot app is a plain `main` method that calls `SpringApplication.run(...)`. You build an executable “fat” jar and run it with `java -jar`; no external app server is needed.",
            "A **starter** is a dependency-only module, for example `spring-boot-starter-data-jpa`. It pulls in the libraries and the matching auto-configuration. Versions come from Boot's **dependency management** (BOM or parent POM), so you rarely write version numbers.",
            "Boot 4 split Boot into smaller modules. `spring-boot-starter-web` became `spring-boot-starter-webmvc` (the old name is deprecated), and most technologies now have a matching `-test` starter."
          ],
          table: {
            title: "Spring Framework vs Spring Boot",
            head: ["Concern", "Plain Spring", "Spring Boot"],
            rows: [
              ["Configuration", "You declare every bean (Java config or XML)", "Auto-configured; you override only what differs"],
              ["Dependencies", "Pick compatible versions yourself", "Starters + managed versions (BOM)"],
              ["Server", "Deploy a WAR to Tomcat or another server", "Embedded Tomcat/Jetty, runnable jar"],
              ["Config values", "`@PropertySource`, manual setup", "`application.yml`, profiles, env vars, `@ConfigurationProperties`"],
              ["Production ops", "Build it yourself", "Actuator: health, metrics, info, loggers"]
            ]
          },
          code: {
            title: "A complete Boot application entry point",
            src: `@SpringBootApplication          // config + auto-config + component scan
public class ShopApplication {
    public static void main(String[] args) {
        SpringApplication.run(ShopApplication.class, args);
    }
}

// Maven (Boot 4 names):
//   spring-boot-starter-webmvc       -> Spring MVC + Jackson + embedded Tomcat
//   spring-boot-starter-data-jpa     -> Hibernate + Spring Data JPA + HikariCP
//   spring-boot-starter-validation   -> Hibernate Validator (Bean Validation)
//   spring-boot-starter-actuator     -> /actuator/health, metrics, ...`
          },
          tips: [
            "Put the main class in a **root package** (e.g. `com.acme.shop`). Component scan starts from its package, so classes in sibling packages are not found.",
            "Validation is **not** included in the web starter (it was removed in Boot 2.3). Add `spring-boot-starter-validation` or `@Valid` silently does nothing."
          ],
          qa: [
            ["What is the difference between Spring and Spring Boot?", "**Spring Framework** is the core: IoC container, DI, AOP, transactions, MVC. You assemble and configure it.\n**Spring Boot** sits on top and removes the setup work: **auto-configuration** creates beans based on what is on the classpath, **starters** give tested dependency sets, an **embedded server** lets you run a jar, and **Actuator** adds health and metrics. Boot does not replace Spring; every Boot app is a Spring app."],
            ["What is a Spring Boot starter?", "A **starter** is a dependency descriptor with almost no code. For example, `spring-boot-starter-data-jpa` brings Hibernate, Spring Data JPA, a connection pool and the JPA auto-configuration. Versions come from Boot's dependency management, so all the libraries are known to work together."],
            ["How does a Boot app run without an external Tomcat?", "The web starter includes an **embedded servlet container**. At startup, Boot's auto-configuration creates a web server factory, starts Tomcat inside the same JVM and registers the `DispatcherServlet`. The build plugin packages everything into an executable fat jar, so `java -jar app.jar` is enough."]
          ]
        },
        {
          id: "ioc-di", t: "IoC & dependency injection (constructor vs setter vs field)", level: "basic",
          tldr: "The container builds your objects and hands them their dependencies; prefer constructor injection.",
          points: [
            "**Inversion of Control**: objects do not create or look up their own dependencies. A container does it and passes them in. Your class only declares what it needs.",
            "**Dependency Injection** is the main IoC technique. Spring supports **constructor**, **setter** and **field** injection.",
            "**Constructor injection** is the recommended default. Dependencies can be `final`, the object is never half-built, required deps are obvious, and tests can just call `new`.",
            "Since Spring 4.3, a class with a **single constructor** does not need `@Autowired` on it.",
            "**Setter injection** fits optional or re-configurable dependencies. **Field injection** (`@Autowired` on a private field) is short but hides dependencies, blocks `final` and needs reflection or Spring in tests."
          ],
          table: {
            title: "Injection styles",
            head: ["Style", "Pros", "Cons", "Use for"],
            rows: [
              ["Constructor", "`final`, immutable, testable, fails fast", "Long constructors when a class does too much", "Required dependencies (default)"],
              ["Setter", "Optional deps, can change later", "Object may be used before it is fully set", "Optional or circular-legacy cases"],
              ["Field", "Least code", "Hidden deps, no `final`, hard to unit test", "Test classes only, ideally"]
            ]
          },
          code: [
            {
              title: "A toy IoC container (plain Java, runnable)",
              src: `import java.lang.reflect.Constructor;
import java.util.HashMap;
import java.util.Map;

public class Main {
    interface PaymentGateway { String charge(int cents); }

    static class StripeGateway implements PaymentGateway {
        public String charge(int cents) { return "stripe charged " + cents; }
    }

    static class OrderService {
        private final PaymentGateway gateway;          // final: set once, never null
        OrderService(PaymentGateway gateway) { this.gateway = gateway; }
        String checkout(int cents) { return gateway.charge(cents); }
    }

    // Toy IoC container: one instance per type, wired by constructor parameter types.
    static class Container {
        private final Map<Class<?>, Class<?>> bindings = new HashMap<>();
        private final Map<Class<?>, Object> singletons = new HashMap<>();

        <T> void bind(Class<T> type, Class<? extends T> impl) { bindings.put(type, impl); }

        <T> T getBean(Class<T> type) throws Exception {
            Object existing = singletons.get(type);
            if (existing != null) return type.cast(existing);
            Class<?> impl = bindings.getOrDefault(type, type);
            Constructor<?> ctor = impl.getDeclaredConstructors()[0];
            Object[] deps = new Object[ctor.getParameterCount()];
            for (int i = 0; i < deps.length; i++) deps[i] = getBean(ctor.getParameterTypes()[i]);
            Object bean = ctor.newInstance(deps);
            System.out.println("created " + impl.getSimpleName());
            singletons.put(type, bean);
            return type.cast(bean);
        }
    }

    public static void main(String[] args) throws Exception {
        Container ctx = new Container();
        ctx.bind(PaymentGateway.class, StripeGateway.class);
        OrderService orders = ctx.getBean(OrderService.class);
        System.out.println(orders.checkout(500));
        System.out.println("same instance: " + (orders == ctx.getBean(OrderService.class)));

        // Unit test: no container needed, just pass a fake.
        OrderService underTest = new OrderService(cents -> "fake charge " + cents);
        System.out.println(underTest.checkout(1));
    }
}`,
              out: `created StripeGateway
created OrderService
stripe charged 500
same instance: true
fake charge 1`
            },
            {
              title: "The three styles in Spring",
              src: `@Service
public class OrderService {                    // constructor injection (preferred)
    private final PaymentGateway gateway;
    private final OrderRepository repo;

    public OrderService(PaymentGateway gateway, OrderRepository repo) {   // no @Autowired needed
        this.gateway = gateway;
        this.repo = repo;
    }
}

@Service
class ReportService {
    private Clock clock = Clock.systemUTC();

    @Autowired(required = false)                // setter injection: optional dependency
    void setClock(Clock clock) { this.clock = clock; }
}

@Service
class LegacyService {
    @Autowired private OrderRepository repo;    // field injection: avoid in production code
}`
            }
          ],
          tips: [
            "A constructor with 7+ dependencies is a design smell. Split the class instead of switching to field injection to hide it.",
            "With Lombok, `@RequiredArgsConstructor` plus `private final` fields gives constructor injection with no boilerplate."
          ],
          qa: [
            ["What is IoC and what is DI?", "**Inversion of Control** means the framework, not your code, controls object creation and wiring. **Dependency Injection** is how Spring does it: a class declares its dependencies (usually as constructor parameters) and the container supplies them.\nThe benefit is **loose coupling**. The class depends on an interface, and you can swap the implementation (real, mock, another vendor) without changing it."],
            ["Why is constructor injection preferred over field injection?", "With **constructor injection** the dependencies are `final`, the object can't exist without them, and they are visible in the signature. A unit test simply calls `new OrderService(fakeGateway)`.\n**Field injection** hides dependencies, can't use `final`, and needs reflection or a Spring context in tests. It also makes it easy to keep adding dependencies until the class is too big."],
            ["When would you use setter injection?", "For **optional** dependencies that have a sensible default, or values that may be re-configured after creation. Mark it `@Autowired(required = false)` or inject an `ObjectProvider<T>` and call `getIfAvailable()`."]
          ]
        },
        {
          id: "context-vs-beanfactory", t: "ApplicationContext vs BeanFactory", level: "mid",
          tldr: "`BeanFactory` is the basic DI container; `ApplicationContext` extends it with everything a real application needs.",
          points: [
            "`BeanFactory` is the root interface: `getBean`, bean definitions, scopes, DI. It creates beans **lazily**, on first request.",
            "`ApplicationContext` **extends** `BeanFactory` and adds: event publishing (`ApplicationEventPublisher`), i18n (`MessageSource`), resource loading, the `Environment` (profiles and properties) and **automatic registration** of `BeanPostProcessor` and `BeanFactoryPostProcessor` beans.",
            "An `ApplicationContext` pre-instantiates all non-lazy **singletons at startup**, so wiring errors fail fast at boot instead of on the first request.",
            "Boot picks the implementation from the app type: `AnnotationConfigServletWebServerApplicationContext` for MVC, a reactive variant for WebFlux, and a plain annotation context for non-web apps.",
            "In practice you always use `ApplicationContext`. Using a raw `BeanFactory` would mean annotations like `@Autowired` and `@PostConstruct` don't work unless you register their post-processors yourself."
          ],
          table: {
            head: ["Feature", "BeanFactory", "ApplicationContext"],
            rows: [
              ["DI and bean lifecycle", "Yes", "Yes"],
              ["Singleton creation", "Lazy (on first `getBean`)", "Eager at startup (unless `@Lazy`)"],
              ["BeanPostProcessor registration", "Manual", "Automatic"],
              ["Events, i18n, resources, Environment", "No", "Yes"],
              ["Typical use", "Framework internals, very low memory", "Every real application"]
            ]
          },
          code: {
            title: "Using a context directly (outside Boot)",
            src: `try (var ctx = new AnnotationConfigApplicationContext(AppConfig.class)) {
    OrderService orders = ctx.getBean(OrderService.class);   // by type
    String port = ctx.getEnvironment().getProperty("server.port", "8080");
    ctx.publishEvent(new OrderPlaced("A1"));                 // ApplicationEventPublisher
}   // close() runs @PreDestroy callbacks on singletons

@Component
class Mailer {
    @EventListener
    void on(OrderPlaced e) { /* send confirmation */ }
}`
          },
          tips: [
            "Avoid calling `getBean` from business code (service locator). Inject what you need; use `ObjectProvider<T>` for lazy or optional lookups.",
            "`spring.main.lazy-initialization=true` makes all beans lazy. Startup is faster, but configuration errors appear only at runtime."
          ],
          qa: [
            ["Difference between `BeanFactory` and `ApplicationContext`?", "`BeanFactory` is the minimal container: bean definitions, DI and **lazy** creation. `ApplicationContext` **extends** it and adds events, i18n, resource loading, the `Environment`, and automatic `BeanPostProcessor` registration. It also creates singletons **eagerly**, so errors show up at startup. Real apps always use `ApplicationContext`."],
            ["How do you get the `ApplicationContext` inside a bean?", "Inject it like any other dependency (constructor parameter of type `ApplicationContext`), or implement `ApplicationContextAware`. But needing it usually means you are doing a service-locator lookup; inject the specific bean or an `ObjectProvider` instead."],
            ["What are Spring application events used for?", "To **decouple** components inside one app. A service calls `publishEvent(new OrderPlaced(id))` and listeners annotated with `@EventListener` react. They run synchronously in the same thread by default. Use `@TransactionalEventListener` to run only after the transaction commits, and `@Async` to run in the background."]
          ]
        },
        {
          id: "stereotypes-config", t: "Stereotypes, @Configuration & @Bean", level: "basic",
          tldr: "Annotate your own classes with `@Component` and friends; use `@Bean` methods for third-party objects or custom construction logic.",
          points: [
            "`@Component` marks a class for **component scanning**. `@Service`, `@Repository`, `@Controller` and `@RestController` are specialisations that also document the layer.",
            "`@Repository` adds **persistence exception translation**: vendor exceptions such as `SQLException` are turned into Spring's `DataAccessException` hierarchy.",
            "`@Controller` makes a class a Spring MVC handler; `@RestController` adds `@ResponseBody`, so return values are written to the body (usually as JSON).",
            "`@Bean` methods inside a `@Configuration` class create beans you can't annotate (library classes) or that need custom setup. The method name becomes the bean name.",
            "**Full mode**: `@Configuration` classes are CGLIB-subclassed, so a `@Bean` method calling another `@Bean` method gets the **existing singleton**. **Lite mode** (`proxyBeanMethods = false`, or `@Bean` inside a `@Component`) makes those plain Java calls, which create new objects."
          ],
          table: {
            head: ["Annotation", "Layer", "Extra behaviour"],
            rows: [
              ["`@Component`", "Any", "Detected by component scan"],
              ["`@Service`", "Business logic", "None (naming only)"],
              ["`@Repository`", "Data access", "Exception translation to `DataAccessException`"],
              ["`@Controller`", "Web (views)", "Handler methods; return a view name"],
              ["`@RestController`", "Web (APIs)", "`@Controller` + `@ResponseBody`"],
              ["`@Configuration`", "Config", "Holds `@Bean` methods; proxied in full mode"]
            ]
          },
          code: [
            {
              title: "Full vs lite @Configuration, modelled in plain Java (runnable)",
              src: `import java.util.HashMap;
import java.util.Map;

public class Main {
    static int pools = 0;
    static class DataSource { final int id = ++pools; }
    static class Repo { final DataSource ds; Repo(DataSource ds) { this.ds = ds; } }

    // Your @Configuration class: @Bean methods call each other.
    static class AppConfig {
        DataSource dataSource() { return new DataSource(); }
        Repo userRepo()  { return new Repo(dataSource()); }
        Repo orderRepo() { return new Repo(dataSource()); }
    }

    // Roughly what the CGLIB subclass does in "full" mode (proxyBeanMethods = true).
    static class AppConfig$$SpringCGLIB extends AppConfig {
        private final Map<String, Object> beans = new HashMap<>();
        @Override DataSource dataSource() {
            return (DataSource) beans.computeIfAbsent("dataSource", k -> super.dataSource());
        }
    }

    static void show(String label, AppConfig cfg) {
        Repo users = cfg.userRepo(), orders = cfg.orderRepo();
        System.out.println(label + ": users pool #" + users.ds.id + ", orders pool #" + orders.ds.id
            + ", shared=" + (users.ds == orders.ds));
    }

    public static void main(String[] args) {
        show("lite (plain calls)", new AppConfig());
        show("full (proxied)    ", new AppConfig$$SpringCGLIB());
    }
}`,
              out: `lite (plain calls): users pool #1, orders pool #2, shared=false
full (proxied)    : users pool #3, orders pool #3, shared=true`
            },
            {
              title: "@Bean in Spring",
              src: `@Configuration                        // proxyBeanMethods = true by default
public class ClientConfig {

    @Bean
    RestClient paymentsClient(RestClient.Builder builder,
                              @Value("\${payments.base-url}") String baseUrl) {
        return builder.baseUrl(baseUrl).build();
    }

    @Bean(destroyMethod = "shutdown")
    ExecutorService reportPool() {
        return Executors.newFixedThreadPool(4);
    }
}`
            }
          ],
          tips: [
            "Prefer `@Bean` method **parameters** for dependencies over calling other `@Bean` methods. That works the same in full and lite mode.",
            "Boot's own auto-configuration classes use `proxyBeanMethods = false` because skipping the CGLIB subclass is faster and works better with native images."
          ],
          qa: [
            ["Difference between `@Component`, `@Service`, `@Repository` and `@Controller`?", "All four register a bean through **component scanning**. `@Service` only signals business logic. `@Repository` also enables **exception translation** into `DataAccessException`. `@Controller` makes the class an MVC request handler. Using the right one documents intent and lets aspects target a layer."],
            ["Difference between `@Component` and `@Bean`?", "`@Component` goes on **your own class**; Spring finds it by scanning and calls the constructor. `@Bean` goes on a **method** in a configuration class; you write the creation code yourself. Use `@Bean` for third-party classes, conditional or complex construction, or several beans of the same type with different settings."],
            ["Why is a `@Configuration` class proxied?", "So that **inter-bean method calls** respect singleton scope. If `userRepo()` calls `dataSource()`, the CGLIB subclass intercepts the call and returns the existing `DataSource` bean instead of creating a second pool. With `proxyBeanMethods = false` there is no proxy and each call makes a new object."]
          ]
        },
        {
          id: "autowiring", t: "@Autowired, @Qualifier & @Primary", level: "basic",
          tldr: "Spring injects by type; when several beans match, `@Primary` picks a default and `@Qualifier` picks exactly.",
          points: [
            "`@Autowired` resolves by **type**. No match → `NoSuchBeanDefinitionException`. More than one match → `NoUniqueBeanDefinitionException`.",
            "`@Primary` marks the **default** candidate when several beans share a type. `@Qualifier(\"name\")` at the injection point picks a **specific** bean and overrides `@Primary`.",
            "If still ambiguous, Spring falls back to matching the **parameter or field name** against bean names.",
            "Inject **all** implementations with `List<PaymentGateway>` (ordered by `@Order`) or `Map<String, PaymentGateway>` (keyed by bean name). This is the usual way to build a strategy pattern.",
            "Optional dependencies: `Optional<T>`, `@Autowired(required = false)`, or `ObjectProvider<T>` (lazy, also handles prototype lookups)."
          ],
          code: {
            title: "Resolving several candidates",
            src: `interface PaymentGateway { String id(); }

@Component @Primary
class StripeGateway implements PaymentGateway { public String id() { return "stripe"; } }

@Component("paypal")
class PaypalGateway implements PaymentGateway { public String id() { return "paypal"; } }

@Service
class CheckoutService {
    CheckoutService(PaymentGateway defaultGateway,                     // -> Stripe (@Primary)
                    @Qualifier("paypal") PaymentGateway paypal,        // -> exactly PayPal
                    Map<String, PaymentGateway> all,                   // {stripeGateway=.., paypal=..}
                    ObjectProvider<FraudChecker> fraud) {              // optional / lazy
        fraud.ifAvailable(f -> f.enable());
    }
}`
          },
          tips: [
            "Custom qualifier annotations (an annotation meta-annotated with `@Qualifier`) are safer than string names because typos fail at compile time.",
            "`@Resource` (Jakarta) injects **by name** first, while `@Autowired` injects **by type** first."
          ],
          qa: [
            ["How does Spring resolve which bean to inject?", "First **by type**. If exactly one bean matches, done. If several match, it checks `@Qualifier` at the injection point, then `@Primary` on the candidates, then `@Priority`, and finally the **parameter/field name** against bean names. If it is still ambiguous, startup fails with `NoUniqueBeanDefinitionException`."],
            ["Difference between `@Primary` and `@Qualifier`?", "`@Primary` is set on the **bean** and says “use me by default”. `@Qualifier` is set at the **injection point** and says “I want exactly this one”. When both apply, `@Qualifier` wins. Use `@Primary` for a sensible default and `@Qualifier` for the exceptions."],
            ["How would you implement a strategy pattern with Spring?", "Make every strategy a bean that implements one interface, then inject `Map<String, Strategy>` (keyed by bean name) or `List<Strategy>`. Pick at runtime: `strategies.get(type)`. Adding a new strategy is then just a new `@Component`, with no `switch` to edit (**open/closed principle**)."]
          ]
        },
        {
          id: "bean-scopes", t: "Bean scopes", level: "mid",
          tldr: "Singleton is the default: one shared instance per container. Choose another scope only when state must not be shared.",
          points: [
            "**singleton** (default): one instance per `ApplicationContext`, shared by every thread. It must be **stateless** or thread-safe.",
            "**prototype**: a new instance on every injection or `getBean`. Spring creates and initialises it but **does not manage destruction**, so `@PreDestroy` is never called.",
            "Web scopes: **request** (one per HTTP request), **session** (one per HTTP session), **application** (one per `ServletContext`), **websocket**.",
            "Spring singleton ≠ GoF singleton: it is one instance **per container per bean definition**, not per class loader. Two `@Bean` methods can create two singletons of the same class.",
            "**Scoped-bean injection problem**: a prototype or request-scoped bean injected into a singleton is resolved **once**. Use `ObjectProvider<T>`, `@Lookup`, or a scoped proxy (`proxyMode = ScopedProxyMode.TARGET_CLASS`)."
          ],
          table: {
            head: ["Scope", "Instances", "Destroy callback", "Typical use"],
            rows: [
              ["`singleton`", "1 per container", "Yes", "Services, repositories, clients"],
              ["`prototype`", "1 per lookup", "No", "Stateful helpers, builders"],
              ["`request`", "1 per HTTP request", "Yes", "Request context, per-request cache"],
              ["`session`", "1 per HTTP session", "Yes", "Shopping cart, user preferences"],
              ["`application`", "1 per ServletContext", "Yes", "Rare; shared across contexts"]
            ]
          },
          code: [
            {
              title: "Prototype injected into a singleton (plain Java model, runnable)",
              src: `import java.util.function.Supplier;

public class Main {
    static int created = 0;

    static class ShoppingCart {                 // meant to be prototype-scoped
        final int id = ++created;
    }

    static class CheckoutService {              // singleton
        final ShoppingCart cart;                // injected ONCE at startup
        final Supplier<ShoppingCart> carts;     // like ObjectProvider<ShoppingCart>

        CheckoutService(ShoppingCart cart, Supplier<ShoppingCart> carts) {
            this.cart = cart;
            this.carts = carts;
        }
    }

    public static void main(String[] args) {
        Supplier<ShoppingCart> prototype = ShoppingCart::new;   // new object per lookup
        CheckoutService service = new CheckoutService(prototype.get(), prototype);

        for (int request = 1; request <= 3; request++) {
            System.out.println("request " + request
                + " -> field cart #" + service.cart.id
                + ", provider cart #" + service.carts.get().id);
        }
    }
}`,
              out: `request 1 -> field cart #1, provider cart #2
request 2 -> field cart #1, provider cart #3
request 3 -> field cart #1, provider cart #4`
            },
            {
              title: "The Spring fixes",
              src: `@Component @Scope("prototype")
class ShoppingCart { }

@Component @RequestScope                 // = @Scope(value = "request", proxyMode = TARGET_CLASS)
class RequestContext { String tenantId; }

@Service
class CheckoutService {
    private final ObjectProvider<ShoppingCart> carts;
    private final RequestContext requestContext;   // a proxy; resolves per request

    CheckoutService(ObjectProvider<ShoppingCart> carts, RequestContext requestContext) {
        this.carts = carts;
        this.requestContext = requestContext;
    }

    void checkout() {
        ShoppingCart cart = carts.getObject();      // fresh prototype each call
        String tenant = requestContext.tenantId;    // the current request's instance
    }
}`
            }
          ],
          tips: [
            "Mutable fields in a singleton (like a counter or a `currentUser` field) are a classic race-condition bug. Keep state in local variables, the request or the database.",
            "Prototype beans holding resources must be cleaned up by you, because Spring never calls their destroy methods."
          ],
          qa: [
            ["Are singleton beans thread-safe?", "**No, not automatically.** One instance serves all threads, so Spring adds no locking. They are safe only if they are **stateless** or their shared state is thread-safe (immutable, `final` deps, concurrent collections). That's why services should not keep per-request data in fields."],
            ["What happens when you inject a prototype bean into a singleton?", "The prototype is created **once**, when the singleton is built, and then reused forever. So it effectively becomes a singleton. To get a new one each time, inject `ObjectProvider<T>` and call `getObject()`, use a `@Lookup` method, or use a scoped proxy."],
            ["Difference between a Spring singleton and the GoF Singleton pattern?", "The **GoF singleton** guarantees one instance per class loader through a private constructor and a static accessor. A **Spring singleton** is one instance per **bean definition per container**. The class is ordinary, you can create other instances with `new`, and two bean definitions give two instances."]
          ]
        },
        {
          id: "bean-lifecycle", t: "Bean lifecycle & @PostConstruct", level: "mid",
          tldr: "Create → inject → aware → post-process → init → ready → destroy; proxies are created by a post-processor after init.",
          points: [
            "Order: **instantiate** (constructor) → **populate** (setter/field injection) → `Aware` callbacks (`BeanNameAware`, `ApplicationContextAware`) → `BeanPostProcessor.postProcessBeforeInitialization` → **init** → `postProcessAfterInitialization`.",
            "Init callbacks run in this order: `@PostConstruct` → `InitializingBean.afterPropertiesSet()` → custom `@Bean(initMethod = ...)`.",
            "`@PostConstruct` runs **after all dependencies are injected**, so it's the place for setup that needs them: warming a cache, validating config. Doing that in the constructor fails with field injection because the fields are still null.",
            "Destroy callbacks run on context close for singletons: `@PreDestroy` → `DisposableBean.destroy()` → `destroyMethod`.",
            "`postProcessAfterInitialization` is where **AOP proxies** are created. The bean you get injected may be a proxy that wraps the raw object.",
            "`@PostConstruct` and `@PreDestroy` come from `jakarta.annotation` (they were `javax.annotation` before Boot 3)."
          ],
          code: [
            {
              title: "Lifecycle order, simulated (runnable)",
              src: `import java.lang.annotation.*;
import java.lang.reflect.Method;

public class Main {
    @Retention(RetentionPolicy.RUNTIME) @interface PostConstruct {}
    @Retention(RetentionPolicy.RUNTIME) @interface PreDestroy {}

    static class Repo {}

    static class ReportService {
        private Repo repo;
        ReportService() { System.out.println("1. constructor (repo is " + repo + ")"); }
        void setRepo(Repo repo) { this.repo = repo; System.out.println("2. dependencies injected"); }
        void setBeanName(String name) { System.out.println("3. Aware callback: name=" + name); }
        @PostConstruct void warmUp() { System.out.println("5. @PostConstruct (repo ready: " + (repo != null) + ")"); }
        @PreDestroy void close() { System.out.println("8. @PreDestroy"); }
    }

    static void callAnnotated(Object bean, Class<? extends Annotation> a) throws Exception {
        for (Method m : bean.getClass().getDeclaredMethods())
            if (m.isAnnotationPresent(a)) m.invoke(bean);
    }

    public static void main(String[] args) throws Exception {
        ReportService bean = new ReportService();
        bean.setRepo(new Repo());
        bean.setBeanName("reportService");
        System.out.println("4. BeanPostProcessor: before init");
        callAnnotated(bean, PostConstruct.class);
        System.out.println("6. BeanPostProcessor: after init (proxy may wrap bean here)");
        System.out.println("7. bean in use ... context.close()");
        callAnnotated(bean, PreDestroy.class);
    }
}`,
              out: `1. constructor (repo is null)
2. dependencies injected
3. Aware callback: name=reportService
4. BeanPostProcessor: before init
5. @PostConstruct (repo ready: true)
6. BeanPostProcessor: after init (proxy may wrap bean here)
7. bean in use ... context.close()
8. @PreDestroy`
            },
            {
              title: "In Spring",
              src: `@Component
class PriceCache {
    private final PriceRepository repo;
    private Map<String, BigDecimal> prices = Map.of();

    PriceCache(PriceRepository repo) { this.repo = repo; }

    @PostConstruct                              // deps are ready; runs once at startup
    void load() { prices = repo.loadAll(); }

    @PreDestroy                                 // on context close (singletons only)
    void flush() { /* release resources */ }
}

// Need the whole app to be ready (e.g. start consuming a queue)? Listen for this instead:
@EventListener(ApplicationReadyEvent.class)
void startConsumers() { }`
            }
          ],
          tips: [
            "Don't call a `@Transactional` method from `@PostConstruct`. The proxy may not be in place yet, and the call is `this.method()` anyway. Use `ApplicationReadyEvent` or a separate bean.",
            "Slow work in `@PostConstruct` delays startup and readiness probes. Keep it short or make it async."
          ],
          qa: [
            ["Describe the Spring bean lifecycle.", "The container **instantiates** the bean, **injects** dependencies, calls `Aware` interfaces, runs `BeanPostProcessor` **before-init** hooks, then the **init callbacks** (`@PostConstruct`, `afterPropertiesSet`, custom init method), then the **after-init** hooks, where proxies are created. The bean is then ready. On shutdown, singletons get `@PreDestroy`, `destroy()` and any custom destroy method."],
            ["Why use `@PostConstruct` instead of the constructor?", "With setter or field injection, dependencies are **not yet set** while the constructor runs. `@PostConstruct` runs after injection, so all dependencies are available. With constructor injection it matters less, but `@PostConstruct` still separates building the object from doing startup work."],
            ["What is a `BeanPostProcessor`? Give examples.", "A hook called for **every bean**, before and after initialisation, that can modify or **replace** the bean. Spring uses it a lot: `AutowiredAnnotationBeanPostProcessor` handles `@Autowired`, `CommonAnnotationBeanPostProcessor` handles `@PostConstruct`, and the auto-proxy creator wraps beans in AOP proxies for `@Transactional`, `@Async` and `@Cacheable`."],
            ["`BeanPostProcessor` vs `BeanFactoryPostProcessor`?", "A `BeanFactoryPostProcessor` runs **before any bean is created** and changes bean **definitions** (metadata). Example: resolving `\${...}` placeholders. A `BeanPostProcessor` runs on each bean **instance** after it is created."]
          ],
          hood: {
            impl: "`AbstractAutowireCapableBeanFactory.doCreateBean()` runs `createBeanInstance` → `populateBean` → `initializeBean`; post-processors registered in the context are applied around the init step.",
            diagram: `getBean("reportService")
        │
        ▼
┌───────────────────────────┐  constructor (via reflection)
│ createBeanInstance        │
└────────────┬──────────────┘
             ▼
┌───────────────────────────┐  @Autowired fields/setters, @Value
│ populateBean              │
└────────────┬──────────────┘
             ▼
┌───────────────────────────┐  1. Aware callbacks
│ initializeBean            │  2. BPP before-init (runs @PostConstruct)
│                           │  3. afterPropertiesSet → initMethod
│                           │  4. BPP after-init (AOP proxy created)
└────────────┬──────────────┘
             ▼
  singleton cache ──► injected everywhere (maybe as a proxy)`,
            points: [
              "Because the proxy is created **after** init, `this` inside `@PostConstruct` is the raw bean, not the proxy.",
              "`SmartInitializingSingleton.afterSingletonsInstantiated()` runs once **all** singletons exist. It is useful when a bean needs to see the others."
            ]
          }
        },
        {
          id: "circular-deps", t: "Circular dependencies", level: "adv",
          tldr: "A → B → A. Boot refuses it by default; constructor cycles are impossible to resolve, so fix the design.",
          points: [
            "With **constructor injection**, A needs a finished B before it can be built, and B needs A. Spring detects this and fails with `BeanCurrentlyInCreationException`.",
            "With **field/setter injection**, Spring can resolve a singleton cycle: it creates A, exposes an **early reference** to the half-built A, builds B with it, then finishes A.",
            "Since **Spring Boot 2.6**, circular references are **prohibited by default**, even when they could be resolved. `spring.main.allow-circular-references=true` re-enables the old behaviour, but treat that as a temporary workaround.",
            "Prototype-scoped cycles can **never** be resolved, because there is no cached instance to hand out early.",
            "Real fixes: extract the shared logic into a third bean, use events instead of direct calls, or pass data as method arguments. A tactical fix is `@Lazy` on one constructor parameter, which injects a lazy proxy."
          ],
          code: [
            {
              title: "Early references vs constructor cycles (runnable model)",
              src: `import java.util.*;

public class Main {
    static class A { B b; A() {} A(B b) { this.b = b; } }
    static class B { A a; B() {} B(A a) { this.a = a; } }

    static final Map<String, Object> singletons = new HashMap<>(); // fully built
    static final Map<String, Object> early = new HashMap<>();      // created, not wired yet
    static final Set<String> inCreation = new HashSet<>();
    static boolean constructorInjection;

    static Object getBean(String name) {
        if (singletons.containsKey(name)) return singletons.get(name);
        if (early.containsKey(name)) {
            System.out.println("  " + name + " not ready -> use early reference");
            return early.get(name);
        }
        if (!inCreation.add(name))
            throw new IllegalStateException("bean '" + name + "' is currently in creation");
        System.out.println("  creating " + name);
        String dep = name.equals("a") ? "b" : "a";
        Object bean;
        if (constructorInjection) {
            Object d = getBean(dep);                 // need the dependency BEFORE new
            bean = name.equals("a") ? new A((B) d) : new B((A) d);
        } else {
            bean = name.equals("a") ? new A() : new B();
            early.put(name, bean);                   // expose the half-built object
            Object d = getBean(dep);
            if (bean instanceof A a) a.b = (B) d; else ((B) bean).a = (A) d;
        }
        inCreation.remove(name);
        early.remove(name);
        singletons.put(name, bean);
        return bean;
    }

    static void run(boolean ctor) {
        singletons.clear(); early.clear(); inCreation.clear();
        constructorInjection = ctor;
        System.out.println(ctor ? "constructor injection:" : "field/setter injection:");
        try {
            A a = (A) getBean("a");
            System.out.println("  ok, a.b.a == a: " + (a.b.a == a));
        } catch (IllegalStateException e) {
            System.out.println("  FAIL: " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        run(false);
        run(true);
    }
}`,
              out: `field/setter injection:
  creating a
  creating b
  a not ready -> use early reference
  ok, a.b.a == a: true
constructor injection:
  creating a
  creating b
  FAIL: bean 'a' is currently in creation`
            },
            {
              title: "Breaking a cycle",
              src: `// Before: OrderService <-> InvoiceService call each other.
// After: both depend on a new, lower-level bean.
@Service class PricingService { Money totalFor(Order o) { /* shared logic */ } }

@Service class OrderService {
    OrderService(PricingService pricing) { }
}
@Service class InvoiceService {
    InvoiceService(PricingService pricing) { }
}

// Tactical (not a design fix): inject a lazy proxy instead of the real bean.
@Service class A {
    A(@Lazy B b) { }        // B is resolved on the first method call
}`
            }
          ],
          tips: [
            "An early reference can be a problem when the bean also needs a proxy. Spring handles this with `SmartInstantiationAwareBeanPostProcessor.getEarlyBeanReference`, but some setups still fail with “has been injected into other beans in its raw version”.",
            "A cycle is a design smell: two classes that know too much about each other. Say this in interviews; don't just name the flag."
          ],
          qa: [
            ["How does Spring handle circular dependencies?", "For **singletons with setter/field injection**, Spring can resolve them using early references from its singleton caches. A is instantiated, an `ObjectFactory` for it is registered, B is built and receives that early reference, then A is finished. **Constructor** cycles and **prototype** cycles can't be resolved. Since **Boot 2.6** all cycles fail at startup by default."],
            ["How do you fix `BeanCurrentlyInCreationException`?", "Best: **redesign**. Move the shared logic into a third bean, or decouple with events. Short-term: put `@Lazy` on one of the constructor parameters so Spring injects a proxy, or switch one side to setter injection and enable `spring.main.allow-circular-references`."],
            ["Why can't constructor-injection cycles be resolved?", "To call A's constructor you need a **finished** B, and to call B's constructor you need a finished A. There's no point where a half-built object exists that could be handed out early. With setter injection the object exists after its constructor runs, so a reference to it can be shared before injection is finished."]
          ],
          hood: {
            impl: "`DefaultSingletonBeanRegistry` keeps three maps, often called the **three-level cache**.",
            diagram: `┌───────────────────────────┬────────────────────────────────┐
│ singletonObjects          │ fully initialised beans (L1)   │
├───────────────────────────┼────────────────────────────────┤
│ earlySingletonObjects     │ early refs already handed out  │
│                           │ (L2)                           │
├───────────────────────────┼────────────────────────────────┤
│ singletonFactories        │ ObjectFactory per bean in      │
│                           │ creation; may wrap in proxy    │
│                           │ (L3)                           │
└───────────────────────────┴────────────────────────────────┘

create A → put factory(A) in L3 → populate A → needs B
  create B → populate B → needs A → L1? no → L2? no
           → L3: factory(A).getObject() → move A to L2 → inject
  B done → L1
A done → remove from L2/L3 → L1`,
            points: [
              "The L3 factory exists so the early reference can already be the **AOP proxy** when one is needed. Otherwise B would hold a raw A.",
              "`isSingletonCurrentlyInCreation` is what detects the constructor-cycle case and throws."
            ]
          }
        }
      ]
    },
    {
      g: "Spring Boot essentials",
      items: [
        {
          id: "auto-config", t: "Auto-configuration, @SpringBootApplication & conditions", level: "mid",
          tldr: "Boot registers ready-made `@Configuration` classes guarded by conditions; your own beans make them back off.",
          points: [
            "`@SpringBootApplication` combines `@SpringBootConfiguration` (a `@Configuration`), `@EnableAutoConfiguration` and `@ComponentScan` (from the main class's package down).",
            "`@EnableAutoConfiguration` loads candidate classes listed in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` in every jar. Before Boot 2.7 they were listed in `spring.factories`; Boot 3 dropped that for auto-config.",
            "Each auto-config class is guarded by **conditions**: `@ConditionalOnClass`, `@ConditionalOnMissingBean`, `@ConditionalOnProperty`, `@ConditionalOnBean`, `@ConditionalOnWebApplication`, `@ConditionalOnResource` and others.",
            "Your configuration is processed **before** auto-configuration. So a user-defined bean makes `@ConditionalOnMissingBean` fail and Boot's default **backs off**.",
            "Debug it with `--debug` (or `debug=true`) for the **condition evaluation report**, or the Actuator `/actuator/conditions` endpoint. Exclude a class with `@SpringBootApplication(exclude = ...)` or `spring.autoconfigure.exclude`."
          ],
          table: {
            title: "Common conditions",
            head: ["Annotation", "Matches when"],
            rows: [
              ["`@ConditionalOnClass(X.class)`", "Class X is on the classpath"],
              ["`@ConditionalOnMissingBean`", "No bean of that type/name exists yet"],
              ["`@ConditionalOnBean`", "A bean of that type already exists"],
              ["`@ConditionalOnProperty(name, havingValue)`", "A property is set (to a given value)"],
              ["`@ConditionalOnWebApplication(type = SERVLET)`", "It is a servlet (or reactive) web app"],
              ["`@Profile(\"prod\")`", "That profile is active (core Spring, not Boot-only)"]
            ]
          },
          code: [
            {
              title: "Back-off logic, modelled in plain Java (runnable)",
              src: `import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Supplier;

public class Main {
    static final Map<String, Object> beans = new LinkedHashMap<>();

    static boolean onClasspath(String className) {
        try { Class.forName(className); return true; }
        catch (ClassNotFoundException e) { return false; }
    }

    // @ConditionalOnClass(requiredClass) + @ConditionalOnMissingBean(name)
    static void autoConfigure(String name, String requiredClass, Supplier<Object> factory) {
        if (!onClasspath(requiredClass)) {
            System.out.println("skip " + name + ": " + requiredClass + " not on classpath");
        } else if (beans.containsKey(name)) {
            System.out.println("skip " + name + ": user already defined one");
        } else {
            beans.put(name, factory.get());
            System.out.println("auto-configured " + name);
        }
    }

    public static void main(String[] args) {
        beans.put("jsonMapper", "my custom mapper");       // user @Bean, registered first

        autoConfigure("jsonMapper", "java.util.Map", () -> "default mapper");
        autoConfigure("dataSource", "java.sql.DriverManager", () -> "HikariDataSource");
        autoConfigure("redisClient", "io.lettuce.core.RedisClient", () -> "LettuceClient");

        System.out.println(beans);
    }
}`,
              out: `skip jsonMapper: user already defined one
auto-configured dataSource
skip redisClient: io.lettuce.core.RedisClient not on classpath
{jsonMapper=my custom mapper, dataSource=HikariDataSource}`
            },
            {
              title: "Writing your own auto-configuration (e.g. a company starter)",
              src: `@AutoConfiguration
@ConditionalOnClass(AuditClient.class)
@EnableConfigurationProperties(AuditProperties.class)
public class AuditAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean                        // let the app override it
    @ConditionalOnProperty(prefix = "acme.audit", name = "enabled", havingValue = "true",
                           matchIfMissing = true)
    AuditClient auditClient(AuditProperties props) {
        return new AuditClient(props.url());
    }
}

// src/main/resources/META-INF/spring/
//     org.springframework.boot.autoconfigure.AutoConfiguration.imports
// contains one line:
//     com.acme.audit.AuditAutoConfiguration`
            }
          ],
          tips: [
            "Auto-configuration classes must **not** be picked up by component scan. Keep them in a package outside your app's scan path, and register them only via the imports file.",
            "Use `@AutoConfiguration(after = DataSourceAutoConfiguration.class)` (or `@AutoConfigureAfter`) when your auto-config depends on another one's beans."
          ],
          qa: [
            ["How does Spring Boot auto-configuration work?", "`@EnableAutoConfiguration` imports every class listed in the **`AutoConfiguration.imports`** files on the classpath. Each class is a normal `@Configuration` guarded by **`@Conditional`** annotations: is a class present, is a property set, is a bean missing. Only the ones whose conditions match register beans. Because they mostly use `@ConditionalOnMissingBean`, defining your own bean replaces the default."],
            ["What does `@SpringBootApplication` do?", "It is a shortcut for three annotations: **`@SpringBootConfiguration`** (marks the main configuration class), **`@EnableAutoConfiguration`** (turns on auto-config) and **`@ComponentScan`** (scans the main class's package and sub-packages)."],
            ["Your app picked the wrong bean or didn't create one. How do you debug it?", "Start with `--debug` to print the **condition evaluation report**, which lists positive and negative matches with reasons, or call `/actuator/conditions`. Then check `/actuator/beans`, and look for a missing starter or a property that disables the feature."],
            ["How would you create a custom starter?", "Make two modules. The **autoconfigure** module has the `@AutoConfiguration` classes, `@ConfigurationProperties` and the imports file. The **starter** module is a POM that depends on it plus the libraries. Guard beans with `@ConditionalOnClass` and `@ConditionalOnMissingBean`, and test them with `ApplicationContextRunner`."]
          ],
          hood: {
            impl: "`AutoConfigurationImportSelector` (a `DeferredImportSelector`) runs **after** user configuration is parsed, then filters and orders the candidates.",
            diagram: `@SpringBootApplication
   │
   ├─ @ComponentScan ─────────► your @Component / @Configuration
   │                             (registered FIRST)
   │
   └─ @EnableAutoConfiguration
          │
          ▼  AutoConfigurationImportSelector (deferred)
   ┌──────────────────────────────────────────────┐
   │ read each jar's .../AutoConfiguration.imports │
   │ remove exclusions                             │
   │ quick filter: @ConditionalOnClass (from       │
   │   precomputed metadata, no class loading)     │
   │ sort: before/after/order                      │
   └──────────────────────┬───────────────────────┘
                          ▼
   evaluate remaining @Conditional* per class and per @Bean
   (e.g. @ConditionalOnMissingBean sees your beans already)`,
            points: [
              "Because the selector is **deferred**, user beans are already defined when `@ConditionalOnMissingBean` is evaluated. That ordering is the whole back-off trick.",
              "`spring-boot-autoconfigure-processor` writes condition metadata at build time, so Boot can skip classes whose required classes are missing without loading them."
            ]
          }
        },
        {
          id: "config-profiles", t: "Profiles, externalized config & @ConfigurationProperties", level: "basic",
          tldr: "One artifact, many environments: settings come from layered property sources and profiles switch blocks on and off.",
          points: [
            "Boot reads config from many **property sources** in a fixed order. Higher sources win: command-line args > Java system properties > OS environment variables > profile-specific files > `application.properties|yml`. Files outside the jar beat files inside it.",
            "**Profiles** group config and beans per environment. Activate them with `spring.profiles.active=prod` (or `SPRING_PROFILES_ACTIVE`). Then `application-prod.yml` is loaded on top, and `@Profile(\"prod\")` beans are registered.",
            "**Relaxed binding**: `app.retry-count`, `app.retryCount` and env var `APP_RETRYCOUNT` all map to the same property, so env vars can override YAML in containers.",
            "`@Value(\"\${app.timeout:30s}\")` injects one value with a default. `@ConfigurationProperties(prefix = \"app\")` binds a whole group to a typed class or record, with validation, IDE metadata and conversion (e.g. `Duration`).",
            "Never commit secrets. Use env vars, a secret manager (Vault, AWS Secrets Manager), or `spring.config.import` to pull external config."
          ],
          table: {
            head: ["", "`@Value`", "`@ConfigurationProperties`"],
            rows: [
              ["Scope", "One property", "A whole prefix as a typed object"],
              ["Relaxed binding", "Limited", "Full"],
              ["Validation", "No", "Yes, with `@Validated` + Bean Validation"],
              ["SpEL", "Yes (`#{...}`)", "No"],
              ["Best for", "One-off values", "Feature or module settings (preferred)"]
            ]
          },
          code: [
            {
              title: "Which value wins? A layered-lookup model (runnable)",
              src: `import java.util.*;

public class Main {
    record Source(String name, Map<String, String> props) {}

    // Env vars use relaxed binding: APP_NAME -> app.name
    static Map<String, String> fromEnv(Map<String, String> env) {
        Map<String, String> out = new HashMap<>();
        env.forEach((k, v) -> out.put(k.toLowerCase().replace('_', '.'), v));
        return out;
    }

    public static void main(String[] args) {
        // Highest precedence first, like Spring's Environment.
        List<Source> sources = List.of(
            new Source("command line", Map.of("server.port", "9090")),
            new Source("OS env", fromEnv(Map.of("SERVER_PORT", "8081", "APP_NAME", "from-env"))),
            new Source("application-prod.yml", Map.of("app.timeout", "5s", "app.name", "prod-app")),
            new Source("application.yml", Map.of("server.port", "8080", "app.name", "demo",
                                                  "app.timeout", "30s", "app.retries", "3")));

        for (String key : List.of("server.port", "app.name", "app.timeout", "app.retries")) {
            for (Source s : sources) {
                if (s.props().containsKey(key)) {
                    System.out.printf("%-12s = %-9s (from %s)%n", key, s.props().get(key), s.name());
                    break;
                }
            }
        }
    }
}`,
              out: `server.port  = 9090      (from command line)
app.name     = from-env  (from OS env)
app.timeout  = 5s        (from application-prod.yml)
app.retries  = 3         (from application.yml)`
            },
            {
              title: "application.yml with a profile section",
              lang: "yaml",
              src: `app:
  name: demo
  timeout: 30s
  retries: 3
spring:
  datasource:
    url: \${DB_URL:jdbc:postgresql://localhost:5432/shop}
---
spring:
  config:
    activate:
      on-profile: prod
app:
  timeout: 5s`
            },
            {
              title: "Type-safe binding with a record",
              src: `@ConfigurationProperties(prefix = "app")
@Validated
public record AppProperties(
        @NotBlank String name,
        @DefaultValue("30s") Duration timeout,
        @Min(0) int retries) { }

@SpringBootApplication
@ConfigurationPropertiesScan          // or @EnableConfigurationProperties(AppProperties.class)
public class ShopApplication { }

@Service
class Client {
    Client(AppProperties props) { /* props.timeout() is a Duration */ }
}`
            }
          ],
          tips: [
            "A missing property in `@Value(\"\${x}\")` with no default fails startup. That's usually what you want for required settings.",
            "If both `application.properties` and `application.yml` exist in the same place, `.properties` wins. Pick one format."
          ],
          qa: [
            ["How does Spring Boot decide which property value to use?", "It builds an ordered list of **property sources** and the first one that has the key wins. Roughly: test overrides > command-line args > `SPRING_APPLICATION_JSON` > Java system properties > OS env vars > profile-specific files > default `application.*` files > `@PropertySource` > defaults. Files outside the jar beat those packaged inside."],
            ["What are profiles and how do you activate them?", "**Profiles** are named groups of config and beans, e.g. `dev`, `test`, `prod`. Activate with `spring.profiles.active` (property, env var `SPRING_PROFILES_ACTIVE`, or command line) or `@ActiveProfiles` in tests. Boot then loads `application-{profile}.yml` and registers beans marked `@Profile`."],
            ["`@Value` vs `@ConfigurationProperties`?", "`@Value` injects **single** values and supports SpEL. `@ConfigurationProperties` binds a **whole prefix** to a typed object with relaxed binding, conversion (`Duration`, `DataSize`), validation and IDE autocomplete. Prefer `@ConfigurationProperties` for anything with more than one or two settings."]
          ]
        }
      ]
    },
    {
      g: "Building REST APIs",
      items: [
        {
          id: "rest-controllers", t: "REST controllers, mappings & ResponseEntity", level: "basic",
          tldr: "`@RestController` methods map HTTP requests to Java methods; Jackson turns objects into JSON and back.",
          points: [
            "Requests go through the **`DispatcherServlet`** (front controller). It finds the handler through `HandlerMapping`, resolves the arguments, calls your method and writes the result with an `HttpMessageConverter`.",
            "Mappings: `@RequestMapping` on the class for a base path; `@GetMapping`, `@PostMapping`, `@PutMapping`, `@PatchMapping`, `@DeleteMapping` on methods.",
            "`@PathVariable` reads a URI segment (`/orders/{id}`). `@RequestParam` reads the query string (`?page=2`). `@RequestBody` deserialises the JSON body. `@RequestHeader` reads a header.",
            "Return a DTO for `200 OK`. Use **`ResponseEntity<T>`** to control the status, headers and body, for example `201 Created` with a `Location` header, or `204 No Content`.",
            "Return **DTOs, not JPA entities**. That avoids lazy-loading errors, leaking internal fields and infinite JSON recursion."
          ],
          table: {
            head: ["Annotation", "Reads from", "Example"],
            rows: [
              ["`@PathVariable`", "URI path segment", "`GET /orders/42` → `id = 42`"],
              ["`@RequestParam`", "Query string / form", "`?status=PAID&page=2`"],
              ["`@RequestBody`", "Request body (JSON)", "`POST /orders {...}`"],
              ["`@RequestHeader`", "HTTP header", "`X-Request-Id`"],
              ["`@ModelAttribute`", "Query/form fields → object", "Search filters as one object"]
            ]
          },
          code: {
            title: "A typical CRUD controller",
            src: `@RestController
@RequestMapping("/api/orders")
class OrderController {
    private final OrderService service;
    OrderController(OrderService service) { this.service = service; }

    @GetMapping("/{id}")
    OrderDto get(@PathVariable long id) {                 // 200 + JSON body
        return service.find(id);                          // throws if missing (see error handling)
    }

    @GetMapping
    List<OrderDto> list(@RequestParam(defaultValue = "0") int page,
                        @RequestParam(required = false) OrderStatus status) {
        return service.list(page, status);
    }

    @PostMapping
    ResponseEntity<OrderDto> create(@Valid @RequestBody CreateOrderRequest req) {
        OrderDto created = service.create(req);
        URI location = URI.create("/api/orders/" + created.id());
        return ResponseEntity.created(location).body(created);         // 201 + Location
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)                              // 204
    void delete(@PathVariable long id) { service.delete(id); }
}

record CreateOrderRequest(@NotNull Long customerId, @NotEmpty List<@Valid LineItem> items) { }
record OrderDto(long id, String status, BigDecimal total) { }`
          },
          tips: [
            "Since Spring Framework 6, `/orders/` no longer matches `/orders` (trailing-slash matching is off by default). Clients that add a trailing slash get 404.",
            "Use `RestClient` (Boot 3.2+) or an `@HttpExchange` interface client for outgoing HTTP calls. `RestTemplate` still works but gets no new features."
          ],
          qa: [
            ["What happens when an HTTP request hits a Spring MVC app?", "The servlet container passes it through the filter chain (Security etc.) to the **`DispatcherServlet`**. It asks the `HandlerMapping` which controller method matches, runs interceptors, resolves arguments (path variables, body via Jackson, validation), invokes the method, and writes the return value using an **`HttpMessageConverter`**. Exceptions go to `@ExceptionHandler` / `@ControllerAdvice`."],
            ["Difference between `@PathVariable` and `@RequestParam`?", "`@PathVariable` takes a value from the **URI path** (`/users/42`) and identifies a resource. `@RequestParam` takes a value from the **query string** (`/users?role=admin`) and is used for filtering, sorting and paging. It can be optional and have a default."],
            ["Why use `ResponseEntity`?", "To control the **whole response**: status code, headers and body. For example `ResponseEntity.created(uri).body(dto)` for 201 with a `Location` header, `noContent()` for 204, or `ok().eTag(...)` for caching. If you only need a fixed status, `@ResponseStatus` on the method is enough."]
          ]
        },
        {
          id: "validation", t: "Validation with @Valid & Bean Validation", level: "mid",
          tldr: "Put constraints on DTOs, trigger them with `@Valid`, and turn failures into a clean 400 response.",
          points: [
            "Needs `spring-boot-starter-validation` (Hibernate Validator, the **Jakarta Bean Validation** reference implementation). Annotations live in `jakarta.validation.constraints`.",
            "Common constraints: `@NotNull`, `@NotBlank` (strings), `@NotEmpty` (collections), `@Size`, `@Min`/`@Max`, `@Positive`, `@Email`, `@Pattern`, `@Past`/`@Future`.",
            "`@Valid @RequestBody Dto dto` validates the body. On failure Spring throws **`MethodArgumentNotValidException`**, which becomes a **400**.",
            "Put `@Valid` on nested objects and collection elements (`List<@Valid Item>`) or they are skipped. Use **validation groups** when create and update need different rules.",
            "Constraints directly on `@RequestParam` or `@PathVariable` parameters trigger **method validation**. Since Spring 6.1 MVC does this natively and throws `HandlerMethodValidationException`. In services, use `@Validated` on the class, which throws `ConstraintViolationException`.",
            "Write custom constraints with an annotation plus a `ConstraintValidator` for rules like “end date after start date”."
          ],
          code: {
            title: "DTO constraints, a custom validator, and service-level validation",
            src: `record SignupRequest(
        @NotBlank @Size(max = 50) String name,
        @NotBlank @Email String email,
        @NotNull @Past LocalDate birthDate,
        @Size(min = 1) List<@Valid AddressDto> addresses) { }

@PostMapping("/signup")
ResponseEntity<Void> signup(@Valid @RequestBody SignupRequest req) { ... }   // 400 on failure

@GetMapping("/users")
List<UserDto> page(@RequestParam @Min(1) @Max(100) int size) { ... }        // method validation

// Custom constraint
@Target(ElementType.TYPE) @Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = DateRangeValidator.class)
@interface ValidDateRange {
    String message() default "end must be after start";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}

class DateRangeValidator implements ConstraintValidator<ValidDateRange, BookingRequest> {
    public boolean isValid(BookingRequest r, ConstraintValidatorContext ctx) {
        return r.start() == null || r.end() == null || r.end().isAfter(r.start());
    }
}

@Service @Validated
class TransferService {
    void transfer(@NotNull Long from, @Positive BigDecimal amount) { ... } // ConstraintViolationException
}`
          },
          tips: [
            "`@NotNull` allows `\"\"`, `@NotEmpty` allows `\" \"`, and `@NotBlank` rejects both. This is a classic interview check.",
            "Validation in the controller checks **shape**. Business rules that need the database (e.g. “email already used”) belong in the service and should return 409 or 422."
          ],
          qa: [
            ["How does `@Valid` work on a request body?", "After Jackson deserialises the body, the argument resolver sees `@Valid` and runs the **Bean Validation** `Validator`. If there are violations it throws **`MethodArgumentNotValidException`** with a `BindingResult` that holds the field errors. By default that becomes a 400; usually you map it to a clean error body in `@RestControllerAdvice`."],
            ["Difference between `@Valid` and `@Validated`?", "`@Valid` is the **Jakarta** standard: it triggers validation and cascades into nested objects. `@Validated` is **Spring's** variant: it supports **validation groups**, and on a class it turns on **method-level validation** of parameters and return values through an AOP proxy."],
            ["`@NotNull` vs `@NotEmpty` vs `@NotBlank`?", "`@NotNull`: not null, but can be empty. `@NotEmpty`: not null and size/length > 0 (strings, collections, maps, arrays). `@NotBlank`: strings only; not null and has at least one non-whitespace character."]
          ]
        },
        {
          id: "exception-handling", t: "Global exception handling & ProblemDetail", level: "mid",
          tldr: "Map exceptions to HTTP responses in one `@RestControllerAdvice`, using the RFC 9457 `ProblemDetail` format.",
          points: [
            "`@ExceptionHandler` methods handle exceptions thrown by controller methods. Put them in a **`@ControllerAdvice`** or **`@RestControllerAdvice`** class to apply them to all controllers.",
            "**`ProblemDetail`** (Spring 6 / Boot 3) is the standard error body from **RFC 9457** (which replaced RFC 7807): `type`, `title`, `status`, `detail`, `instance`, plus custom properties. Content type is `application/problem+json`.",
            "Extend **`ResponseEntityExceptionHandler`** to get ProblemDetail responses for Spring MVC's own exceptions (validation, 405, 415 and so on), or set `spring.mvc.problemdetails.enabled=true`.",
            "Map exceptions to statuses: not found → 404, validation → 400, conflict/duplicate → 409, auth → 401/403, everything else → 500 with a **generic** message (log the details, don't return stack traces).",
            "Alternatives: `@ResponseStatus` on a custom exception class, throwing `ResponseStatusException`, or extending `ErrorResponseException`."
          ],
          code: {
            title: "@RestControllerAdvice with ProblemDetail",
            src: `class OrderNotFoundException extends RuntimeException {
    OrderNotFoundException(long id) { super("Order " + id + " not found"); }
}

@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler(OrderNotFoundException.class)
    ProblemDetail notFound(OrderNotFoundException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        pd.setTitle("Order not found");
        pd.setType(URI.create("https://api.acme.com/errors/order-not-found"));
        return pd;
    }

    @Override                                    // customise the 400 for @Valid failures
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers,
            HttpStatusCode status, WebRequest request) {
        ProblemDetail pd = ex.getBody();
        pd.setProperty("errors", ex.getBindingResult().getFieldErrors().stream()
                .map(e -> Map.of("field", e.getField(), "message", e.getDefaultMessage()))
                .toList());
        return ResponseEntity.badRequest().body(pd);
    }

    @ExceptionHandler(Exception.class)          // last resort: no internals leaked
    ProblemDetail unexpected(Exception ex) {
        logger.error("Unhandled error", ex);        // inherited commons-logging Log
        return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error");
    }
}

// Response: 404, Content-Type: application/problem+json
// {"type":"https://api.acme.com/errors/order-not-found","title":"Order not found",
//  "status":404,"detail":"Order 42 not found","instance":"/api/orders/42"}`
          },
          tips: [
            "Exceptions thrown in **filters** (including Spring Security) happen before the `DispatcherServlet`, so `@ControllerAdvice` doesn't see them. Security uses its own `AuthenticationEntryPoint` and `AccessDeniedHandler`.",
            "If several advices exist, order them with `@Order`, and narrow them with `basePackages` or `annotations` when needed."
          ],
          qa: [
            ["How do you implement global exception handling in Spring Boot?", "Create a **`@RestControllerAdvice`** class with `@ExceptionHandler` methods that map each exception type to a status and body. Extending `ResponseEntityExceptionHandler` also covers Spring's built-in MVC exceptions. Return **`ProblemDetail`** so every error has the same RFC 9457 shape."],
            ["What is `ProblemDetail`?", "Spring 6's model for **RFC 9457 problem details**, a standard JSON error format with `type`, `title`, `status`, `detail` and `instance`, plus any extra properties. It's served as `application/problem+json`. Clients can rely on one error shape across all services."],
            ["Why doesn't my `@ControllerAdvice` catch a 401 from Spring Security?", "Security runs in the **servlet filter chain**, before the request reaches the `DispatcherServlet`. Advice only covers exceptions from handler execution. Customise security errors with an **`AuthenticationEntryPoint`** (401) and an **`AccessDeniedHandler`** (403) in the `SecurityFilterChain`."]
          ]
        },
        {
          id: "webflux-vs-mvc", t: "WebFlux vs Spring MVC", level: "adv",
          tldr: "MVC is servlet-based, thread-per-request and blocking; WebFlux is non-blocking and reactive on an event loop.",
          points: [
            "**Spring MVC** runs on the Servlet API (Tomcat). One thread handles one request from start to end, and blocking I/O holds that thread. Simple to write, debug and test.",
            "**Spring WebFlux** runs on **Reactor Netty** (default) or other non-blocking servers. A few event-loop threads serve many connections. Handlers return **`Mono<T>`** (0..1) or **`Flux<T>`** (0..N), and data flows with **backpressure**.",
            "WebFlux only helps if the **whole chain is non-blocking**: R2DBC instead of JDBC, `WebClient`, reactive drivers. One blocking call on an event-loop thread stalls every connection on it.",
            "With **virtual threads** (Java 21 + Boot 3.2+), MVC can handle large numbers of concurrent blocking calls with plain imperative code. That removes the main reason many teams picked WebFlux.",
            "Pick WebFlux for streaming (SSE, WebSockets), gateways and high-fan-out I/O with reactive libraries. Pick MVC (plus virtual threads) for typical CRUD services with JPA/JDBC."
          ],
          table: {
            head: ["Aspect", "Spring MVC", "Spring WebFlux"],
            rows: [
              ["Model", "Blocking, thread-per-request", "Non-blocking, event loop"],
              ["Server", "Tomcat / Jetty (Servlet)", "Reactor Netty (or Servlet 3.1+ non-blocking)"],
              ["Return types", "`T`, `ResponseEntity<T>`", "`Mono<T>`, `Flux<T>`"],
              ["DB access", "JDBC / JPA", "R2DBC, reactive Mongo/Redis drivers"],
              ["HTTP client", "`RestClient`", "`WebClient`"],
              ["Debugging", "Normal stack traces", "Harder: async, operator chains"],
              ["Best for", "CRUD, JPA, most business apps", "Streaming, gateways, massive concurrency"]
            ]
          },
          code: {
            title: "A WebFlux controller",
            src: `@RestController
@RequestMapping("/api/prices")
class PriceController {
    private final PriceRepository repo;          // a ReactiveCrudRepository (R2DBC)
    private final WebClient fx;

    PriceController(PriceRepository repo, WebClient.Builder builder) {
        this.repo = repo;
        this.fx = builder.baseUrl("https://fx.example.com").build();
    }

    @GetMapping("/{id}")
    Mono<PriceDto> one(@PathVariable long id) {
        return repo.findById(id)
                .switchIfEmpty(Mono.error(new ResponseStatusException(HttpStatus.NOT_FOUND)))
                .flatMap(p -> fx.get().uri("/rate/{c}", p.currency())
                        .retrieve().bodyToMono(BigDecimal.class)
                        .map(rate -> new PriceDto(p.id(), p.amount().multiply(rate))));
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    Flux<PriceDto> stream() {                     // server-sent events
        return repo.findAll().map(PriceDto::from);
    }
}`
          },
          tips: [
            "Never call `.block()` inside a WebFlux handler. If you must call blocking code, move it to `Schedulers.boundedElastic()`.",
            "You can use `WebClient` from an MVC app; it doesn't make the app reactive."
          ],
          qa: [
            ["Difference between Spring MVC and WebFlux?", "**MVC** is servlet-based and blocking, with one thread per request. **WebFlux** is non-blocking and reactive: a small event-loop pool handles many connections, handlers return `Mono`/`Flux`, and backpressure controls the flow. WebFlux gives better resource use under high-concurrency I/O, but only if every layer is non-blocking, and it's harder to debug."],
            ["When would you choose WebFlux?", "For **streaming** (SSE, WebSockets), API **gateways** and services that fan out to many slow downstream calls using reactive drivers. For a normal CRUD service on JPA I'd choose MVC, and add **virtual threads** if concurrency is the issue."],
            ["What happens if you call blocking JDBC code in a WebFlux handler?", "It blocks one of the few **event-loop threads**. All other requests on that thread wait, so throughput collapses under load. Use R2DBC, or isolate the blocking call with `Mono.fromCallable(...).subscribeOn(Schedulers.boundedElastic())`."],
            ["Do virtual threads make WebFlux obsolete?", "Not entirely. **Virtual threads** fix the thread-count limit for blocking code, so MVC scales for most I/O-bound apps with simpler code. WebFlux still has advantages for **streaming**, backpressure and composing many async sources. Virtual threads don't give you backpressure or stream operators."]
          ]
        }
      ]
    },
    {
      g: "Proxies, AOP & transactions",
      items: [
        {
          id: "aop-proxies", t: "AOP & proxies (JDK vs CGLIB, self-invocation)", level: "adv",
          tldr: "Spring adds cross-cutting behaviour by wrapping beans in proxies; only calls that go through the proxy are intercepted.",
          points: [
            "**AOP** moves cross-cutting concerns (transactions, security, caching, logging, metrics) out of business code. Terms: **aspect** (the module), **advice** (the code: `@Before`, `@After`, `@AfterReturning`, `@AfterThrowing`, `@Around`), **pointcut** (where it applies), **join point** (a method execution, in Spring AOP).",
            "Spring AOP is **proxy-based** and runs at runtime. A `BeanPostProcessor` wraps matching beans in a proxy, and other beans get the proxy injected.",
            "**JDK dynamic proxy**: implements the bean's **interfaces**, so you can only inject it by interface type. **CGLIB**: generates a **subclass**, so it works without interfaces but can't intercept `final` classes or `final`/`private` methods. Spring Boot uses CGLIB by default (`spring.aop.proxy-target-class=true`).",
            "**Self-invocation**: inside the bean, `this.audit()` calls the raw object directly and **skips the proxy**. So `@Transactional`, `@Async`, `@Cacheable` and `@PreAuthorize` on the inner method have no effect.",
            "Fixes for self-invocation: move the method to another bean (best), inject the bean's own proxy (`@Lazy` self-injection), or use AspectJ weaving (compile-time or load-time), which changes bytecode instead of using proxies."
          ],
          table: {
            head: ["", "JDK dynamic proxy", "CGLIB proxy"],
            rows: [
              ["How", "Implements the interfaces at runtime", "Generates a subclass of the bean class"],
              ["Needs", "At least one interface", "Non-final class, accessible constructor"],
              ["Inject as", "Interface type only", "Interface or concrete class"],
              ["Can't intercept", "Methods not on the interface", "`final`, `private` and `static` methods"],
              ["Default in Boot", "Only if you set proxy-target-class=false", "Yes"]
            ]
          },
          code: [
            {
              title: "A JDK proxy doing begin/commit/rollback, and the self-invocation hole (runnable)",
              src: `import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;

public class Main {
    interface OrderService {
        void placeOrder(String id);
        void audit(String id);
    }

    static class OrderServiceImpl implements OrderService {
        public void placeOrder(String id) {
            System.out.println("  placeOrder(" + id + ")");
            if (id.isEmpty()) throw new IllegalArgumentException("empty id");
            audit(id);                       // this.audit(): skips the proxy!
        }
        public void audit(String id) { System.out.println("  audit(" + id + ")"); }
    }

    public static void main(String[] args) {
        OrderService target = new OrderServiceImpl();
        OrderService proxy = (OrderService) Proxy.newProxyInstance(
            OrderService.class.getClassLoader(),
            new Class<?>[] { OrderService.class },
            (p, method, a) -> {
                System.out.println("BEGIN " + method.getName());
                try {
                    Object result = method.invoke(target, a);
                    System.out.println("COMMIT " + method.getName());
                    return result;
                } catch (InvocationTargetException e) {
                    System.out.println("ROLLBACK " + method.getName() + ": " + e.getCause().getMessage());
                    throw e.getCause();
                }
            });

        System.out.println("is OrderService: " + (proxy instanceof OrderService));
        System.out.println("is OrderServiceImpl: " + (proxy instanceof OrderServiceImpl));
        proxy.placeOrder("A1");
        try { proxy.placeOrder(""); } catch (IllegalArgumentException e) { System.out.println("caller saw: " + e.getMessage()); }
    }
}`,
              out: `is OrderService: true
is OrderServiceImpl: false
BEGIN placeOrder
  placeOrder(A1)
  audit(A1)
COMMIT placeOrder
BEGIN placeOrder
  placeOrder()
ROLLBACK placeOrder: empty id
caller saw: empty id`
            },
            {
              title: "An @Aspect in Spring",
              src: `@Aspect
@Component
class TimingAspect {
    private static final Logger log = LoggerFactory.getLogger(TimingAspect.class);

    @Around("execution(* com.acme.shop..service..*(..))")   // every method in service packages
    Object time(ProceedingJoinPoint pjp) throws Throwable {
        long start = System.nanoTime();
        try {
            return pjp.proceed();                              // call the real method
        } finally {
            log.info("{} took {} µs", pjp.getSignature().toShortString(),
                     (System.nanoTime() - start) / 1_000);
        }
    }
}`
            }
          ],
          tips: [
            "Annotating a `private` or `final` method with `@Transactional` gives **no error**. It is just silently ignored. IDEs warn about it; take the warning seriously.",
            "Spring AOP intercepts only **method calls on Spring beans**. To advise field access, constructors or objects created with `new`, you need full AspectJ."
          ],
          qa: [
            ["How does Spring AOP work?", "At startup an auto-proxy `BeanPostProcessor` checks each bean against the pointcuts. If any advice matches, it returns a **proxy** instead of the bean. That's a JDK dynamic proxy if it proxies interfaces, otherwise a **CGLIB** subclass. A call on the proxy runs the advice chain and then the real method. It's runtime weaving with method execution as the only join point."],
            ["JDK dynamic proxy vs CGLIB?", "A **JDK proxy** implements the target's interfaces, so the bean can only be injected by interface. **CGLIB** subclasses the class, so it works without interfaces but can't proxy `final` classes or `final`/`private` methods. Spring Boot defaults to CGLIB, which avoids “bean is not of required type” surprises."],
            ["Why doesn't `@Transactional` work when I call the method from the same class?", "Because of **self-invocation**. The transaction logic lives in the **proxy**, but `this.method()` calls the raw object directly, so no interceptor runs. Fix it by moving the method into another bean, injecting the proxy of the bean itself, or using AspectJ mode. This applies to `@Async`, `@Cacheable` and `@PreAuthorize` too."],
            ["Spring AOP vs AspectJ?", "**Spring AOP**: proxy-based, runtime, only method executions on Spring beans, simple to set up. **AspectJ**: weaves bytecode at compile or load time, so it supports fields, constructors, self-invocation and non-Spring objects, but needs a special compiler or agent. Spring uses AspectJ's annotation syntax (`@Aspect`, pointcut expressions) for its own AOP."]
          ],
          hood: {
            impl: "`AnnotationAwareAspectJAutoProxyCreator` (a `BeanPostProcessor`) builds a `ProxyFactory` with the matching advisors in `postProcessAfterInitialization`.",
            diagram: `caller ──► OrderService (CGLIB proxy, what was injected)
              │
              ▼
     ┌──────────────────────────────────┐
     │ interceptor chain                │
     │  1. TransactionInterceptor ──────┼─► begin tx
     │  2. your @Around aspects         │
     └───────────────┬──────────────────┘
                     ▼
     raw OrderService.placeOrder()
           │
           └── this.audit()  ──► raw audit()   ✗ no proxy, no advice
                     │
                     ▼ (returns / throws)
     TransactionInterceptor ──► commit or rollback`,
            points: [
              "The interceptor chain is ordered. Use `@Order` on aspects, and `@EnableTransactionManagement(order = ...)` if you need custom advice inside or outside the transaction.",
              "`AopUtils.isAopProxy(bean)` and `AopTestUtils.getTargetObject(proxy)` help check what you actually got injected."
            ]
          }
        },
        {
          id: "transactional", t: "@Transactional basics", level: "mid",
          tldr: "A proxy opens a transaction before the method and commits or rolls back after it; know the defaults and the traps.",
          points: [
            "`@Transactional` on a class or public method makes the proxy call `PlatformTransactionManager` to **begin** a transaction, run the method, then **commit**, or **roll back** if an exception escapes.",
            "Default rollback: on **`RuntimeException` and `Error`** only. **Checked exceptions commit** unless you add `rollbackFor = Exception.class`.",
            "Default **propagation** is `REQUIRED` (join the existing transaction or start one). `REQUIRES_NEW` suspends the outer one and runs independently. Use it for audit logs that must survive a rollback.",
            "`readOnly = true` is a hint. Hibernate skips dirty checking and flushing, and some drivers or databases route to replicas or optimise. Use it on query methods.",
            "Traps: self-invocation, `private`/`final` methods (CGLIB proxies can't intercept them; protected and package-private methods work since Spring 6.0), catching the exception inside the method (nothing to roll back on), and slow remote calls inside a transaction (holds DB connections and locks)."
          ],
          table: {
            title: "Propagation",
            head: ["Propagation", "Existing tx", "No tx"],
            rows: [
              ["`REQUIRED` (default)", "Join it", "Start a new one"],
              ["`REQUIRES_NEW`", "Suspend it, start a new one", "Start a new one"],
              ["`NESTED`", "Savepoint inside it", "Start a new one"],
              ["`SUPPORTS`", "Join it", "Run without a tx"],
              ["`MANDATORY`", "Join it", "Throw an exception"],
              ["`NOT_SUPPORTED`", "Suspend it, run without", "Run without a tx"],
              ["`NEVER`", "Throw an exception", "Run without a tx"]
            ]
          },
          code: {
            title: "Typical usage and the classic traps",
            src: `@Service
@Transactional(readOnly = true)                 // default for all methods in the class
class AccountService {
    private final AccountRepository accounts;
    private final AuditService audit;
    AccountService(AccountRepository accounts, AuditService audit) {
        this.accounts = accounts;
        this.audit = audit;
    }

    @Transactional                               // read-write; REQUIRED
    public void transfer(long from, long to, BigDecimal amount) {
        Account a = accounts.findById(from).orElseThrow();
        Account b = accounts.findById(to).orElseThrow();
        a.withdraw(amount);                       // dirty checking: no save() needed
        b.deposit(amount);
        audit.record("transfer " + amount);       // REQUIRES_NEW: survives a rollback
    }                                             // commit here (flush + commit)

    @Transactional(rollbackFor = IOException.class)
    public void importFile(Path file) throws IOException { ... }

    public void bulk() {
        transfer(1, 2, BigDecimal.TEN);           // ✗ self-invocation: no new tx boundary
    }
}

@Service
class AuditService {
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String msg) { ... }
}`
          },
          tips: [
            "If an inner `REQUIRED` method throws and the outer method catches the exception, the shared transaction is already **marked rollback-only**. The outer commit then fails with `UnexpectedRollbackException`.",
            "Keep transactions short. Do HTTP calls and message publishing outside them, or use `@TransactionalEventListener(phase = AFTER_COMMIT)` or an outbox table."
          ],
          qa: [
            ["How does `@Transactional` work?", "It's **AOP**. The bean is wrapped in a proxy whose `TransactionInterceptor` asks the `PlatformTransactionManager` (e.g. `JpaTransactionManager`) to begin or join a transaction, binds the connection to the current thread, calls your method, then commits, or rolls back on a runtime exception. Repositories in the same thread reuse that connection."],
            ["Which exceptions cause a rollback?", "By default **unchecked** ones (`RuntimeException` and subclasses) and `Error`. **Checked** exceptions **commit**. Change it with `rollbackFor` / `noRollbackFor`. Many teams set `rollbackFor = Exception.class` or only use unchecked exceptions."],
            ["`REQUIRED` vs `REQUIRES_NEW`?", "**`REQUIRED`** joins the caller's transaction, so everything commits or rolls back together. **`REQUIRES_NEW`** suspends the caller's transaction and runs in a **separate** one with its own connection that commits independently. Use it for things like audit logs. Watch out for connection-pool exhaustion and deadlocks with the suspended outer transaction."],
            ["List reasons `@Transactional` may silently not work.", "1) **Self-invocation** (`this.method()`). 2) Method is `private` or `final`, or the class is `final`. 3) The bean isn't Spring-managed (created with `new`). 4) A **checked exception** is thrown (commits by default). 5) The exception is **caught** inside the method. 6) The wrong transaction manager is used when there are several data sources. 7) Work runs on another thread (`@Async`, `CompletableFuture`), which doesn't share the transaction."]
          ]
        }
      ]
    },
    {
      g: "Security, testing & production",
      items: [
        {
          id: "security", t: "Spring Security: filter chain & JWT resource server", level: "adv",
          tldr: "Security is a chain of servlet filters in front of your app; you configure it with `SecurityFilterChain` beans.",
          points: [
            "The servlet container calls **`DelegatingFilterProxy`**, which hands off to the **`FilterChainProxy`** bean. That picks the **first `SecurityFilterChain`** whose matcher fits the request and runs its ordered filters.",
            "Key filters: `SecurityContextHolderFilter`, `CsrfFilter`, the authentication filters (`UsernamePasswordAuthenticationFilter`, `BearerTokenAuthenticationFilter`, `BasicAuthenticationFilter`), `ExceptionTranslationFilter` (turns failures into 401/403) and `AuthorizationFilter` (last).",
            "**Authentication** (who are you?) goes through `AuthenticationManager` → `ProviderManager` → `AuthenticationProvider`s. The result is stored in the thread-local **`SecurityContextHolder`**. **Authorization** (what may you do?) is URL rules plus method security (`@EnableMethodSecurity` + `@PreAuthorize`).",
            "Configure with a **`SecurityFilterChain` @Bean** and the **lambda DSL**. `WebSecurityConfigurerAdapter` was removed in Security 6, and Security 7 (Boot 4) removed the old `.and()` chaining style.",
            "**JWT resource server**: add the OAuth2 resource-server starter, set `spring.security.oauth2.resourceserver.jwt.issuer-uri`, and call `oauth2ResourceServer(o -> o.jwt(...))`. Spring fetches the issuer's public keys (JWKS), checks the signature, `exp` and `iss`, and maps `scope` claims to `SCOPE_xxx` authorities.",
            "For stateless token APIs: `SessionCreationPolicy.STATELESS`, and CSRF can be disabled because no cookies carry authentication. Store passwords with `BCryptPasswordEncoder` or `DelegatingPasswordEncoder`, never in plain text."
          ],
          code: [
            {
              title: "The filter-chain idea in plain Java (runnable)",
              src: `import java.util.List;
import java.util.Map;

public class Main {
    record Request(String path, String authorization) {}
    record User(String name, String role) {}

    interface Filter { void doFilter(Request req, Chain chain); }

    // Like SecurityContextHolder: per-thread storage of the current user.
    static final ThreadLocal<User> CONTEXT = new ThreadLocal<>();
    static final Map<String, User> TOKENS = Map.of("t-alice", new User("alice", "USER"),
                                                   "t-root", new User("root", "ADMIN"));

    static class Chain {
        private final List<Filter> filters;
        private int pos = 0;
        Chain(List<Filter> filters) { this.filters = filters; }
        void next(Request req) {
            if (pos < filters.size()) filters.get(pos++).doFilter(req, this);
            else System.out.println("  -> controller handles " + req.path() + " for " + CONTEXT.get().name());
        }
    }

    static final Filter bearerAuth = (req, chain) -> {
        String h = req.authorization();
        if (h != null && h.startsWith("Bearer ")) {
            User u = TOKENS.get(h.substring(7));
            if (u == null) { System.out.println("  401 invalid token"); return; }
            CONTEXT.set(u);
        }
        chain.next(req);
    };

    static final Filter authorization = (req, chain) -> {
        User u = CONTEXT.get();
        if (u == null) { System.out.println("  401 authentication required"); return; }
        if (req.path().startsWith("/admin") && !u.role().equals("ADMIN")) {
            System.out.println("  403 forbidden for " + u.name()); return;
        }
        chain.next(req);
    };

    public static void main(String[] args) {
        List<Request> requests = List.of(
            new Request("/orders", null),
            new Request("/orders", "Bearer t-alice"),
            new Request("/admin/users", "Bearer t-alice"),
            new Request("/admin/users", "Bearer t-root"),
            new Request("/orders", "Bearer forged"));
        for (Request r : requests) {
            System.out.println(r.path() + " [" + r.authorization() + "]");
            try { new Chain(List.of(bearerAuth, authorization)).next(r); }
            finally { CONTEXT.remove(); }      // always clear per-thread state
        }
    }
}`,
              out: `/orders [null]
  401 authentication required
/orders [Bearer t-alice]
  -> controller handles /orders for alice
/admin/users [Bearer t-alice]
  403 forbidden for alice
/admin/users [Bearer t-root]
  -> controller handles /admin/users for root
/orders [Bearer forged]
  401 invalid token`
            },
            {
              title: "SecurityFilterChain for a JWT-protected API",
              src: `@Configuration
@EnableMethodSecurity                                    // enables @PreAuthorize
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        http
            .securityMatcher("/api/**")
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.GET, "/api/products/**").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/orders").hasAuthority("SCOPE_orders:write")
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth -> oauth.jwt(Customizer.withDefaults()))
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable());                   // stateless bearer tokens, no cookies
        return http.build();
    }
}

@Service
class RefundService {
    @PreAuthorize("hasRole('SUPPORT') or #order.ownerId == authentication.name")
    void refund(Order order) { ... }
}`
            },
            {
              title: "application.yml",
              lang: "yaml",
              src: `spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://auth.example.com/realms/shop   # keys found via OIDC discovery`
            }
          ],
          tips: [
            "`hasRole('ADMIN')` checks for the authority `ROLE_ADMIN`; `hasAuthority('ADMIN')` checks the exact string. Mixing them up is the most common 403 bug.",
            "Rule order matters inside `authorizeHttpRequests`. Put specific matchers first and `anyRequest()` last.",
            "With only the security starter and no config, Boot secures every endpoint and logs a generated password for the user `user`. That's for development only."
          ],
          qa: [
            ["Explain the Spring Security architecture.", "It's a chain of **servlet filters**. `DelegatingFilterProxy` bridges the servlet container to the **`FilterChainProxy`** bean, which chooses the matching **`SecurityFilterChain`** and runs its filters in order. Authentication filters build an `Authentication` and pass it to the `AuthenticationManager`. On success it goes into the thread-local `SecurityContextHolder`. `AuthorizationFilter` then checks access, and `ExceptionTranslationFilter` turns failures into 401 or 403."],
            ["How does JWT authentication work with a Spring resource server?", "The client sends `Authorization: Bearer <jwt>`. `BearerTokenAuthenticationFilter` extracts it, and a **`JwtDecoder`** verifies the **signature** with the issuer's public keys (fetched from the JWKS endpoint and cached) and validates `exp`, `nbf` and `iss`. `JwtAuthenticationConverter` maps claims (by default `scope`/`scp` → `SCOPE_x`) to authorities. No session is created; every request is checked on its own."],
            ["Authentication vs authorization?", "**Authentication** verifies identity (password, token, certificate); failure is **401 Unauthorized**. **Authorization** decides whether that identity may do the action (roles, scopes, ownership); failure is **403 Forbidden**."],
            ["When is it safe to disable CSRF?", "When the API is **stateless** and the browser does **not** send credentials automatically, e.g. bearer tokens in the `Authorization` header. CSRF attacks rely on cookies being attached automatically. If you use session cookies (server-rendered apps, or SPAs with cookie sessions), keep CSRF protection on."],
          ],
          hood: {
            impl: "`FilterChainProxy` holds a `List<SecurityFilterChain>`; each chain has a `RequestMatcher` and its own ordered filter list.",
            diagram: `HTTP request
    │
    ▼  Servlet container filters
┌────────────────────────────┐
│ DelegatingFilterProxy      │  (servlet filter, looks up bean)
└─────────────┬──────────────┘
              ▼
┌────────────────────────────┐   first chain whose matcher fits:
│ FilterChainProxy           │──► chain #1 /api/**  (JWT, stateless)
└─────────────┬──────────────┘    chain #2 /**      (form login)
              ▼
  SecurityContextHolderFilter
  CsrfFilter
  BearerTokenAuthenticationFilter ──► AuthenticationManager
  ExceptionTranslationFilter            └► JwtDecoder (JWKS)
  AuthorizationFilter ──► 403 / 401
              │
              ▼
      DispatcherServlet ──► @RestController`,
            points: [
              "Several `SecurityFilterChain` beans are normal (API vs web UI vs actuator). Order them with `@Order` and give each a `securityMatcher`.",
              "`SecurityContextHolder` uses a `ThreadLocal` by default, so the context doesn't follow you to `@Async` threads unless you wrap the executor with `DelegatingSecurityContextExecutor`."
            ]
          }
        },
        {
          id: "testing", t: "Testing: @SpringBootTest, slices, MockMvc & Testcontainers", level: "mid",
          tldr: "Unit-test plain classes, use slices for one layer, and save the full context with real infrastructure for integration tests.",
          points: [
            "**Unit tests** need no Spring: with constructor injection you call `new Service(mock)` with Mockito. They are the fastest and should be the majority.",
            "**`@SpringBootTest`** starts the full application context. Add `webEnvironment = RANDOM_PORT` for a real server. In Boot 4, add `@AutoConfigureMockMvc` (or `@AutoConfigureRestTestClient`) explicitly to get `MockMvc` or a test client.",
            "**Slices** load only part of the app: **`@WebMvcTest`** (controllers, advice, filters, Jackson; no services, so mock them), **`@DataJpaTest`** (JPA repositories + `TestEntityManager`; transactional and rolled back after each test), `@JsonTest`, `@RestClientTest`, `@WebFluxTest`.",
            "Replace a bean with a mock using **`@MockitoBean`** (Spring Framework 6.2+). `@MockBean` was deprecated in Boot 3.4 and **removed in Boot 4**.",
            "**Testcontainers** runs a real database or broker in Docker. With **`@ServiceConnection`** (Boot 3.1+), Boot reads the container's URL and credentials automatically, so you don't need `@DynamicPropertySource`.",
            "Spring **caches contexts** between test classes with the same configuration. Every different `@MockitoBean` set or set of properties creates a new context, which slows the suite."
          ],
          table: {
            head: ["Annotation", "Loads", "Use for"],
            rows: [
              ["(none) + Mockito", "Nothing", "Business logic, fastest"],
              ["`@WebMvcTest(X.class)`", "MVC infra + controller X", "Mapping, validation, JSON, status codes"],
              ["`@DataJpaTest`", "JPA, repositories, DataSource", "Queries, mappings, constraints"],
              ["`@JsonTest`", "Jackson setup", "Serialisation format"],
              ["`@SpringBootTest`", "Everything", "End-to-end wiring, integration"]
            ]
          },
          code: [
            {
              title: "Controller slice with MockMvc",
              src: `@WebMvcTest(OrderController.class)
class OrderControllerTest {
    @Autowired MockMvc mvc;
    @MockitoBean OrderService service;              // replaces the real bean in the context

    @Test
    void returns404WhenMissing() throws Exception {
        when(service.find(42L)).thenThrow(new OrderNotFoundException(42L));

        mvc.perform(get("/api/orders/42"))
           .andExpect(status().isNotFound())
           .andExpect(jsonPath("$.title").value("Order not found"));
    }

    @Test
    void rejectsInvalidBody() throws Exception {
        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                .content("{\\"customerId\\": null, \\"items\\": []}"))
           .andExpect(status().isBadRequest());
    }
}`
            },
            {
              title: "Repository test against real Postgres (Testcontainers)",
              src: `@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)   // don't swap in H2
@Testcontainers
class OrderRepositoryTest {
    @Container
    @ServiceConnection                                  // Boot wires the DataSource to it
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:17");

    @Autowired OrderRepository repo;

    @Test
    void findsPaidOrders() {
        repo.save(new Order("PAID"));
        assertThat(repo.findByStatus("PAID")).hasSize(1);
    }                                                   // rolled back after the test
}`
            }
          ],
          tips: [
            "Test against the **same database engine** as production. H2's SQL dialect differs, so queries can pass on H2 and fail on Postgres.",
            "In Boot 4, test support is modular too. Add the matching test starter (e.g. `spring-boot-starter-webmvc-test`, `spring-boot-starter-data-jpa-test`), and note that the slice annotations moved to technology-specific packages."
          ],
          qa: [
            ["`@SpringBootTest` vs `@WebMvcTest`?", "`@SpringBootTest` loads the **whole** application context: slow, but it tests the real wiring. `@WebMvcTest` loads only the **web layer** (controllers, advice, filters, converters) with `MockMvc`, and you mock services with `@MockitoBean`. Use the slice for HTTP contract details like status codes, validation and JSON, and a few full tests for integration."],
            ["Why use Testcontainers instead of H2?", "It runs the **real** database (or Kafka, Redis…) in Docker, so SQL dialect, constraints, JSON columns and migrations behave as in production. With **`@ServiceConnection`** Boot configures the connection automatically. The cost is Docker on the CI agent and a few seconds of startup, which you reduce by reusing containers across tests."],
            ["`@MockBean` vs `@MockitoBean`?", "Both put a Mockito mock into the Spring context in place of a real bean. **`@MockitoBean`** is Spring Framework's version (6.2+). Boot's **`@MockBean`** was deprecated in 3.4 and removed in Boot 4. Use `@MockitoSpyBean` for spies. For plain unit tests without Spring, use Mockito's own `@Mock`."],
            ["Your test suite got slow. What do you check?", "**Context caching**: count how many distinct contexts start. Different mocks, properties or profiles per class each create one. Standardise test base classes, use slices instead of `@SpringBootTest`, push logic into plain unit tests, and reuse Testcontainers (static containers or a singleton pattern)."]
          ]
        },
        {
          id: "actuator", t: "Actuator: health, metrics & production endpoints", level: "basic",
          tldr: "Actuator adds HTTP/JMX endpoints for health, metrics, info and diagnostics; expose only what you need.",
          points: [
            "Add `spring-boot-starter-actuator`. Endpoints live under `/actuator`. Over HTTP, **only `health` is exposed by default**; expose others with `management.endpoints.web.exposure.include`.",
            "Useful endpoints: `health`, `info`, `metrics`, `prometheus` (with `micrometer-registry-prometheus`), `loggers` (change log levels at runtime), `env`, `beans`, `conditions`, `mappings`, `threaddump`, `heapdump`.",
            "**Health** combines `HealthIndicator`s (DB, disk, Redis…) into UP/DOWN. Kubernetes probes use the **liveness** and **readiness** groups at `/actuator/health/liveness` and `/readiness`; Boot 4 enables these probe groups by default.",
            "**Metrics** come from **Micrometer**, a vendor-neutral facade (Prometheus, Datadog, OTLP…). HTTP requests, JVM, pools and caches are instrumented automatically. Tracing uses Micrometer Tracing / OpenTelemetry (Boot 4 adds `spring-boot-starter-opentelemetry`).",
            "Secure it: sensitive endpoints (`env`, `heapdump`, `beans`) leak secrets and internals. Put them behind auth or a separate `management.server.port` that isn't public."
          ],
          code: [
            {
              title: "Typical production config",
              lang: "yaml",
              src: `management:
  server:
    port: 8081                      # not exposed through the public load balancer
  endpoints:
    web:
      exposure:
        include: health,info,prometheus,loggers
  endpoint:
    health:
      show-details: when-authorized
  metrics:
    tags:
      application: shop`
            },
            {
              title: "Custom health indicator and a business metric",
              src: `@Component
class PaymentProviderHealth implements HealthIndicator {
    private final PaymentClient client;
    PaymentProviderHealth(PaymentClient client) { this.client = client; }

    @Override
    public Health health() {
        return client.ping()
            ? Health.up().withDetail("provider", "stripe").build()
            : Health.down().withDetail("provider", "stripe").build();
    }
}

@Service
class CheckoutService {
    private final Counter orders;
    CheckoutService(MeterRegistry registry) {
        this.orders = Counter.builder("shop.orders.placed").tag("channel", "web").register(registry);
    }
    void place() { orders.increment(); }
}`
            }
          ],
          tips: [
            "Don't put external dependencies in the **liveness** check. If the DB is down, restarting every pod won't fix it. Put them in **readiness** so traffic stops instead.",
            "`/actuator/loggers/com.acme` with POST `{\"configuredLevel\":\"DEBUG\"}` changes the log level without a restart, which is useful during incidents."
          ],
          qa: [
            ["What is Spring Boot Actuator?", "A module that adds **production-ready endpoints**: health checks, metrics (via Micrometer), app info, environment, beans, log levels, thread and heap dumps. It's how load balancers, Kubernetes and monitoring systems observe the app. Only `health` is exposed over HTTP by default."],
            ["How do liveness and readiness differ?", "**Liveness**: is the process healthy, or should it be restarted (e.g. deadlocked)? **Readiness**: can it take traffic right now (warmed up, dependencies reachable)? Kubernetes restarts the pod on liveness failure and only removes it from the Service on readiness failure, so external dependencies belong in readiness."],
            ["How do you add a custom metric?", "Inject Micrometer's **`MeterRegistry`** and register a `Counter`, `Timer`, `Gauge` or `DistributionSummary` with a name and **low-cardinality** tags. You can also use `@Timed`/`@Counted` or the Observation API. It's exported to whatever backend is configured, e.g. `/actuator/prometheus` for Prometheus to scrape."]
          ]
        },
        {
          id: "boot-versions", t: "Spring Boot 3.x & 4 changes (Jakarta, Java 17, virtual threads, native)", level: "adv",
          tldr: "Boot 3 moved to Java 17 and Jakarta EE; 3.2 added virtual threads; Boot 4 brought Framework 7, Jackson 3 and modular jars.",
          points: [
            "**Boot 3.0 (Nov 2022)**: Spring Framework 6, **Java 17 baseline**, **Jakarta EE 9/10** (`javax.*` → `jakarta.*` for servlet, persistence, validation), GA **GraalVM native image** support with AOT processing, `ProblemDetail`, Micrometer Observation and Micrometer Tracing (replacing Spring Cloud Sleuth).",
            "**Boot 3.1**: Testcontainers `@ServiceConnection` and Docker Compose support. **Boot 3.2 (Nov 2023)**: **virtual threads** via `spring.threads.virtual.enabled=true` on Java 21, plus `RestClient` and `JdbcClient`.",
            "**Boot 4.0 (Nov 2025)**: Spring Framework 7, **Jakarta EE 11** / Servlet 6.1, still **Java 17 minimum** (newest LTS recommended), **Jackson 3** (`tools.jackson` packages), JSpecify null-safety annotations, API versioning, HTTP service client auto-config, and Spring Security 7.",
            "Boot 4 also **modularised** Boot into smaller jars, renamed some starters (`starter-web` → `starter-webmvc`, `starter-aop` → `starter-aspectj`), dropped **Undertow**, removed APIs deprecated in 3.x (e.g. `@MockBean`), and needs GraalVM 25+ for native images.",
            "**Native images**: AOT processing at build time plus GraalVM compile the app into a native executable. Startup is in milliseconds and memory is lower, but builds are slow, peak throughput can be lower than a warmed JIT, and reflection or dynamic proxies need **hints**.",
            "**Virtual threads**: cheap JVM-managed threads. With the property on, Tomcat and `@Async` executors use them, so blocking I/O no longer ties up a scarce platform thread. Watch for **pinning** (mostly fixed in Java 24 for `synchronized`) and for overloading downstream pools such as DB connections."
          ],
          table: {
            head: ["Version", "Released", "Key changes"],
            rows: [
              ["Boot 2.7", "May 2022", "Last 2.x; Java 8 baseline; `javax.*`"],
              ["Boot 3.0", "Nov 2022", "Java 17, Jakarta EE 9/10, Framework 6, native images, ProblemDetail"],
              ["Boot 3.1", "May 2023", "Testcontainers `@ServiceConnection`, Docker Compose support"],
              ["Boot 3.2", "Nov 2023", "Virtual threads, `RestClient`, `JdbcClient`"],
              ["Boot 3.4", "Nov 2024", "`@MockitoBean` era (`@MockBean` deprecated), structured logging"],
              ["Boot 4.0", "Nov 2025", "Framework 7, Jakarta EE 11, Jackson 3, modular starters, Security 7"]
            ]
          },
          code: [
            {
              title: "Virtual threads in plain Java 21 (runnable)",
              src: `import java.time.Duration;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.IntStream;

public class Main {
    public static void main(String[] args) throws Exception {
        long start = System.nanoTime();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<Integer>> results = IntStream.range(0, 10_000)
                .mapToObj(i -> executor.submit(() -> {
                    Thread.sleep(Duration.ofMillis(200));   // pretend blocking I/O
                    return 1;
                }))
                .toList();
            int done = 0;
            for (Future<Integer> f : results) done += f.get();
            System.out.println("blocking tasks finished: " + done);
        }
        long ms = Duration.ofNanos(System.nanoTime() - start).toMillis();
        System.out.println("took < 5s (one by one would be ~2000s): " + (ms < 5_000));
        System.out.println("virtual: " + Thread.ofVirtual().unstarted(() -> {}).isVirtual());
    }
}`,
              out: `blocking tasks finished: 10000
took < 5s (one by one would be ~2000s): true
virtual: true`
            },
            {
              title: "Turning it on in Boot, and building a native image",
              lang: "yaml",
              src: `# application.yml (Boot 3.2+, Java 21+)
spring:
  threads:
    virtual:
      enabled: true        # Tomcat request threads, @Async, schedulers use virtual threads

# Native image (GraalVM installed):
#   ./mvnw -Pnative native:compile        -> target/<app> executable
#   ./mvnw spring-boot:build-image -Pnative   -> container image via Buildpacks`
            }
          ],
          tips: [
            "Migrating 2.x → 3: go to 2.7 first, fix deprecations, then switch `javax` → `jakarta` (OpenRewrite recipes automate most of it). For 3 → 4, upgrade to the latest 3.5.x first; `spring-boot-properties-migrator` reports renamed properties at startup.",
            "Virtual threads don't make CPU-bound work faster. They help when threads mostly **wait** on I/O."
          ],
          qa: [
            ["What were the major changes in Spring Boot 3?", "Java **17 baseline**, Spring Framework 6, and the move from **`javax.*` to `jakarta.*`** (Jakarta EE 9+), which is the biggest migration task. It also brought first-class **GraalVM native image** support through AOT, `ProblemDetail` error responses, and the Micrometer Observation API for metrics and tracing. 3.2 added **virtual threads**, `RestClient` and `JdbcClient`."],
            ["What's new in Spring Boot 4?", "Built on **Spring Framework 7** and **Jakarta EE 11**, still Java 17+. **Jackson 3** is the default JSON library. The codebase is **modular**, so starters are more fine-grained (`spring-boot-starter-webmvc`). It added JSpecify null-safety, built-in **API versioning**, auto-configured HTTP service clients, and Spring Security 7. Undertow support and APIs deprecated in 3.x (like `@MockBean`) were removed."],
            ["How do virtual threads help a Spring MVC app?", "Normally each request holds a **platform thread** (default Tomcat max is 200), and threads waiting on DB or HTTP calls limit concurrency. With `spring.threads.virtual.enabled=true`, each request runs on a **virtual thread** that unmounts from its carrier while blocked, so thousands of concurrent blocking requests are cheap, with plain imperative code. The bottleneck moves to downstream limits such as the DB connection pool."],
            ["Pros and cons of a Spring Boot native image?", "**Pros**: startup in tens of milliseconds, much lower memory, a small self-contained executable. Great for serverless and scale-to-zero. **Cons**: long, memory-hungry builds; a closed-world assumption (reflection, proxies and resources need hints, and some libraries don't work); no JIT, so peak throughput can be lower; and slower debugging. Many teams use **CRaC** or class data sharing (CDS) instead for faster JVM startup."]
          ]
        }
      ]
    }
  ]
});
