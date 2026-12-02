/* Dev Recall — Spring Data JPA & Hibernate interview cheat sheet.
   Sources consulted: Spring Data JPA reference (docs.spring.io), Spring Framework transaction docs,
   Spring Boot SQL/JPA docs, Hibernate ORM 6.6 / 7.0 user and migration guides, Jakarta Persistence 3.2 spec,
   and common question lists (GeeksforGeeks, InterviewBit, Baeldung, vladmihalcea.com). Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "jpa-hibernate",
  module: "backend",
  title: "Spring Data JPA & Hibernate",
  sub: "Entities, persistence context, relationships, N+1, @Transactional, locking and caching",
  lang: "java",
  intro: "Every Java backend interview has a JPA round. Interviewers check that you understand **what Hibernate does behind your repository calls**: the persistence context, dirty checking, lazy loading, the N+1 problem and how `@Transactional` really works through proxies. Senior rounds add locking, caching and performance tuning. Read the 15-minute revision first, then use **Quiz** mode and answer out loud. The SQL snippets show the query shapes Hibernate generates.",
  quick: [
    "**JPA** (Jakarta Persistence) is the spec, **Hibernate** is the most used implementation, and **Spring Data JPA** adds repositories on top of JPA. Spring Boot 4 ships Hibernate 7 (Jakarta Persistence 3.2); Boot 3 used Hibernate 6.",
    "Entity states: **transient** (new), **managed** (tracked by the persistence context), **detached** (context closed), **removed** (delete scheduled for flush).",
    "The **persistence context** is the first-level cache: one Java object per row per `EntityManager`. `find()` checks it before hitting the DB. It is always on and scoped to the transaction in Spring.",
    "**Dirty checking**: at flush, Hibernate compares each managed entity with its loaded snapshot and issues UPDATEs. You do not need `save()` for a managed entity.",
    "**Flush** sends SQL to the DB; **commit** makes it permanent. Default `FlushModeType.AUTO` flushes before commit and before queries that touch dirty tables.",
    "Spring Data `save()` calls `persist()` if the entity is new (null id or null version), otherwise `merge()`. `merge()` returns a **new managed copy**; always use the returned object.",
    "Default fetch: `@ManyToOne`/`@OneToOne` are **EAGER**, `@OneToMany`/`@ManyToMany` are **LAZY**. Best practice: make everything LAZY and fetch per use case.",
    "The **owning side** holds the foreign key. In a bidirectional one-to-many, `@ManyToOne` owns it and `@OneToMany(mappedBy = ...)` is the inverse side. Only the owning side is written to the DB.",
    "**orphanRemoval** deletes a child that is removed from the parent's collection. `CascadeType.REMOVE` only deletes children when the parent itself is deleted.",
    "**N+1**: 1 query for N parents plus 1 query per parent for a lazy association. Fix with `JOIN FETCH`, `@EntityGraph`, `@BatchSize`/`default_batch_fetch_size`, or DTO projections.",
    "`LazyInitializationException` = touching an uninitialized lazy proxy after the session closed. Fix by fetching what you need inside the transaction, not with EAGER or OSIV.",
    "`@Transactional` works through a **proxy**: self-invocation, `private` methods and calls from the same class skip it. It rolls back on `RuntimeException`/`Error` only, not checked exceptions (unless configured).",
    "Propagation: `REQUIRED` (default, join or create), `REQUIRES_NEW` (suspend and start a new tx), `NESTED` (savepoint), `MANDATORY`, `SUPPORTS`, `NOT_SUPPORTED`, `NEVER`.",
    "**Optimistic locking** = `@Version` column + `UPDATE ... WHERE version = ?`; 0 rows updated means a conflict. **Pessimistic** = `SELECT ... FOR UPDATE` via `@Lock(PESSIMISTIC_WRITE)`.",
    "Caches: L1 per persistence context (always), **L2** shared per `SessionFactory` (opt-in, by id), **query cache** stores result ids (opt-in, invalidated on any table change).",
    "Set `spring.jpa.open-in-view=false` for REST APIs, use `GenerationType.SEQUENCE` with JDBC batching, read with DTO projections, and use `@Transactional(readOnly = true)` for queries."
  ],
  groups: [
    {
      g: "Foundations & mapping",
      items: [
        {
          id: "jpa-vs-hibernate", t: "JPA vs Hibernate vs Spring Data JPA", level: "basic",
          tldr: "JPA is the specification, Hibernate implements it, and Spring Data JPA generates repositories that call JPA for you.",
          points: [
            "**JPA / Jakarta Persistence** is a specification: annotations (`@Entity`, `@Id`, `@OneToMany`), the `EntityManager` API and JPQL. Since 3.0 the package is `jakarta.persistence`, not `javax.persistence`.",
            "**Hibernate ORM** is a JPA provider (others: EclipseLink). It also has extras outside the spec: `@BatchSize`, `@DynamicUpdate`, `@SoftDelete`, `StatelessSession`, Envers.",
            "**Spring Data JPA** sits on top. You declare an interface like `UserRepository extends JpaRepository<User, Long>` and Spring creates the implementation (`SimpleJpaRepository`) at startup.",
            "Layers: your code → Spring Data repository → `EntityManager` (JPA) → Hibernate `Session` → JDBC → database. Each layer is a leaky abstraction, so you still need to know SQL.",
            "Versions now: Spring Boot 4 uses Hibernate 7 (Jakarta Persistence 3.2). Spring Boot 3 used Hibernate 6. Hibernate 7 removed the old `Session.save/update/saveOrUpdate`."
          ],
          table: {
            head: ["", "JDBC / JdbcClient", "JPA + Hibernate", "Spring Data JPA"],
            rows: [
              ["What it is", "Low-level SQL API", "ORM spec + implementation", "Repository abstraction over JPA"],
              ["You write", "SQL + row mapping", "Entities, JPQL, `EntityManager` calls", "Interfaces, method names, `@Query`"],
              ["Change tracking", "None", "Persistence context + dirty checking", "Same (it uses JPA underneath)"],
              ["Best for", "Reports, bulk SQL, full control", "Rich domain models with relationships", "CRUD-heavy services, less boilerplate"],
              ["Main risk", "Boilerplate", "Hidden queries (N+1), lazy errors", "Same as JPA, plus magic method names"]
            ]
          },
          code: {
            title: "Minimal Spring Data JPA setup",
            src: `@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    protected User() { }                 // JPA needs a no-arg constructor
    public User(String email) { this.email = email; }
    // getters ...
}

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);   // query derived from the name
}

@Service
public class UserService {
    private final UserRepository users;
    public UserService(UserRepository users) { this.users = users; }

    @Transactional
    public User register(String email) {
        return users.save(new User(email));
    }
}`
          },
          tips: [
            "Do not say “Spring Data JPA is an ORM”. It is a repository layer; Hibernate is the ORM doing the mapping.",
            "Mixing `javax.persistence` and `jakarta.persistence` imports after a Boot 2 → 3 upgrade is a common cause of “Not a managed type” errors."
          ],
          qa: [
            ["What is the difference between JPA, Hibernate and Spring Data JPA?", "**JPA** is a specification: a set of interfaces and annotations for object-relational mapping. **Hibernate** is an implementation of that spec, plus its own extra features. **Spring Data JPA** is a Spring module that generates repository implementations on top of JPA, so you get CRUD, paging and derived queries without writing DAO code.\nSo the call chain is repository → EntityManager → Hibernate → JDBC."],
            ["What is an ORM and what problem does it solve?", "An **ORM** maps classes to tables and objects to rows. It solves the **object-relational impedance mismatch**: objects have references, inheritance and identity, while tables have foreign keys and flat rows.\nYou get change tracking, lazy loading and portable queries. The cost is less control over the exact SQL, so you must watch the generated queries."],
            ["When would you not use JPA?", "For **bulk data processing**, heavy reporting, or complex SQL (window functions, CTEs, vendor features), plain SQL through `JdbcClient`, jOOQ or native queries is clearer and faster. Many teams mix them: JPA for the domain writes, SQL for read-heavy reports."]
          ]
        },
        {
          id: "entity-mapping", t: "Entity mapping & ID generation", level: "basic",
          tldr: "An entity is a class with `@Entity` and an `@Id`. Pick `SEQUENCE` ids where the DB supports them, because they allow batching.",
          points: [
            "Rules for an entity: `@Entity`, an `@Id`, a **public or protected no-arg constructor**, a top-level class, and **not `final`** (Hibernate subclasses it for lazy proxies). Records cannot be entities, but they are great as DTOs.",
            "Common column annotations: `@Table`, `@Column(nullable, length, unique)`, `@Enumerated(EnumType.STRING)`, `@Lob`, `@Transient` (not persisted), `@Embedded`/`@Embeddable` for value objects like `Address`.",
            "Always use `EnumType.STRING`. The default `ORDINAL` stores 0, 1, 2, so inserting a new enum constant in the middle silently corrupts old data.",
            "`@GeneratedValue` strategies: `AUTO` (provider picks), `IDENTITY` (auto-increment column), `SEQUENCE` (DB sequence), `TABLE` (a counter table), `UUID` (JPA 3.1+).",
            "`IDENTITY` forces Hibernate to run the INSERT **immediately** at `persist()` to learn the id, which **disables JDBC insert batching**. `SEQUENCE` with `allocationSize` (default 50) fetches ids in blocks, so inserts can be batched.",
            "Composite keys use `@EmbeddedId` (an `@Embeddable` key class) or `@IdClass`. The key class must implement `equals`/`hashCode` and be `Serializable`."
          ],
          table: {
            title: "ID generation strategies",
            head: ["Strategy", "How the id is produced", "Batch inserts?", "Use when"],
            rows: [
              ["`IDENTITY`", "DB auto-increment, read back after INSERT", "No", "MySQL without sequences, simple apps"],
              ["`SEQUENCE`", "`nextval` on a sequence, pooled in blocks", "Yes", "PostgreSQL, Oracle, SQL Server, H2: the default choice"],
              ["`TABLE`", "Row in a counter table, updated under a lock", "Yes, but slow", "Almost never (lock contention)"],
              ["`UUID`", "Generated in the app, no DB round trip", "Yes", "Distributed ids, public ids in URLs"],
              ["`AUTO`", "Provider decides (Hibernate 6+: sequence-style)", "Depends", "Prefer being explicit"]
            ]
          },
          code: {
            title: "Typical entity with a pooled sequence, enum and embeddable",
            src: `@Entity
@Table(name = "orders", indexes = @Index(name = "ix_orders_customer", columnList = "customer_id"))
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "order_seq")
    @SequenceGenerator(name = "order_seq", sequenceName = "order_seq", allocationSize = 50)
    private Long id;                         // DB sequence must use INCREMENT BY 50 too

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrderStatus status = OrderStatus.NEW;

    @Embedded
    private Address shippingAddress;         // street, city, zip columns in the same table

    @Transient
    private BigDecimal cachedTotal;          // never stored

    protected Order() { }
}

@Embeddable
public class Address {
    private String street;
    private String city;
    private String zip;
}`
          },
          tips: [
            "The sequence's `INCREMENT BY` must match `allocationSize`. If they differ, Hibernate's pooled optimizer can hand out duplicate or skipped ids.",
            "Gaps in ids are normal (rollbacks, unused pooled values). Never rely on ids being contiguous.",
            "Let Flyway or Liquibase own the schema. Use `spring.jpa.hibernate.ddl-auto=validate` (or `none`) in production, never `update`."
          ],
          qa: [
            ["What are the requirements for a JPA entity class?", "It needs `@Entity`, a primary key with `@Id`, and a **no-arg constructor** that is public or protected. It must be a top-level class and should not be `final`, and persistent fields should not be final, because Hibernate creates **proxy subclasses** for lazy loading and sets fields through reflection."],
            ["IDENTITY vs SEQUENCE: which do you prefer and why?", "**SEQUENCE**. Hibernate can get ids before the INSERT, pool them (`allocationSize`, 50 by default) and then **batch** many INSERTs in one JDBC round trip.\nWith **IDENTITY** the database creates the id during the INSERT, so Hibernate must execute each INSERT immediately at `persist()` and cannot batch them. IDENTITY is fine for MySQL or low-volume tables."],
            ["Why use `EnumType.STRING` instead of the default?", "The default **ORDINAL** stores the enum position. Reordering or inserting a constant changes the meaning of existing rows with no error. **STRING** stores the name, which is safe and readable. The only thing that can break it is renaming a constant, which you handle with a migration."]
          ]
        }
      ]
    },
    {
      g: "Persistence context & entity state",
      items: [
        {
          id: "entity-lifecycle", t: "Entity lifecycle states", level: "basic",
          tldr: "An entity is transient, managed, detached or removed. Only managed entities are tracked and saved automatically.",
          points: [
            "**Transient (new)**: created with `new`, not linked to any persistence context, no row yet. Changes are ignored.",
            "**Managed (persistent)**: in the current persistence context, after `persist()`, `find()`, a query, or `merge()`'s return value. Changes are saved at flush.",
            "**Detached**: was managed, but the context closed (transaction ended), or `detach()`/`clear()` was called. It has an id, but changes are not tracked.",
            "**Removed**: `remove()` was called on a managed entity. The DELETE runs at flush. Calling `persist()` on it again makes it managed again.",
            "Invalid moves throw: `persist()` on a detached entity (Hibernate: “detached entity passed to persist”), `remove()` on a detached entity (`IllegalArgumentException`).",
            "Lifecycle callbacks: `@PrePersist`, `@PostPersist`, `@PreUpdate`, `@PostUpdate`, `@PreRemove`, `@PostRemove`, `@PostLoad`. Put them on the entity or in an `@EntityListeners` class."
          ],
          table: {
            head: ["State", "In persistence context?", "Has DB row?", "Changes saved?"],
            rows: [
              ["Transient", "No", "No", "No"],
              ["Managed", "Yes", "Yes (or INSERT pending)", "Yes, at flush"],
              ["Detached", "No", "Yes", "No (until `merge()`)"],
              ["Removed", "Yes, marked for delete", "Yes, until flush", "DELETE at flush"]
            ]
          },
          code: {
            title: "Walking through the states with EntityManager",
            src: `@Transactional
public void lifecycle(EntityManager em) {
    Product p = new Product("Pen");     // TRANSIENT
    em.persist(p);                      // MANAGED (INSERT queued for flush)
    p.setPrice(10);                     // tracked, no extra call needed

    em.detach(p);                       // DETACHED
    p.setPrice(20);                     // ignored

    Product managed = em.merge(p);      // returns a MANAGED copy; p stays detached
    em.remove(managed);                 // REMOVED (DELETE at flush)
}                                       // commit -> flush -> SQL runs`
          },
          tips: [
            "After the `@Transactional` service method returns, every entity it returned to the controller is **detached**.",
            "`em.clear()` detaches everything, including unflushed changes. Call `flush()` before `clear()` in batch jobs."
          ],
          qa: [
            ["Explain the entity lifecycle states in JPA.", "**Transient**: a plain new object, unknown to JPA. **Managed**: attached to the persistence context, so its changes are tracked and flushed. **Detached**: it has an id and a row, but the context that tracked it is gone, so changes are ignored until you `merge()`. **Removed**: scheduled for deletion; the DELETE runs at flush."],
            ["How does an entity become detached?", "When the **persistence context closes** (in Spring, when the transaction ends), when you call `em.detach(e)` or `em.clear()`, or when the entity is serialized and sent somewhere, like an HTTP response or a cache.\nA common case: a service returns an entity to the controller, and the controller then touches a lazy field."],
            ["What happens if you call `persist()` on a detached entity?", "It fails. Hibernate throws a **`PersistentObjectException`** (“detached entity passed to persist”), which Spring wraps in an `InvalidDataAccessApiUsageException`. You must use `merge()` for detached objects. This often happens when you set an id by hand on a new object and then call `persist()`."]
          ],
          hood: {
            impl: "State transitions are driven by `EntityManager` calls and by the end of the persistence context.",
            diagram: `               persist()               remove()
┌───────────┐ ───────► ┌───────────┐ ───────► ┌───────────┐
│ TRANSIENT │          │  MANAGED  │          │  REMOVED  │
└───────────┘          └───────────┘ ◄─────── └─────┬─────┘
                         │       ▲   persist()      │
  detach() / clear()     │       │ merge() returns  │ flush +
  tx end                 ▼       │ a managed copy   ▼ commit
                       ┌───────────┐              row deleted
                       │ DETACHED  │
                       └───────────┘
find() and query results enter directly as MANAGED`,
            points: [
              "`merge()` never re-attaches the object you pass in. It copies its state onto a managed instance (loading it if needed) and returns that one.",
              "A removed entity is still in the context until flush, so `find()` for it in the same transaction returns `null`."
            ]
          }
        },
        {
          id: "persistence-context", t: "Persistence context & first-level cache", level: "mid",
          tldr: "The persistence context is an identity map of managed entities plus their loaded snapshots. It lives as long as the transaction.",
          points: [
            "Each `EntityManager` (Hibernate `Session`) owns one **persistence context**: a map of `(entity type, id) → managed instance`, plus a snapshot of each entity's loaded state.",
            "**First-level cache**: `find()` and lazy loads by id look in the context first. Two `find(User.class, 1L)` calls return the **same instance** and run one SELECT.",
            "**Identity guarantee**: inside one context there is at most one Java object per row, so `a == b` works for the same id. This gives application-level repeatable reads.",
            "JPQL/Criteria queries **always go to the database**, but rows that are already managed are returned as the existing instance. Its in-memory state is not overwritten.",
            "In Spring, the injected `EntityManager` is a **shared proxy** bound to the current transaction. A new transaction means a new, empty context. It is never shared between threads.",
            "The context grows with every loaded entity. In batch jobs, call `flush()` and `clear()` every N rows, or use a `StatelessSession`, to avoid memory blow-up and slow dirty checks."
          ],
          code: {
            title: "Plain-Java model of what Hibernate does (identity map + snapshot dirty check)",
            src: `import java.util.*;

public class Main {
    static class Book {
        Long id; String title;
        Book(Long id, String title) { this.id = id; this.title = title; }
    }

    // Toy persistence context: identity map + loaded-state snapshots
    static class PersistenceContext {
        final Map<Long, Book> identityMap = new HashMap<>();
        final Map<Long, String> snapshots = new HashMap<>();
        final Map<Long, String> db;
        int selects = 0;
        PersistenceContext(Map<Long, String> db) { this.db = db; }

        Book find(Long id) {
            Book cached = identityMap.get(id);
            if (cached != null) return cached;              // first-level cache hit
            selects++;
            System.out.println("SQL: select * from book where id=" + id);
            Book b = new Book(id, db.get(id));
            identityMap.put(id, b);
            snapshots.put(id, b.title);                     // copy of the loaded state
            return b;
        }

        void flush() {
            for (Book b : identityMap.values()) {
                if (!Objects.equals(b.title, snapshots.get(b.id))) {   // dirty check
                    System.out.println("SQL: update book set title='" + b.title + "' where id=" + b.id);
                    db.put(b.id, b.title);
                    snapshots.put(b.id, b.title);
                }
            }
        }
    }

    public static void main(String[] args) {
        Map<Long, String> db = new HashMap<>(Map.of(1L, "JPA Basics", 2L, "Hibernate Deep Dive"));
        PersistenceContext pc = new PersistenceContext(db);

        Book a = pc.find(1L);
        Book b = pc.find(1L);
        System.out.println("same instance? " + (a == b) + ", selects=" + pc.selects);

        pc.find(2L);
        a.title = "JPA in Practice";   // no save() call
        pc.flush();                     // at commit: one UPDATE
        pc.flush();                     // nothing dirty any more
        System.out.println("db row 1 = " + db.get(1L));
    }
}`,
            out: `SQL: select * from book where id=1
same instance? true, selects=1
SQL: select * from book where id=2
SQL: update book set title='JPA in Practice' where id=1
db row 1 = JPA in Practice`
          },
          tips: [
            "The first-level cache does not help across requests. Each request (transaction) starts empty. For cross-request caching you need the L2 cache or Spring's `@Cacheable`.",
            "A JPQL query returns the managed instance with its **unflushed in-memory state**, not the fresh DB values. Use `em.refresh(e)` to reload from the DB."
          ],
          qa: [
            ["What is the persistence context?", "It is the set of **managed entities** belonging to one `EntityManager`. Hibernate keeps them in an **identity map** keyed by type and id, plus a snapshot of their loaded state. It gives you a first-level cache, the identity guarantee, and **automatic dirty checking** at flush.\nIn Spring it is **transaction-scoped**: it opens with the transaction and closes when it ends."],
            ["What is the first-level cache? Can you disable it?", "It is the persistence context itself. `find()` by id checks it before running a SELECT, so loading the same id twice in one transaction costs one query. It is **always on** and cannot be disabled, because it is how Hibernate tracks changes.\nYou can bypass it with `em.clear()`/`detach()`, `refresh()`, or by using a `StatelessSession` for bulk work."],
            ["If I run the same JPQL query twice in one transaction, how many SQL queries run?", "**Two**. The first-level cache only serves lookups **by id** (`find`, `getReferenceById`, lazy loads). Queries always go to the database. The rows are then matched against the identity map, so you get the **same instances** back and their in-memory state is not overwritten.\nOnly the Hibernate query cache (L2) can skip the second query."]
          ],
          hood: {
            impl: "Hibernate's `StatefulPersistenceContext` keeps an entity map keyed by `EntityKey` (type + id) and an `EntityEntry` holding the loaded state of each entity.",
            diagram: `EntityManager / Session (one per transaction in Spring)
┌──────────────────────────────────────────────────────┐
│ Persistence context                                  │
│ ┌────────────────────┐   ┌─────────────────────────┐ │
│ │ Identity map       │   │ EntityEntry (snapshot)  │ │
│ │ (Book,1) → obj@a1  │──►│ loadedState = [JPA ...] │ │
│ │ (Book,2) → obj@b7  │──►│ status = MANAGED        │ │
│ └────────────────────┘   └─────────────────────────┘ │
│ ActionQueue: inserts │ updates │ coll. ops │ deletes │
└───────────────────────────┬──────────────────────────┘
                            │ flush(): diff state vs snapshot,
                            ▼ run queued SQL in order
                       JDBC → Database`,
            points: [
              "The snapshot is why managed entities cost about twice their memory. Read-only entities (`readOnly = true`, `@Immutable`) skip it.",
              "With **bytecode enhancement** and dirty tracking, entities record which fields changed, so flush does not need to compare every field."
            ]
          }
        },
        {
          id: "dirty-checking-flush", t: "Dirty checking & flush modes", level: "mid",
          tldr: "At flush Hibernate diffs every managed entity against its snapshot and sends the SQL. Flush is not commit.",
          points: [
            "**Dirty checking**: at flush, each managed entity's current values are compared with the loaded snapshot. Changed entities get an UPDATE. You never need `save()` for a managed entity.",
            "**Flush** = write pending changes to the DB inside the current transaction. **Commit** = make them permanent. After a flush, a rollback still undoes everything.",
            "JPA flush modes: `AUTO` (default: flush before commit and before a query that could see pending changes) and `COMMIT` (flush only at commit). Hibernate adds `ALWAYS` and `MANUAL`.",
            "Hibernate is **write-behind**: SQL is queued in an action queue and run at flush in a fixed order: inserts, updates, collection changes, then **deletes last**.",
            "By default Hibernate updates **all columns** (one cached statement per entity). `@DynamicUpdate` writes only changed columns, which helps wide tables and reduces conflicts.",
            "Spring's `@Transactional(readOnly = true)` with Hibernate sets the session flush mode to `MANUAL` and loads entities read-only, so no dirty checking happens."
          ],
          table: {
            title: "Flush modes",
            head: ["Mode", "Flushes before commit?", "Flushes before queries?", "Notes"],
            rows: [
              ["`AUTO` (JPA, default)", "Yes", "Yes, if pending changes may affect the query", "Safe, consistent reads"],
              ["`COMMIT` (JPA)", "Yes", "No", "Queries may see stale data"],
              ["`ALWAYS` (Hibernate)", "Yes", "Yes, every query", "Rarely needed, slower"],
              ["`MANUAL` (Hibernate)", "No, only explicit `flush()`", "No", "Used for read-only transactions"]
            ]
          },
          code: {
            title: "No save() needed, and why delete-then-insert can hit a unique key",
            src: `@Transactional
public void rename(Long id, String newName) {
    Customer c = customerRepository.findById(id).orElseThrow();
    c.setName(newName);           // dirty checking issues UPDATE at commit
}                                 // no customerRepository.save(c) needed

@Transactional
public void replaceEmail(Long userId, String email) {
    UserEmail old = emailRepository.findByUserId(userId).orElseThrow();
    emailRepository.delete(old);
    emailRepository.flush();      // force DELETE now; otherwise the INSERT below
                                  // runs first (deletes are flushed last) and
                                  // violates the unique constraint on email
    emailRepository.save(new UserEmail(userId, email));
}`
          },
          tips: [
            "A constraint violation is often only thrown **at flush/commit**, outside your try/catch. Call `saveAndFlush()` or `flush()` if you need to catch it in the method.",
            "Dirty checking cost grows with the number of managed entities, not with the number changed. Keep contexts small."
          ],
          qa: [
            ["What is dirty checking in Hibernate?", "When the persistence context flushes, Hibernate **compares each managed entity with the snapshot** taken when it was loaded. If any field changed, it generates an UPDATE. So inside a transaction you just call setters; you do not call `save()` or `update()`."],
            ["What is the difference between flush and commit?", "**Flush** synchronizes the persistence context with the database by sending pending INSERT/UPDATE/DELETE statements, but the transaction is still open and can roll back. **Commit** ends the transaction and makes the changes durable and visible to others. A commit always triggers a flush first (except in `MANUAL` mode)."],
            ["When does Hibernate flush automatically?", "In the default **AUTO** mode: before the transaction commits, before running a JPQL/Criteria query whose tables have pending changes (so the query sees them), and when you call `flush()` or `saveAndFlush()`. With `IDENTITY` ids, the INSERT also runs immediately at `persist()`."],
            ["I updated an entity but no UPDATE ran. Why?", "Common causes: the entity was **detached** (loaded in another transaction), the method had **no active transaction** (self-invocation or a `private` method), the transaction was **read-only** (flush mode MANUAL), the transaction **rolled back**, or the field is `@Transient` / marked `updatable = false`."]
          ]
        },
        {
          id: "save-persist-merge", t: "save vs persist vs merge", level: "mid",
          tldr: "`persist` makes the same object managed, `merge` returns a managed copy, and Spring Data `save` picks one of them using `isNew`.",
          points: [
            "`em.persist(e)`: for **new** entities. The same instance becomes managed. Returns `void`. INSERT at flush (or immediately with `IDENTITY`).",
            "`em.merge(e)`: for **detached** (or new) entities. It loads the managed instance (SELECT if not in context), copies the state onto it, and **returns the managed copy**. The argument stays detached.",
            "Spring Data `save(e)` calls `persist` if `isNew(e)`, otherwise `merge`. By default an entity is new when its **non-primitive `@Version` is null**, or (without a version) when its **id is null**.",
            "Assigned ids (you set the id yourself) look “not new”, so `save()` calls `merge()` and runs an **extra SELECT** before the INSERT. Fix with `Persistable<ID>.isNew()` or a `@Version` field.",
            "`saveAndFlush()` = save + immediate flush. `saveAll()` loops over `save()`. `getReferenceById()` returns a lazy proxy without a SELECT; `findById()` returns an `Optional` and hits the context or DB.",
            "Hibernate's old `Session.save()`, `update()` and `saveOrUpdate()` were deprecated in 6 and **removed in Hibernate 7**. Use `persist` and `merge`."
          ],
          table: {
            head: ["Method", "Input", "Returns", "SQL", "Gotcha"],
            rows: [
              ["`persist`", "New entity", "`void`", "INSERT at flush", "Throws for detached entities"],
              ["`merge`", "Detached or new", "Managed copy", "SELECT (if needed), then INSERT/UPDATE", "Changes to the argument after merge are lost"],
              ["`save` (Spring Data)", "Any", "Entity (maybe a copy)", "persist or merge", "Always use the returned object"],
              ["`saveAndFlush`", "Any", "Entity", "Same + flush now", "Surfaces constraint errors early"],
              ["`getReferenceById`", "Id", "Lazy proxy", "None until a field is read", "`EntityNotFoundException` later if missing"],
              ["`findById`", "Id", "`Optional<T>`", "SELECT unless already in context", "Loads EAGER associations too"]
            ]
          },
          code: {
            title: "Use the return value of save/merge, and avoid the extra SELECT for assigned ids",
            src: `// Detached object coming from an HTTP request
Order detached = mapper.toEntity(dto);          // id = 42, not managed
Order managed = orderRepository.save(detached); // merge(): SELECT + UPDATE
detached.setNote("x");                          // ignored: not managed
managed.setNote("x");                           // tracked

// Setting a FK without loading the parent: proxy, no SELECT
Order o = new Order();
o.setCustomer(customerRepository.getReferenceById(customerId));
orderRepository.save(o);

// Assigned ids: tell Spring Data the entity is new, so it calls persist()
@Entity
public class Country implements Persistable<String> {
    @Id private String isoCode;
    @Transient private boolean isNew = true;

    @Override public String getId() { return isoCode; }
    @Override public boolean isNew() { return isNew; }

    @PostPersist @PostLoad
    void markNotNew() { this.isNew = false; }
}`
          },
          tips: [
            "Calling `save()` inside a `@Transactional` method on an entity you just loaded is harmless but useless. Interviewers like to ask why it is not needed.",
            "Since Hibernate 6.6, merging a **versioned** detached entity whose row was deleted throws an optimistic lock exception instead of silently inserting a new row."
          ],
          qa: [
            ["What is the difference between `persist()` and `merge()`?", "**persist** takes a new entity and makes **that same instance** managed; it returns nothing and fails for detached entities. **merge** takes a detached (or new) entity, copies its state onto a managed instance (loading it first if needed) and **returns that managed instance**; the object you passed stays detached.\nRule: persist for new objects, merge for detached ones, and always use merge's return value."],
            ["How does Spring Data JPA's `save()` decide between insert and update?", "`SimpleJpaRepository.save()` asks `entityInformation.isNew(entity)`. By default an entity is **new if its `@Version` (non-primitive) is null**, or, without a version, if its **id is null**. New → `em.persist()`; otherwise → `em.merge()`. You can override this by implementing `Persistable.isNew()`."],
            ["`getReferenceById()` vs `findById()`?", "`findById` returns an `Optional` and loads the entity right away (or from the persistence context). **`getReferenceById`** returns an uninitialized **proxy** with only the id and runs no SQL; it is ideal for setting a foreign key like `order.setCustomer(ref)`. If the row does not exist, you get `EntityNotFoundException` only when a field is first accessed."],
            ["Why does `save()` with a manually assigned id run a SELECT before the INSERT?", "Because the id is not null, Spring Data thinks the entity **is not new** and calls `merge()`. Merge must check whether the row exists, so it runs a SELECT, finds nothing, then inserts. Fix it by implementing **`Persistable`** with an `isNew` flag, adding a `@Version` wrapper field, or calling `em.persist()` directly."]
          ]
        }
      ]
    },
    {
      g: "Relationships & fetching",
      items: [
        {
          id: "relationships", t: "Relationships, owning side & mappedBy", level: "basic",
          tldr: "The owning side holds the foreign key and is the only side Hibernate reads when writing. `mappedBy` marks the inverse side.",
          points: [
            "`@ManyToOne` + `@JoinColumn`: the child table has the FK. This is the **owning side** of a bidirectional one-to-many and the most efficient mapping.",
            "`@OneToMany(mappedBy = \"author\")`: the **inverse side**. It is a view of the FK owned by the other entity. Changing only this collection writes **nothing** to the FK.",
            "Keep both sides in sync with **helper methods** (`addBook` sets `book.setAuthor(this)` and adds to the list). Otherwise the in-memory model is wrong until the next load.",
            "Unidirectional `@OneToMany` without `mappedBy` makes Hibernate use a **join table** (or extra UPDATEs with `@JoinColumn`). Prefer `@ManyToOne` alone, or bidirectional.",
            "`@ManyToMany` uses a join table; the side without `mappedBy` owns it. Use a `Set`, not a `List`. If the link needs extra columns (date, role), map the join table as its own entity with two `@ManyToOne`s.",
            "`@OneToOne`: the FK lives on the owning side. Prefer **`@MapsId`** (shared primary key). The inverse (`mappedBy`) side of a one-to-one cannot be lazy without bytecode enhancement."
          ],
          table: {
            head: ["Annotation", "Default fetch", "FK / table", "Owning side"],
            rows: [
              ["`@ManyToOne`", "EAGER", "FK column in this table", "Always the owner"],
              ["`@OneToMany(mappedBy)`", "LAZY", "FK in the child table", "Inverse side"],
              ["`@OneToOne`", "EAGER", "FK in the owner's table (or shared PK)", "Side with `@JoinColumn`/`@MapsId`"],
              ["`@ManyToMany`", "LAZY", "Join table", "Side without `mappedBy`"]
            ]
          },
          code: [
            {
              title: "Bidirectional one-to-many done right",
              src: `@Entity
public class Author {
    @Id @GeneratedValue private Long id;

    @OneToMany(mappedBy = "author", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Book> books = new ArrayList<>();

    public void addBook(Book b)    { books.add(b); b.setAuthor(this); }   // sync both sides
    public void removeBook(Book b) { books.remove(b); b.setAuthor(null); }
}

@Entity
public class Book {
    @Id @GeneratedValue private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id")          // owning side: writes the FK
    private Author author;

    @Override public boolean equals(Object o) {
        return o instanceof Book other && id != null && id.equals(other.id);
    }
    @Override public int hashCode() { return getClass().hashCode(); }   // stable across persist
}

@Entity
public class Student {
    @Id @GeneratedValue private Long id;

    @ManyToMany
    @JoinTable(name = "student_course",
        joinColumns = @JoinColumn(name = "student_id"),
        inverseJoinColumns = @JoinColumn(name = "course_id"))
    private Set<Course> courses = new HashSet<>();      // owning side
}`
            },
            {
              title: "The join table behind @ManyToMany",
              lang: "sql",
              src: `CREATE TABLE student (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE course  (id INTEGER PRIMARY KEY, title TEXT);
CREATE TABLE student_course (
  student_id INTEGER REFERENCES student(id),
  course_id  INTEGER REFERENCES course(id),
  PRIMARY KEY (student_id, course_id));
INSERT INTO student VALUES (1,'Asha'),(2,'Ravi');
INSERT INTO course VALUES (1,'JPA'),(2,'Kafka');
INSERT INTO student_course VALUES (1,1),(1,2),(2,1);
SELECT s.name, c.title
FROM student s
JOIN student_course sc ON sc.student_id = s.id
JOIN course c ON c.id = sc.course_id
ORDER BY s.name, c.title;`,
              out: `name  title
----  -----
Asha  JPA  
Asha  Kafka
Ravi  JPA`
            }
          ],
          tips: [
            "Don't use Lombok `@Data`/`@EqualsAndHashCode`/`@ToString` on entities. They touch lazy associations (extra queries or `LazyInitializationException`) and can recurse forever on bidirectional links.",
            "Returning a bidirectional entity from a REST controller makes Jackson loop `author → books → author`. Return DTOs instead."
          ],
          qa: [
            ["What is the owning side of a relationship and why does it matter?", "The **owning side** is the side that maps the foreign key (`@JoinColumn`) or the join table. Hibernate looks **only at the owning side** when deciding what to write. The other side has `mappedBy` and is read-only for persistence.\nSo `author.getBooks().add(book)` alone saves no FK; you must call `book.setAuthor(author)`."],
            ["What does `mappedBy` do?", "It marks the **inverse side** of a bidirectional relationship and names the field on the other entity that owns it, for example `@OneToMany(mappedBy = \"author\")`. Without it, Hibernate treats both sides as separate relationships and creates an extra join table or duplicate FK updates."],
            ["How would you model a many-to-many with extra columns like `enrolledAt`?", "Do not use `@ManyToMany`. Create a **join entity** such as `Enrollment` with its own id (or an `@EmbeddedId` of both FKs), two `@ManyToOne`s to `Student` and `Course`, and the extra columns. Each side then has a `@OneToMany(mappedBy)` to `Enrollment`."],
            ["How should you implement `equals`/`hashCode` for entities?", "Use a **natural business key** (like an ISBN) if there is one. Otherwise compare by **id when it is non-null** and return a **constant `hashCode`** (such as `getClass().hashCode()`). The hash must not change when the id is assigned at persist, or the entity gets lost in a `HashSet`. Never include lazy associations."]
          ]
        },
        {
          id: "cascade-orphan", t: "Cascade types & orphanRemoval", level: "basic",
          tldr: "Cascade passes an operation from parent to children. orphanRemoval deletes a child once it leaves the parent's collection.",
          points: [
            "Cascade types: `PERSIST`, `MERGE`, `REMOVE`, `REFRESH`, `DETACH`, and `ALL`. They are set on the parent side, usually `@OneToMany` or `@OneToOne`.",
            "Use cascades for **parent-child aggregates** where the child cannot live alone (Order → OrderLine). Do not cascade towards shared entities.",
            "**Never cascade `REMOVE` on `@ManyToOne` or `@ManyToMany`**. Deleting one book could delete its author, and with it the author's other books.",
            "`orphanRemoval = true`: if a child is removed from the collection (or the `@OneToOne` reference is set to null/replaced), Hibernate deletes its row.",
            "`CascadeType.REMOVE` only acts when the **parent is deleted**. `orphanRemoval` also covers “child detached from parent” while the parent lives.",
            "With `orphanRemoval`, never replace the collection (`setBooks(new ArrayList<>())`). Hibernate loses track of it and fails. Call `clear()` and `addAll()` instead."
          ],
          table: {
            head: ["Action", "No cascade", "`cascade = REMOVE`", "`orphanRemoval = true`"],
            rows: [
              ["`em.remove(parent)`", "FK error (or orphaned rows)", "Children deleted", "Children deleted"],
              ["`parent.getChildren().remove(c)`", "Nothing (or FK set to null if owner)", "Nothing", "Child row deleted"],
              ["`em.persist(parent)` with new children", "Children not saved (error)", "Children not saved", "Need `PERSIST` too"]
            ]
          },
          code: {
            title: "Aggregate root with cascade + orphanRemoval",
            src: `@Entity
public class PurchaseOrder {
    @Id @GeneratedValue private Long id;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderLine> lines = new ArrayList<>();

    public void addLine(OrderLine l)    { lines.add(l); l.setOrder(this); }
    public void removeLine(OrderLine l) { lines.remove(l); l.setOrder(null); }
}

@Transactional
public void editOrder(Long id) {
    PurchaseOrder po = repo.findById(id).orElseThrow();
    po.addLine(new OrderLine("pen", 2));   // INSERT via cascade PERSIST
    po.removeLine(po.getLines().get(0));   // DELETE via orphanRemoval
}                                          // no save() calls needed`
          },
          tips: [
            "Cascade REMOVE deletes children **one by one** after loading them. For thousands of children, a DB-level `ON DELETE CASCADE` or a bulk JPQL delete is faster.",
            "Hibernate's error “A collection with cascade=all-delete-orphan was no longer referenced” means you replaced an `orphanRemoval` collection."
          ],
          qa: [
            ["What is the difference between `CascadeType.REMOVE` and `orphanRemoval = true`?", "**CascadeType.REMOVE** deletes the children only when the **parent entity is removed**. **orphanRemoval** also deletes a child when it is **disconnected from the parent** (removed from the collection, or the reference replaced), even though the parent still exists. orphanRemoval suits strict parent-child ownership."],
            ["Which cascade types do you use for a parent-child aggregate?", "Usually **`CascadeType.ALL` plus `orphanRemoval = true`** on the parent's `@OneToMany(mappedBy)`, so new lines are inserted, removed lines are deleted, and deleting the order deletes its lines. On the child's `@ManyToOne` side, no cascade at all."],
            ["Why is cascading REMOVE on `@ManyToMany` dangerous?", "The other side is **shared**. Removing a student would cascade to delete the `Course` entities, which other students are still enrolled in. You either break FK constraints or silently delete data that belongs to others. For many-to-many, just remove the link from the collection."]
          ]
        },
        {
          id: "fetch-lazy", t: "Fetch types, proxies & LazyInitializationException", level: "mid",
          tldr: "LAZY loads an association on first access through a proxy. Accessing it after the session closes throws `LazyInitializationException`.",
          points: [
            "Defaults: `@ManyToOne` and `@OneToOne` are **EAGER**; `@OneToMany` and `@ManyToMany` are **LAZY**. Best practice is `fetch = FetchType.LAZY` everywhere.",
            "EAGER is a **mapping-level** choice you cannot turn off in a query. It loads data you may not need, and for JPQL queries it often causes an extra SELECT per row (N+1).",
            "Lazy `@ManyToOne` is a **proxy subclass** holding only the id; `getId()` does not trigger loading. Lazy collections are Hibernate wrappers (`PersistentBag`, `PersistentSet`) that load on first use.",
            "**`LazyInitializationException`** (“could not initialize proxy - no Session”) happens when an uninitialized proxy or collection is accessed after the persistence context closed, typically in the controller or JSON serializer.",
            "Good fixes: fetch what the use case needs inside the transaction with **`JOIN FETCH`**, **`@EntityGraph`**, or `Hibernate.initialize()`, or return a **DTO projection**.",
            "Bad fixes: switching to EAGER, enabling `hibernate.enable_lazy_load_no_trans` (a new session and connection per lazy load), or relying on Open Session in View."
          ],
          table: {
            head: ["Fix for LazyInitializationException", "Verdict", "Why"],
            rows: [
              ["`JOIN FETCH` / `@EntityGraph` in the query", "Good", "One query, loads exactly what this use case needs"],
              ["DTO projection", "Best for reads", "No entities, no proxies, only needed columns"],
              ["Touch / `Hibernate.initialize()` inside the tx", "OK", "Works, but may cause N+1"],
              ["`FetchType.EAGER`", "Bad", "Applies everywhere, cannot be undone per query"],
              ["Open Session in View", "Bad for APIs", "Hides the problem, lazy SQL runs in the web layer"],
              ["`enable_lazy_load_no_trans`", "Anti-pattern", "Opens a temporary session per lazy access"]
            ]
          },
          code: {
            title: "Reproducing and fixing LazyInitializationException",
            src: `@Service
public class AuthorService {
    @Transactional(readOnly = true)
    public Author find(Long id) {
        return authorRepository.findById(id).orElseThrow();
    }                                    // session closes here
}

// In the controller:
Author a = authorService.find(1L);
a.getBooks().size();                     // LazyInitializationException

// Fix 1: fetch the association in the query used by this use case
public interface AuthorRepository extends JpaRepository<Author, Long> {
    @Query("select a from Author a left join fetch a.books where a.id = :id")
    Optional<Author> findWithBooks(@Param("id") Long id);

    // Fix 2: same thing, declaratively
    @EntityGraph(attributePaths = "books")
    Optional<Author> findWithBooksById(Long id);
}

// Fix 3: map to a DTO inside the transaction
@Transactional(readOnly = true)
public AuthorDto findDto(Long id) {
    Author a = authorRepository.findWithBooks(id).orElseThrow();
    return new AuthorDto(a.getName(), a.getBooks().stream().map(Book::getTitle).toList());
}`
          },
          tips: [
            "Default `@ManyToOne` is EAGER. Add `fetch = FetchType.LAZY` to every `@ManyToOne`/`@OneToOne`; this alone removes many hidden queries.",
            "`instanceof` and `getClass()` on a lazy proxy can surprise you: the proxy is a subclass. Use `Hibernate.getClass(obj)` or `Hibernate.unproxy(obj)`."
          ],
          qa: [
            ["What are the default fetch types in JPA?", "**To-one** associations (`@ManyToOne`, `@OneToOne`) are **EAGER**; **to-many** associations (`@OneToMany`, `@ManyToMany`) are **LAZY**. Basic fields are eager too. Most teams override every to-one to LAZY and fetch explicitly per use case."],
            ["What causes `LazyInitializationException` and how do you fix it properly?", "It is thrown when code touches a **lazy proxy or collection that was never loaded**, after the persistence context that created it has closed. A typical case is a controller or Jackson reading `author.getBooks()` after the `@Transactional` service returned.\nFix it by loading what the use case needs **inside the transaction**: a `JOIN FETCH` query, an `@EntityGraph`, or a DTO projection. Do not fix it with EAGER or OSIV."],
            ["Why is `FetchType.EAGER` considered bad?", "It is **global and cannot be overridden** to lazy in a query. Every load of the entity pulls the association, even when it is not needed. With JPQL queries Hibernate often loads EAGER to-one associations with **extra SELECTs per row**, which is a hidden N+1. EAGER collections also multiply rows in joins."],
            ["How does lazy loading work internally?", "For a lazy to-one, Hibernate puts a **proxy** (a generated subclass, made with ByteBuddy) that holds only the id. The first call to a non-id getter asks the owning session to load the row. For collections, it uses its own collection wrappers that run a SELECT on first access. Both need an **open session**."]
          ]
        },
        {
          id: "n-plus-one", t: "The N+1 query problem & fixes", level: "adv",
          tldr: "Loading N parents and then touching a lazy association on each one fires 1 + N queries. Fetch the association up front or in batches.",
          points: [
            "**N+1**: one query returns N rows, then accessing a lazy (or EAGER-by-query) association on each row runs one more query per row. 100 orders → 101 queries.",
            "**`JOIN FETCH`** in JPQL loads parents and the association in **one query**. Hibernate 6+ de-duplicates parent rows automatically, so `DISTINCT` is no longer needed for that.",
            "**`@EntityGraph(attributePaths = ...)`** on a repository method does the same declaratively. `type = FETCH` makes unlisted attributes lazy; `LOAD` keeps their mapped fetch type.",
            "**`@BatchSize(size = 50)`** or `hibernate.default_batch_fetch_size` loads lazy associations for many parents at once with `WHERE fk IN (...)`. N+1 becomes 1 + N/50, and it works with pagination.",
            "Limits of `JOIN FETCH`: you cannot fetch **two `List` (bag) collections** at once (`MultipleBagFetchException`), and paginating a collection fetch makes Hibernate **paginate in memory** (warning HHH90003004).",
            "Detect it early: log SQL in dev (`logging.level.org.hibernate.SQL=debug`), enable `hibernate.generate_statistics`, and assert query counts in integration tests."
          ],
          table: {
            head: ["Fix", "Queries for N parents", "Works with paging?", "Best for"],
            rows: [
              ["`JOIN FETCH`", "1", "No for collections (in-memory paging)", "Single entity or small lists with children"],
              ["`@EntityGraph`", "1", "Same as JOIN FETCH", "Reusing derived query methods"],
              ["`@BatchSize` / `default_batch_fetch_size`", "1 + ceil(N / size)", "Yes", "Global safety net, paged lists"],
              ["`@Fetch(FetchMode.SUBSELECT)`", "2", "Re-runs the parent query as a subquery", "Loading all children of a result set"],
              ["DTO projection with joins", "1", "Yes", "Read-only screens and APIs"]
            ]
          },
          code: [
            {
              title: "Code that triggers N+1, and the fixes",
              src: `// 1 query for the authors ...
List<Author> authors = authorRepository.findAll();
for (Author a : authors) {
    a.getBooks().size();          // ... + 1 query per author
}

public interface AuthorRepository extends JpaRepository<Author, Long> {
    @Query("select a from Author a left join fetch a.books")
    List<Author> findAllWithBooks();                 // 1 query

    @EntityGraph(attributePaths = {"books"})
    List<Author> findByCountry(String country);      // 1 query, derived method

    // Paging + collections: page the ids first, then fetch by ids
    @Query("select a.id from Author a")
    Page<Long> findPageOfIds(Pageable pageable);

    @Query("select a from Author a left join fetch a.books where a.id in :ids")
    List<Author> findWithBooksByIds(@Param("ids") List<Long> ids);
}

// Global safety net (application.properties):
// spring.jpa.properties.hibernate.default_batch_fetch_size=50`
            },
            {
              title: "The SQL shapes: N+1 vs JOIN FETCH vs batch fetching",
              lang: "sql",
              src: `CREATE TABLE author (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE book (id INTEGER PRIMARY KEY, title TEXT, author_id INTEGER REFERENCES author(id));
INSERT INTO author VALUES (1,'Bloch'),(2,'Goetz'),(3,'Fowler');
INSERT INTO book VALUES (10,'Effective Java',1),(11,'Java Puzzlers',1),(12,'JCiP',2),(13,'Refactoring',3);

-- N+1: 1 query for the parents ...
SELECT id, name FROM author;
-- ... then 1 query PER parent when author.getBooks() is touched
SELECT title FROM book WHERE author_id = 1;
SELECT title FROM book WHERE author_id = 2;
SELECT title FROM book WHERE author_id = 3;

-- Fix 1: JOIN FETCH / @EntityGraph -> one query
SELECT a.id, a.name, b.title
FROM author a LEFT JOIN book b ON b.author_id = a.id
ORDER BY a.id, b.id;

-- Fix 2: @BatchSize / default_batch_fetch_size -> 1 + ceil(N/size) queries
SELECT author_id, title FROM book WHERE author_id IN (1, 2, 3) ORDER BY author_id, id;`,
              out: `id  name  
--  ------
1   Bloch 
2   Goetz 
3   Fowler
title         
--------------
Effective Java
Java Puzzlers 
title
-----
JCiP 
title      
-----------
Refactoring
id  name    title         
--  ------  --------------
1   Bloch   Effective Java
1   Bloch   Java Puzzlers 
2   Goetz   JCiP          
3   Fowler  Refactoring   
author_id  title         
---------  --------------
1          Effective Java
1          Java Puzzlers 
2          JCiP          
3          Refactoring`
            }
          ],
          tips: [
            "N+1 also happens with **EAGER `@ManyToOne`** in JPQL queries: `select o from Order o` loads each customer with a separate SELECT. LAZY + fetch join fixes it.",
            "Set `hibernate.query.fail_on_pagination_over_collection_fetch=true` so in-memory pagination fails fast instead of loading the whole table.",
            "`MultipleBagFetchException`: fetch one collection per query, switch the collections to `Set`, or rely on batch fetching for the second one."
          ],
          qa: [
            ["What is the N+1 select problem?", "You run **one query** that returns N entities, then the code touches a lazy association on each one, so Hibernate runs **N extra queries**, one per entity. It looks fine in tests with 3 rows and becomes hundreds of round trips in production. It is the most common JPA performance bug."],
            ["How do you fix N+1 in Spring Data JPA?", "Fetch the association with the parents: a **`JOIN FETCH`** in `@Query`, or **`@EntityGraph(attributePaths = ...)`** on the repository method. As a global safety net set **`hibernate.default_batch_fetch_size`** (or `@BatchSize`), which turns N queries into a few `IN (...)` queries. For read-only views, use a **DTO projection**."],
            ["Why can't you combine JOIN FETCH on a collection with pagination?", "A fetch join returns one row **per child**, so `LIMIT 10` in SQL would cut parents in half. Hibernate therefore **drops the LIMIT, loads everything and paginates in memory**, logging HHH90003004. Fix: query a page of parent ids first, then fetch those parents with their children by `id in :ids`, or use batch fetching."],
            ["What is `MultipleBagFetchException`?", "Hibernate refuses to fetch-join **two `List` collections (bags)** in one query, because the join produces a **Cartesian product** and bags cannot remove the duplicates. Fix: fetch one collection per query (both queries fill the same managed parents), use `Set` (still a Cartesian product, so be careful), or use batch fetching."]
          ],
          hood: {
            impl: "Lazy loading resolves one proxy at a time unless batch fetching tells Hibernate to load other pending proxies of the same type together.",
            diagram: `Without batching                 With default_batch_fetch_size=50
┌──────────────────────┐         ┌──────────────────────────────┐
│ SELECT * FROM author │ 1       │ SELECT * FROM author         │ 1
└──────────┬───────────┘         └──────────────┬───────────────┘
           ▼ a1.getBooks()                      ▼ a1.getBooks()
┌──────────────────────┐         ┌──────────────────────────────┐
│ ... WHERE author_id=1│ +1      │ ... WHERE author_id IN       │ +1
│ ... WHERE author_id=2│ +1      │     (1, 2, 3, ..., 50)       │
│ ... WHERE author_id=N│ +1      └──────────────────────────────┘
└──────────────────────┘         Total: 1 + ceil(N/50) queries
Total: 1 + N queries`,
            points: [
              "The batch loader collects ids of other uninitialized collections or proxies of the same role in the current persistence context.",
              "A fetch join returns parent columns repeated for every child row. Hibernate builds each parent once and fills the collection from the extra rows."
            ]
          }
        }
      ]
    },
    {
      g: "Spring Data repositories",
      items: [
        {
          id: "repositories", t: "Repository interfaces & derived queries", level: "basic",
          tldr: "Extend `JpaRepository<T, ID>` and Spring generates the implementation; method names like `findByEmailAndActiveTrue` become queries.",
          points: [
            "Hierarchy: `Repository` (marker) → `CrudRepository` / `ListCrudRepository` → `PagingAndSortingRepository` / `ListPagingAndSortingRepository` → **`JpaRepository`** (adds `flush`, `saveAndFlush`, `deleteAllInBatch`, `getReferenceById`, query by example).",
            "Since Spring Data 3, `PagingAndSortingRepository` no longer extends `CrudRepository`, and the `List*` variants return `List` instead of `Iterable`.",
            "The runtime implementation is **`SimpleJpaRepository`**. It is `@Transactional(readOnly = true)` at class level, with read-write transactions on modifying methods like `save` and `delete`.",
            "**Derived queries** are parsed from the method name at startup: prefix (`find`, `read`, `get`, `query`, `count`, `exists`, `delete`) + `By` + properties with keywords (`And`, `Or`, `Between`, `LessThan`, `Like`, `Containing`, `In`, `IsNull`, `IgnoreCase`, `OrderBy`, `Top10`/`First`).",
            "A typo in a property name **fails application startup**, which is a nice safety net. Long names (more than 2–3 conditions) are a sign to switch to `@Query` or Specifications.",
            "Return types: entity, `Optional<T>`, `List<T>`, `Stream<T>` (inside a transaction, close it), `Page<T>`, `Slice<T>`, projections, and `boolean`/`long` for `exists`/`count`."
          ],
          table: {
            head: ["Interface", "Key methods", "Returns"],
            rows: [
              ["`CrudRepository`", "`save`, `findById`, `findAll`, `count`, `delete`, `existsById`", "`Iterable`, `Optional`"],
              ["`ListCrudRepository`", "Same as Crud", "`List`"],
              ["`PagingAndSortingRepository`", "`findAll(Sort)`, `findAll(Pageable)`", "`Iterable`, `Page`"],
              ["`JpaRepository`", "Above + `flush`, `saveAndFlush`, `saveAllAndFlush`, `deleteAllInBatch`, `getReferenceById`", "`List`, `Page`"],
              ["`JpaSpecificationExecutor`", "`findAll(Specification)`, `count(spec)`", "Dynamic criteria queries"]
            ]
          },
          code: {
            title: "Derived query methods",
            src: `public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    Optional<Employee> findByEmailIgnoreCase(String email);

    List<Employee> findByDepartmentNameAndSalaryGreaterThan(String dept, BigDecimal min);
    // -> ... join e.department d where d.name = ?1 and e.salary > ?2

    List<Employee> findTop5ByActiveTrueOrderByJoinedAtDesc();

    boolean existsByEmail(String email);          // select ... limit 1 style check

    long countByStatus(Status status);

    List<Employee> findByIdIn(Collection<Long> ids);

    @Transactional
    long deleteByStatus(Status status);           // loads each entity, then deletes one by one
}`
          },
          tips: [
            "Derived `deleteBy...` loads the entities first and removes them one at a time, so cascades and callbacks run. For speed, use a `@Modifying` JPQL delete or `deleteAllInBatch`.",
            "`findAll()` on a large table loads everything into memory. Always page or stream big result sets."
          ],
          qa: [
            ["What is the difference between `CrudRepository` and `JpaRepository`?", "`CrudRepository` gives basic CRUD and is store-agnostic (also used by MongoDB, Redis and so on). **`JpaRepository`** is JPA-specific: it extends the List-based CRUD and paging repositories and adds `flush`, `saveAndFlush`, batch deletes like `deleteAllInBatch`, `getReferenceById` and query by example. Use `JpaRepository` when you are on JPA and need those."],
            ["How do derived query methods work?", "At startup Spring Data **parses the method name** into a `PartTree`: the subject (`find`, `count`, `exists`, `delete`) and the predicate after `By`, split on `And`/`Or` with keywords like `GreaterThan` or `IgnoreCase`. It builds a JPA Criteria query from that. Invalid property names **fail at startup**."],
            ["Who provides the implementation of a repository interface?", "Spring Data creates a **JDK dynamic proxy** for the interface at startup. Standard CRUD calls go to **`SimpleJpaRepository`**, query methods go to generated query objects, and custom fragments (`UserRepositoryCustom` + `Impl`) are plugged in for anything you implement yourself."]
          ]
        },
        {
          id: "custom-queries", t: "@Query, JPQL vs native, projections", level: "mid",
          tldr: "Use JPQL for entity queries, native SQL for database-specific features, and projections to read only the columns you need.",
          points: [
            "**JPQL** works on entities and fields (`select u from User u where u.email = :email`) and is portable. Hibernate 6+ HQL also supports CTEs, window functions and set operations.",
            "**Native queries** (`@Query(nativeQuery = true)` or `@NativeQuery`) run SQL as-is: vendor features, hints, complex reports. They bypass entity names and are not portable.",
            "Update and delete queries need **`@Modifying`** (and a transaction). They skip the persistence context, so use `clearAutomatically = true` (and `flushAutomatically = true`) to avoid stale managed entities.",
            "**Projections**: interface-based (getters matching fields; closed ones select only those columns), class/record DTOs (constructor parameters), and dynamic (`<T> List<T> findByX(..., Class<T> type)`).",
            "JPQL constructor expressions build DTOs directly: `select new com.app.dto.OrderSummary(o.id, o.total) from Order o`.",
            "For dynamic filters (optional search fields) use **Specifications** (`JpaSpecificationExecutor`), Querydsl or the Criteria API, not string concatenation."
          ],
          table: {
            head: ["", "JPQL / HQL", "Native SQL", "Criteria / Specification"],
            rows: [
              ["Works on", "Entities & fields", "Tables & columns", "Entities (type-safe API)"],
              ["Portable", "Yes", "No", "Yes"],
              ["Returns managed entities", "Yes", "Yes if mapped to an entity", "Yes"],
              ["Vendor features", "Limited", "Everything", "Limited"],
              ["Best for", "Most static queries", "Reports, tuning, DB features", "Dynamic search filters"]
            ]
          },
          code: {
            title: "@Query, @Modifying and projections",
            src: `public interface OrderRepository extends JpaRepository<Order, Long>,
                                         JpaSpecificationExecutor<Order> {

    @Query("select o from Order o where o.customer.id = :cid and o.status = :status")
    List<Order> findForCustomer(@Param("cid") Long customerId, @Param("status") Status status);

    @NativeQuery("select * from orders where created_at > now() - interval '1 day'")
    List<Order> findRecentNative();                       // PostgreSQL-specific SQL

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("update Order o set o.status = :to where o.status = :from")
    int bulkChangeStatus(@Param("from") Status from, @Param("to") Status to);

    // Interface projection: only id and total are selected
    interface OrderView { Long getId(); BigDecimal getTotal(); }
    List<OrderView> findByStatus(Status status);

    // Record DTO via constructor expression
    @Query("select new com.shop.dto.OrderSummary(o.id, c.name, o.total) " +
           "from Order o join o.customer c where o.total > :min")
    List<OrderSummary> findSummaries(@Param("min") BigDecimal min);

    // Dynamic projection: caller picks the type
    <T> List<T> findByCustomerId(Long customerId, Class<T> type);
}

// Specification for optional filters
static Specification<Order> hasStatus(Status s) {
    return (root, query, cb) -> s == null ? null : cb.equal(root.get("status"), s);
}`
          },
          tips: [
            "Never concatenate user input into JPQL or native SQL. Always bind parameters (`:name` or `?1`), or you open SQL injection.",
            "Bulk JPQL updates do not bump `@Version` or run entity callbacks. Hibernate's `update versioned ...` increments the version for you."
          ],
          qa: [
            ["What is the difference between JPQL and native SQL queries?", "**JPQL** is written against the **entity model** (class and field names), is portable across databases, and Hibernate translates it to SQL for the dialect. **Native SQL** is written against **tables and columns**, passed through as-is, so you can use vendor features, but you lose portability and must map results yourself (or to an entity/interface projection)."],
            ["Why do update/delete queries need `@Modifying`?", "Spring Data assumes a `@Query` is a SELECT. **`@Modifying`** tells it to call `executeUpdate()` and return the affected row count. Bulk statements **bypass the persistence context**, so managed entities can be stale afterwards; `clearAutomatically = true` clears the context, and `flushAutomatically = true` flushes pending changes before running the update."],
            ["What kinds of projections does Spring Data JPA support?", "**Interface-based** (closed: only getters for fields, so only those columns are selected; open: `@Value` SpEL, which loads the full entity), **class-based DTOs or records** (matched by constructor parameters), and **dynamic projections** where the method takes a `Class<T>` argument. Projections are read-only and avoid dirty-checking overhead."],
            ["How do you build a search API with many optional filters?", "Use **Specifications**: each filter is a small `Specification<T>` that returns `null` when its parameter is empty, and you combine them with `where(...).and(...)`. The repository extends `JpaSpecificationExecutor`, so you call `findAll(spec, pageable)`. Querydsl or Criteria API are alternatives. Avoid one derived method per combination."]
          ]
        },
        {
          id: "pagination-sorting", t: "Pagination & sorting", level: "basic",
          tldr: "Pass a `Pageable` to get one page. `Page` also runs a count query, `Slice` does not, and keyset scrolling avoids deep OFFSETs.",
          points: [
            "`PageRequest.of(page, size, Sort.by(\"createdAt\").descending())`: page numbers are **zero-based**. In Spring MVC, `?page=0&size=20&sort=name,desc` binds to a `Pageable` parameter.",
            "**`Page<T>`** = content + total elements/pages, so Spring Data runs an extra **count query**. **`Slice<T>`** only knows if a next page exists (it fetches size + 1). `List<T>` with a `Pageable` runs no count.",
            "For complex `@Query`s, give a `countQuery` so the count stays cheap (no fetch joins, no ORDER BY).",
            "OFFSET pagination gets slower on deep pages: the DB still reads and throws away all skipped rows. **Keyset (seek) pagination** continues from the last seen key with `WHERE id > :lastId`.",
            "Spring Data 3.1+ supports keyset scrolling with `Window<T>` and `ScrollPosition.keyset()`. Sorting must be on a unique, indexed key (or include the id as a tiebreaker).",
            "Always sort when paging. Without `ORDER BY`, the database may return rows in any order and pages can overlap or skip rows."
          ],
          table: {
            head: ["Return type", "Count query?", "Knows total pages?", "Use for"],
            rows: [
              ["`Page<T>`", "Yes", "Yes", "Admin tables with page numbers"],
              ["`Slice<T>`", "No (fetches size + 1)", "No, only `hasNext()`", "Infinite scroll, “load more”"],
              ["`List<T>` + `Pageable`", "No", "No", "Simple limit/offset"],
              ["`Window<T>` (keyset)", "No", "No", "Deep pages, feeds, exports"]
            ]
          },
          code: [
            {
              title: "Page, Slice and keyset scrolling",
              src: `public interface OrderRepository extends JpaRepository<Order, Long> {
    Page<Order>  findByStatus(Status status, Pageable pageable);
    Slice<Order> findByCustomerId(Long customerId, Pageable pageable);

    @Query(value = "select o from Order o join fetch o.customer where o.total > :min",
           countQuery = "select count(o) from Order o where o.total > :min")
    Page<Order> findBig(@Param("min") BigDecimal min, Pageable pageable);

    Window<Order> findFirst20ByStatusOrderByIdAsc(Status status, ScrollPosition position);
}

@GetMapping("/orders")
public Page<OrderDto> list(@PageableDefault(size = 20, sort = "createdAt",
                           direction = Sort.Direction.DESC) Pageable pageable) {
    return orderRepository.findByStatus(Status.NEW, pageable).map(OrderDto::from);
}

// Keyset scrolling
Window<Order> window = repo.findFirst20ByStatusOrderByIdAsc(Status.NEW, ScrollPosition.keyset());
while (!window.isEmpty()) {
    window.forEach(this::process);
    if (!window.hasNext()) break;
    window = repo.findFirst20ByStatusOrderByIdAsc(Status.NEW, window.positionAt(window.size() - 1));
}`
            },
            {
              title: "OFFSET page vs count query vs keyset seek",
              lang: "sql",
              src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER);
WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < 10)
INSERT INTO orders SELECT x, x * 10 FROM n;

-- Pageable: PageRequest.of(2, 3, Sort.by("id")) -> third page of 3
SELECT id, total FROM orders ORDER BY id LIMIT 3 OFFSET 6;
-- Page<T> also fires a count query (Slice<T> does not)
SELECT count(*) AS total_elements FROM orders;

-- Keyset (Window<T>): seek past the last seen id, no rows skipped
SELECT id, total FROM orders WHERE id > 6 ORDER BY id LIMIT 3;`,
              out: `id  total
--  -----
7   70   
8   80   
9   90   
total_elements
--------------
10            
id  total
--  -----
7   70   
8   80   
9   90`
            }
          ],
          tips: [
            "Returning `Page<Entity>` straight from a controller exposes entities and an unstable JSON shape. Map to DTOs and enable `@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)` or return `PagedModel`.",
            "Cap the page size (`spring.data.web.pageable.max-page-size`) so clients cannot request a million rows."
          ],
          qa: [
            ["What is the difference between `Page` and `Slice`?", "A **`Page`** knows the total number of elements and pages, so Spring Data runs an **extra COUNT query**. A **`Slice`** only knows whether there is a next page: it fetches `size + 1` rows and checks. Use `Slice` for infinite scroll or large tables where counting is expensive."],
            ["Why is OFFSET pagination slow on deep pages and what is the alternative?", "`LIMIT 20 OFFSET 1000000` makes the database **read and discard a million rows** before returning 20. Rows inserted between requests also shift pages. **Keyset pagination** uses the last seen sort key (`WHERE id > :lastId ORDER BY id LIMIT 20`), which is an index seek and stays fast at any depth. In Spring Data, use `Window` with `ScrollPosition.keyset()`."]
          ]
        }
      ]
    },
    {
      g: "Transactions & concurrency",
      items: [
        {
          id: "transactional", t: "@Transactional: propagation, isolation, readOnly, rollback", level: "mid",
          tldr: "`@Transactional` wraps a method in a transaction through an AOP proxy. Propagation decides how it joins existing transactions.",
          points: [
            "Spring creates a **proxy** around the bean. On each external call, `TransactionInterceptor` asks the `PlatformTransactionManager` (`JpaTransactionManager` for JPA) to begin, then commits or rolls back when the method ends.",
            "**Propagation** decides what happens if a transaction already exists. The default `REQUIRED` joins it; `REQUIRES_NEW` suspends it and starts an independent one on a new connection.",
            "**Isolation** (`DEFAULT`, `READ_UNCOMMITTED`, `READ_COMMITTED`, `REPEATABLE_READ`, `SERIALIZABLE`) is applied only when a new transaction starts. `DEFAULT` uses the DB's level: READ COMMITTED on PostgreSQL/Oracle/SQL Server, REPEATABLE READ on MySQL InnoDB.",
            "**`readOnly = true`**: with Hibernate, flush mode becomes MANUAL and entities are loaded read-only (no snapshots, no dirty checking). The JDBC connection is marked read-only, which drivers or routing data sources can use for replicas.",
            "**Rollback rules**: by default only **unchecked exceptions** (`RuntimeException`) and `Error` roll back. Checked exceptions **commit**. Use `rollbackFor`/`noRollbackFor`, or since Spring 6.2 `@EnableTransactionManagement(rollbackOn = ALL_EXCEPTIONS)`.",
            "Put `@Transactional` on **service methods** (the unit of work), not on controllers. Method-level settings override class-level ones. `timeout` is in seconds."
          ],
          table: {
            title: "Propagation types",
            head: ["Propagation", "Existing tx", "No existing tx", "Typical use"],
            rows: [
              ["`REQUIRED` (default)", "Join it", "Create new", "Almost everything"],
              ["`REQUIRES_NEW`", "Suspend it, create new", "Create new", "Audit log / outbox that must commit even if the caller rolls back"],
              ["`NESTED`", "Savepoint inside it", "Create new", "Partial rollback (JDBC savepoints)"],
              ["`SUPPORTS`", "Join it", "Run without tx", "Read helpers"],
              ["`MANDATORY`", "Join it", "Throw exception", "Enforce that callers start a tx"],
              ["`NOT_SUPPORTED`", "Suspend it", "Run without tx", "Long non-DB work"],
              ["`NEVER`", "Throw exception", "Run without tx", "Code that must not run in a tx"]
            ]
          },
          code: {
            title: "Typical service-layer transactions",
            src: `@Service
@Transactional(readOnly = true)                 // default for all methods: reads
public class TransferService {

    private final AccountRepository accounts;
    private final AuditService audit;

    public TransferService(AccountRepository accounts, AuditService audit) {
        this.accounts = accounts; this.audit = audit;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED, timeout = 5,
                   rollbackFor = InsufficientFundsException.class)   // checked exception
    public void transfer(Long from, Long to, BigDecimal amount) throws InsufficientFundsException {
        Account a = accounts.findById(from).orElseThrow();
        Account b = accounts.findById(to).orElseThrow();
        a.withdraw(amount);                     // may throw the checked exception
        b.deposit(amount);
        audit.record("transfer", from, to);     // REQUIRES_NEW: commits on its own
    }

    public BigDecimal balance(Long id) {        // inherits readOnly = true
        return accounts.findById(id).orElseThrow().getBalance();
    }
}

@Service
class AuditService {
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(String action, Long from, Long to) { /* insert audit row */ }
}

// Programmatic alternative
transactionTemplate.executeWithoutResult(status -> {
    // ... work ...
    if (problem) status.setRollbackOnly();
});`
          },
          tips: [
            "Run code after commit (send email, publish an event) with `@TransactionalEventListener(phase = AFTER_COMMIT)`, not inside the transaction.",
            "`jakarta.transaction.Transactional` also works in Spring, but it uses `rollbackOn`/`dontRollbackOn` and has no `readOnly`."
          ],
          qa: [
            ["How does `@Transactional` work internally?", "Spring wraps the bean in an **AOP proxy** (CGLIB subclass or JDK interface proxy). When a caller invokes a transactional method through the proxy, the **`TransactionInterceptor`** reads the attributes, gets or starts a transaction from the `PlatformTransactionManager`, binds the connection and `EntityManager` to the **current thread** (ThreadLocal), calls your method, then commits or rolls back based on the outcome."],
            ["Explain `REQUIRED` vs `REQUIRES_NEW` vs `NESTED`.", "**REQUIRED** joins the caller's transaction, so everything commits or rolls back together. **REQUIRES_NEW** suspends the caller's transaction and runs a **separate physical transaction** on another connection; it commits or rolls back independently. **NESTED** stays in the same physical transaction but sets a **savepoint**, so the inner part can roll back alone while an outer rollback still undoes everything. NESTED needs savepoint support (it works with JDBC-based transaction managers)."],
            ["Does `@Transactional` roll back on checked exceptions?", "**No**, not by default. Spring follows the EJB convention: `RuntimeException` and `Error` mark the transaction rollback-only; checked exceptions let it **commit**. Use `rollbackFor = Exception.class` on the method, or since Spring 6.2 set `rollbackOn = ALL_EXCEPTIONS` globally on `@EnableTransactionManagement`."],
            ["What does `readOnly = true` actually do?", "It is a **hint**, not a guard. With Hibernate, Spring sets the session to **FlushMode.MANUAL** and makes loaded entities read-only, so there are **no snapshots and no dirty checking**, which saves memory and CPU. It also calls `Connection.setReadOnly(true)`, which some drivers and routing data sources use to send the query to a replica. Writes are not guaranteed to be blocked by every database."]
          ],
          hood: {
            impl: "The proxy delegates to `TransactionInterceptor`, which uses `JpaTransactionManager` to bind an `EntityManager` and JDBC connection to the thread.",
            diagram: `caller ──► ┌──────────────────────────────┐
           │ Proxy (CGLIB / JDK)          │
           │ TransactionInterceptor       │
           │  1. getTransaction(attrs)    │──► JpaTransactionManager
           │  2. invoke target method ────┼──► TransferService.transfer()
           │  3. exception?               │       uses EntityManager
           │     unchecked → rollback     │       bound to this thread
           │     otherwise → commit       │
           └──────────────────────────────┘
TransactionSynchronizationManager (ThreadLocal):
  resources = { EntityManagerFactory → EntityManagerHolder,
                DataSource           → ConnectionHolder }`,
            points: [
              "Because the state is in a **ThreadLocal**, work started in another thread (`@Async`, `CompletableFuture`, parallel streams) does not join the transaction.",
              "Inner `REQUIRED` methods that throw mark the shared transaction **rollback-only**, even if the outer method catches the exception."
            ]
          }
        },
        {
          id: "transactional-pitfalls", t: "@Transactional pitfalls: self-invocation & friends", level: "adv",
          tldr: "Most `@Transactional` bugs come from bypassing the proxy, swallowing exceptions, or doing slow work inside the transaction.",
          points: [
            "**Self-invocation**: `this.save()` from another method in the same class does not go through the proxy, so its `@Transactional` settings are ignored.",
            "Fixes for self-invocation: move the method to another bean (cleanest), use `TransactionTemplate`, inject the bean's own proxy (`@Lazy` self-reference), or use AspectJ weaving mode.",
            "**Visibility**: `private` methods are never intercepted. Since Spring 6.0, `protected` and package-private methods work with class-based (CGLIB) proxies. `final` methods cannot be proxied by CGLIB.",
            "**Swallowed exceptions**: catching an exception inside the method means the interceptor never sees it, so the transaction **commits**. Rethrow, or call `setRollbackOnly()`.",
            "**`UnexpectedRollbackException`**: an inner `REQUIRED` method threw, marking the shared transaction rollback-only; the outer method caught it and tried to commit.",
            "**Long transactions**: HTTP calls, file uploads or Kafka sends inside `@Transactional` hold a DB connection and row locks the whole time. Keep transactions short and do I/O outside them."
          ],
          table: {
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["No transaction / changes not saved", "Self-invocation or `private` method", "Call through another bean or `TransactionTemplate`"],
              ["Data committed despite an error", "Checked exception or exception caught", "`rollbackFor`, rethrow, or `setRollbackOnly()`"],
              ["`UnexpectedRollbackException`", "Inner `REQUIRED` call failed, outer caught it", "Use `REQUIRES_NEW`/`NESTED` for the optional part, or let it fail"],
              ["Connection pool exhausted", "`REQUIRES_NEW` in loops, or slow I/O in tx", "Shorter tx, bigger pool, avoid nesting"],
              ["Test passes, prod fails", "Test `@Transactional` rolls back, never flushes", "Call `flush()` in tests, or test without test tx"]
            ]
          },
          code: {
            title: "Self-invocation bug and two fixes",
            src: `@Service
public class ReportService {

    public void generateAll(List<Long> ids) {
        for (Long id : ids) {
            generate(id);            // BUG: this.generate() bypasses the proxy,
        }                            // so REQUIRES_NEW is ignored
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void generate(Long id) { /* ... */ }
}

// Fix 1: move the transactional method to another bean
@Service
public class ReportRunner {
    private final ReportGenerator generator;      // separate bean -> proxy is used
    public ReportRunner(ReportGenerator generator) { this.generator = generator; }

    public void generateAll(List<Long> ids) {
        ids.forEach(generator::generate);         // each call: its own transaction
    }
}

// Fix 2: programmatic transactions
@Service
public class ReportService2 {
    private final TransactionTemplate tx;
    public ReportService2(PlatformTransactionManager tm) {
        this.tx = new TransactionTemplate(tm);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }
    public void generateAll(List<Long> ids) {
        ids.forEach(id -> tx.executeWithoutResult(s -> generate(id)));
    }
    private void generate(Long id) { /* ... */ }
}`
          },
          tips: [
            "`@Transactional` on a test method rolls back at the end, so the SQL may never be flushed. Constraint violations and lazy-loading bugs can stay hidden.",
            "Each `REQUIRES_NEW` holds a **second connection** while the outer one waits. Under load, every thread can hold one and wait for another: a pool deadlock."
          ],
          qa: [
            ["Why doesn't `@Transactional` work when I call the method from the same class?", "Because of **self-invocation**. Transactions are applied by a proxy that wraps the bean. A call like `this.generate()` goes straight to the target object, **not through the proxy**, so no interceptor runs and the annotation is ignored.\nFix it by moving the method to another bean, using `TransactionTemplate`, injecting the proxy into itself, or switching to AspectJ mode."],
            ["What is `UnexpectedRollbackException` and when does it happen?", "It happens when an inner method joined the outer transaction (`REQUIRED`), threw a runtime exception, and Spring marked the **whole transaction rollback-only**. The outer method caught the exception and returned normally, so Spring tried to commit, found the rollback-only flag and threw **“Transaction silently rolled back because it has been marked as rollback-only”**.\nIf the inner work is optional, run it with `REQUIRES_NEW` or `NESTED`."],
            ["Does `@Transactional` work with `@Async` or `CompletableFuture`?", "Not across threads. The transaction is bound to the **current thread** through a ThreadLocal. A method running on another thread starts with **no transaction**; if it has its own `@Transactional`, it gets a separate one. You cannot share one transaction across threads."],
            ["Why is calling an external HTTP API inside a transaction a bad idea?", "The transaction holds a **DB connection** and possibly **row locks** while waiting on the network. Slow APIs exhaust the connection pool and block other writers. Also, if the transaction rolls back after the call, the external side effect cannot be undone.\nDo remote calls before or after the transaction, or use the **outbox pattern** with an `AFTER_COMMIT` listener."]
          ]
        },
        {
          id: "locking", t: "Optimistic (@Version) vs pessimistic locking", level: "adv",
          tldr: "Optimistic locking detects conflicts at write time with a version column; pessimistic locking blocks others with `SELECT ... FOR UPDATE`.",
          points: [
            "The problem: two users read the same row, both change it, and the second write silently overwrites the first. This is a **lost update**.",
            "**Optimistic**: add `@Version` (`Long`, `Integer`, `Short` or a timestamp). Every UPDATE adds `WHERE version = ?` and increments it. If 0 rows match, Hibernate throws `OptimisticLockException` (Spring: `ObjectOptimisticLockingFailureException`).",
            "Optimistic locking takes **no DB locks**, scales well and works across requests: send the version to the client (or as an ETag) and check it on submit. Handle conflicts with a retry or a “please reload” message.",
            "**Pessimistic**: `@Lock(LockModeType.PESSIMISTIC_WRITE)` issues `SELECT ... FOR UPDATE`, so other writers wait until commit. `PESSIMISTIC_READ` uses a shared lock (`FOR SHARE` where supported).",
            "Pessimistic locks need a transaction, can **deadlock** (lock rows in a consistent order) and should have a **timeout** (`jakarta.persistence.lock.timeout` hint). Hibernate can also issue `NOWAIT` and `SKIP LOCKED` for job queues.",
            "Other modes: `OPTIMISTIC` (check the version at commit even if not modified) and `OPTIMISTIC_FORCE_INCREMENT` (bump the version of an aggregate root when only its children changed)."
          ],
          table: {
            head: ["", "Optimistic (`@Version`)", "Pessimistic (`FOR UPDATE`)"],
            rows: [
              ["Assumes", "Conflicts are rare", "Conflicts are likely"],
              ["DB locks", "None", "Row locks until commit"],
              ["Conflict handling", "Exception at write; retry or show error", "Others wait (or time out)"],
              ["Works across HTTP requests", "Yes (version travels with the DTO)", "No, only within one transaction"],
              ["Risks", "Retries under heavy contention", "Deadlocks, blocked threads, pool exhaustion"],
              ["Examples", "Editing a profile, a product page", "Seat booking, inventory decrement, job queue claim"]
            ]
          },
          code: [
            {
              title: "@Version, retry, and pessimistic lock",
              src: `@Entity
public class Account {
    @Id private Long id;
    private BigDecimal balance;
    @Version private Long version;          // managed by Hibernate, never set it yourself
}

public interface AccountRepository extends JpaRepository<Account, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)    // SELECT ... FOR UPDATE
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
    @Query("select a from Account a where a.id = :id")
    Optional<Account> findForUpdate(@Param("id") Long id);
}

// Optimistic: retry a few times on conflict (Spring Retry; the retry advice wraps the tx)
@Retryable(retryFor = ObjectOptimisticLockingFailureException.class, maxAttempts = 3)
@Transactional
public void addInterest(Long id) {
    Account a = accountRepository.findById(id).orElseThrow();
    a.setBalance(a.getBalance().multiply(new BigDecimal("1.01")));
}

// Pessimistic: serialize concurrent withdrawals on the same row
@Transactional
public void withdraw(Long id, BigDecimal amount) {
    Account a = accountRepository.findForUpdate(id).orElseThrow();
    if (a.getBalance().compareTo(amount) < 0) throw new IllegalStateException("insufficient");
    a.setBalance(a.getBalance().subtract(amount));
}`
            },
            {
              title: "What @Version does in SQL",
              lang: "sql",
              src: `CREATE TABLE account (id INTEGER PRIMARY KEY, balance INTEGER, version INTEGER NOT NULL);
INSERT INTO account VALUES (1, 100, 0);

-- Tx A and Tx B both read version 0. A commits first:
UPDATE account SET balance = 70, version = version + 1 WHERE id = 1 AND version = 0;
SELECT changes() AS tx_a_rows;

-- B still sends the stale version -> 0 rows -> OptimisticLockException
UPDATE account SET balance = 150, version = version + 1 WHERE id = 1 AND version = 0;
SELECT changes() AS tx_b_rows;

SELECT * FROM account;`,
              out: `tx_a_rows
---------
1        
tx_b_rows
---------
0        
id  balance  version
--  -------  -------
1   70       1`
            }
          ],
          tips: [
            "The retry must start a **new transaction** with a fresh read. Retrying inside the same failed transaction does not work, because it is already rollback-only.",
            "For a simple counter, an atomic `UPDATE stock SET qty = qty - 1 WHERE id = ? AND qty > 0` beats both locking styles."
          ],
          qa: [
            ["What is optimistic locking and how does JPA implement it?", "Optimistic locking assumes conflicts are rare and **detects** them instead of preventing them. JPA uses a **`@Version`** field: every UPDATE includes `WHERE id = ? AND version = ?` and increments the version. If another transaction changed the row first, the UPDATE matches **0 rows** and Hibernate throws `OptimisticLockException`. No database locks are held."],
            ["When would you choose pessimistic over optimistic locking?", "When **contention is high** and retries would be expensive or confusing for users, such as booking the last seats, decrementing scarce inventory, or claiming jobs from a queue table (`FOR UPDATE SKIP LOCKED`). Pessimistic locking makes others **wait** instead of fail. For normal edit forms with rare conflicts, optimistic is better."],
            ["How do you prevent lost updates when a user edits a form for 10 minutes?", "A DB lock cannot be held across HTTP requests. Use **optimistic locking across requests**: include the entity's version in the DTO or as an `ETag`. On submit, load the entity, compare the client's version with the current one (or set it on the entity before flush), and return **409 Conflict** if they differ."],
            ["What happens to `@Version` with bulk JPQL updates?", "A bulk `update Order o set ...` runs directly in the DB and **does not increment the version** or touch managed entities, so optimistic locking is bypassed. Increment it yourself in the statement (`set o.version = o.version + 1`) or use Hibernate's `update versioned` syntax, and clear the persistence context afterwards."]
          ]
        }
      ]
    },
    {
      g: "Caching, OSIV, inheritance & performance",
      items: [
        {
          id: "caching", t: "Second-level cache & query cache", level: "adv",
          tldr: "L1 is per persistence context and always on. L2 is shared across sessions and opt-in per entity. The query cache stores result ids.",
          points: [
            "**First-level (L1)**: the persistence context. Per `EntityManager`/transaction, always enabled, no configuration.",
            "**Second-level (L2)**: per `SessionFactory`, shared by all sessions and threads. Opt-in: a provider (JCache with Ehcache 3, Infinispan, Hazelcast) plus `@Cacheable` (or `@org.hibernate.annotations.Cache`) on each entity.",
            "L2 stores **disassembled entity state** (field values by id), not your objects. It serves `find()`, `getReferenceById()` and lazy loads by id. Normal JPQL queries still go to the DB.",
            "**Query cache**: stores the **ids** returned by a query for given parameters. On a hit, entities are read from L2. It is invalidated whenever **any** table in the query changes, so it suits read-mostly data.",
            "Concurrency strategies: `READ_ONLY` (immutable reference data), `NONSTRICT_READ_WRITE` (rare updates, short staleness OK), `READ_WRITE` (soft locks, strong consistency), `TRANSACTIONAL` (JTA providers).",
            "Collections are cached separately (`@Cache` on the collection field) and store only child ids. Cache the child entities too, or you get N+1 from the cache."
          ],
          table: {
            head: ["", "L1 (persistence context)", "L2 cache", "Query cache"],
            rows: [
              ["Scope", "One `EntityManager` / tx", "Whole `SessionFactory` (app, or cluster)", "Whole `SessionFactory`"],
              ["Enabled by", "Always on", "Provider + `@Cacheable` per entity", "`use_query_cache` + per-query hint"],
              ["Stores", "Managed objects", "Entity state by id", "Query → list of ids"],
              ["Used by", "find, lazy loads", "find, lazy loads (after L1 miss)", "Cached queries only"],
              ["Invalidated by", "tx end / `clear()`", "Updates through Hibernate (bulk ops evict regions)", "Any change to a queried table"]
            ]
          },
          code: [
            {
              title: "Enabling L2 + query cache",
              lang: "yaml",
              src: `spring:
  jpa:
    properties:
      hibernate.cache.use_second_level_cache: true
      hibernate.cache.use_query_cache: true
      hibernate.cache.region.factory_class: jcache     # JCache, e.g. Ehcache 3 on the classpath
      jakarta.persistence.sharedCache.mode: ENABLE_SELECTIVE
      hibernate.generate_statistics: true              # check hit/miss ratios in dev`
            },
            {
              title: "Caching an entity, its collection and a query",
              src: `@Entity
@Cacheable
@org.hibernate.annotations.Cache(usage = CacheConcurrencyStrategy.READ_WRITE)
public class Country {
    @Id private String code;
    private String name;

    @OneToMany(mappedBy = "country")
    @org.hibernate.annotations.Cache(usage = CacheConcurrencyStrategy.READ_WRITE)
    private Set<City> cities;               // City must be cached too
}

public interface CountryRepository extends JpaRepository<Country, String> {
    @QueryHints(@QueryHint(name = "org.hibernate.cacheable", value = "true"))
    List<Country> findByContinent(String continent);
}`
            }
          ],
          tips: [
            "Native SQL updates bypass the cache and leave stale entries. Prefer JPQL bulk updates (which evict the region) or evict manually.",
            "With several app instances, a local (per-JVM) L2 cache gets out of sync. Use a clustered provider or only cache read-only data.",
            "Spring's `@Cacheable` (method results, often DTOs in Redis) is a different thing from Hibernate's L2 cache. Many teams prefer it because it is explicit."
          ],
          qa: [
            ["What is the difference between the first-level and second-level cache?", "The **first-level cache** is the persistence context: per `EntityManager`, always on, lives for one transaction, and holds managed objects. The **second-level cache** is per `SessionFactory`, **shared across transactions and threads**, opt-in per entity, and stores dehydrated entity state by id. A `find()` checks L1, then L2, then the database."],
            ["How does the query cache work and when is it useful?", "It maps **query text + parameters → list of entity ids**. On a hit, Hibernate skips the SQL and loads each entity by id, normally from L2. Any insert, update or delete on a table used by the query **invalidates** the cached results. So it helps only for **frequent, identical queries on rarely changing data**, such as lookup tables."],
            ["Which cache concurrency strategy would you choose?", "`READ_ONLY` for data that never changes (countries, currencies): fastest and safest. `READ_WRITE` for data that changes and must not be served stale: it uses soft locks during updates. `NONSTRICT_READ_WRITE` when brief staleness is fine. `TRANSACTIONAL` only with a JTA-capable provider."]
          ],
          hood: {
            impl: "`find()` resolves an entity through layers, and each layer fills the one above it on a miss.",
            diagram: `em.find(Country.class, "IN")
          │
          ▼
┌───────────────────────┐ hit
│ L1: persistence ctx   │─────► same managed instance
└─────────┬─────────────┘
          │ miss
          ▼
┌───────────────────────┐ hit
│ L2: region "Country"  │─────► assemble new instance, put in L1
│ "IN" → [India, ASIA]  │
└─────────┬─────────────┘
          │ miss
          ▼
┌───────────────────────┐
│ SQL SELECT ... id=?   │─────► put state in L2, instance in L1
└───────────────────────┘`,
            points: [
              "L2 stores arrays of field values, not objects, so each session gets its own instance and there is no shared mutable state.",
              "`READ_WRITE` puts a soft lock on the entry during an update; other sessions treat it as a miss until the transaction completes."
            ]
          }
        },
        {
          id: "osiv", t: "Open Session in View (OSIV)", level: "mid",
          tldr: "OSIV keeps the persistence context open for the whole web request so the view can lazy-load. Spring Boot enables it by default; turn it off for APIs.",
          points: [
            "Spring Boot registers `OpenEntityManagerInViewInterceptor` by default (`spring.jpa.open-in-view=true`) and logs a **startup warning** suggesting you configure it explicitly.",
            "With OSIV, the `EntityManager` opens at the start of the request and closes after the response is rendered. Lazy associations work in controllers, templates and JSON serialization.",
            "Cost: the persistence context (and usually a DB connection) lives for the whole request, including rendering and slow clients. That hurts **connection pool** capacity under load.",
            "Lazy loads after the service transaction run **outside any transaction**, one statement at a time (auto-commit). N+1 problems move into the view layer where nobody sees them.",
            "It blurs layers: the service no longer defines what data a use case needs. With OSIV off, a `LazyInitializationException` shows you exactly where a fetch plan is missing.",
            "Recommended: `spring.jpa.open-in-view=false`, fetch per use case in services, and return DTOs from controllers."
          ],
          table: {
            head: ["", "OSIV on (Boot default)", "OSIV off"],
            rows: [
              ["Lazy loading in controller / JSON", "Works", "`LazyInitializationException`"],
              ["Connection held", "Potentially the whole request", "Only during transactions"],
              ["Hidden N+1 in the view", "Common", "Not possible; fetching is explicit"],
              ["Good for", "Server-rendered prototypes", "REST APIs, high-traffic services"]
            ]
          },
          code: {
            title: "Turning it off and fetching explicitly",
            lang: "yaml",
            src: `# application.yml
spring:
  jpa:
    open-in-view: false        # also silences the startup warning
    properties:
      hibernate.default_batch_fetch_size: 50   # safety net for the lazy loads you keep`
          },
          tips: [
            "When you turn OSIV off in an existing app, run the integration tests: every `LazyInitializationException` points to a missing `JOIN FETCH`, entity graph or DTO.",
            "OSIV does not make the view part of the transaction. Changes made to entities in the controller are **not** flushed."
          ],
          qa: [
            ["What is Open Session in View and why is it considered an anti-pattern?", "**OSIV** keeps the Hibernate session (persistence context) open until the HTTP response is complete, so lazy associations can load in the web layer. It is called an anti-pattern because it **holds DB resources for the whole request**, runs lazy queries **outside transactions**, hides **N+1** problems in serialization, and removes clear ownership of data fetching from the service layer."],
            ["Is OSIV enabled by default in Spring Boot?", "**Yes**. `spring.jpa.open-in-view` defaults to `true` for web applications, and Boot logs a warning at startup when you have not set it explicitly. Most teams building REST APIs set it to `false`."],
            ["After disabling OSIV, the app throws LazyInitializationException everywhere. What do you do?", "That is the point: each exception shows a use case with **no fetch plan**. For each endpoint, load what it needs in the service: `JOIN FETCH` or `@EntityGraph` for entity graphs, **DTO projections** for read views, and `default_batch_fetch_size` as a safety net. Then map to DTOs before leaving the transaction."]
          ]
        },
        {
          id: "inheritance-auditing", t: "Inheritance strategies & auditing", level: "mid",
          tldr: "Choose SINGLE_TABLE for speed, JOINED for normalization, `@MappedSuperclass` for shared fields; use Spring Data auditing for created/modified columns.",
          points: [
            "**`SINGLE_TABLE`** (default): all subclasses in one table with a discriminator column (`dtype`). Fastest polymorphic queries, but subclass columns must be nullable.",
            "**`JOINED`**: a parent table plus one table per subclass sharing the primary key. Normalized and allows NOT NULL, but every polymorphic query needs joins.",
            "**`TABLE_PER_CLASS`**: one full table per concrete class. Polymorphic queries become `UNION ALL`, and `IDENTITY` ids cannot be used. Rarely the right choice.",
            "**`@MappedSuperclass`**: not an entity, just shared mapped fields (id, version, audit columns) copied into each subclass table. No polymorphic queries on the base type.",
            "**Spring Data auditing**: `@EnableJpaAuditing` + `@EntityListeners(AuditingEntityListener.class)` fills `@CreatedDate`, `@LastModifiedDate`, `@CreatedBy`, `@LastModifiedBy`. The user comes from an `AuditorAware<T>` bean.",
            "Alternatives: Hibernate `@CreationTimestamp`/`@UpdateTimestamp`, JPA `@PrePersist`/`@PreUpdate` callbacks, and **Hibernate Envers** (`@Audited`) for full history tables."
          ],
          table: {
            head: ["Strategy", "Tables", "Polymorphic query", "NOT NULL subclass cols", "Use when"],
            rows: [
              ["`SINGLE_TABLE`", "1", "Fast, no joins", "No", "Few subclass fields, speed matters"],
              ["`JOINED`", "1 + one per subclass", "Joins", "Yes", "Many subclass fields, integrity matters"],
              ["`TABLE_PER_CLASS`", "One per concrete class", "`UNION ALL`, slow", "Yes", "Rarely query the base type"],
              ["`@MappedSuperclass`", "One per subclass", "Not supported", "Yes", "Only sharing common columns"]
            ]
          },
          code: [
            {
              title: "Base entity with auditing + a SINGLE_TABLE hierarchy",
              src: `@MappedSuperclass
@EntityListeners(AuditingEntityListener.class)
public abstract class BaseEntity {
    @Id @GeneratedValue(strategy = GenerationType.SEQUENCE) protected Long id;
    @Version protected Long version;
    @CreatedDate @Column(updatable = false) protected Instant createdAt;
    @LastModifiedDate protected Instant updatedAt;
    @CreatedBy @Column(updatable = false) protected String createdBy;
    @LastModifiedBy protected String updatedBy;
}

@Entity
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "dtype")
public abstract class Payment extends BaseEntity { private BigDecimal amount; }

@Entity @DiscriminatorValue("CARD")
public class CardPayment extends Payment { private String cardNumber; }

@Entity @DiscriminatorValue("UPI")
public class UpiPayment extends Payment { private String upiId; }

@Configuration
@EnableJpaAuditing
class AuditConfig {
    @Bean
    AuditorAware<String> auditor() {
        return () -> Optional.ofNullable(SecurityContextHolder.getContext().getAuthentication())
                             .map(Authentication::getName);
    }
}`
            },
            {
              title: "SINGLE_TABLE vs JOINED in SQL",
              lang: "sql",
              src: `-- SINGLE_TABLE: one table, a discriminator column, nullable subclass columns
CREATE TABLE payment (id INTEGER PRIMARY KEY, dtype TEXT NOT NULL, amount INTEGER,
                      card_number TEXT, upi_id TEXT);
INSERT INTO payment VALUES (1,'CARD',500,'4111-xxxx',NULL),(2,'UPI',200,NULL,'jeet@bank');
SELECT * FROM payment;                       -- polymorphic query: no joins
SELECT id, amount FROM payment WHERE dtype = 'UPI';

-- JOINED: parent table + one table per subclass, joined on the PK
CREATE TABLE payment_j (id INTEGER PRIMARY KEY, amount INTEGER);
CREATE TABLE card_payment (id INTEGER PRIMARY KEY REFERENCES payment_j(id), card_number TEXT NOT NULL);
CREATE TABLE upi_payment  (id INTEGER PRIMARY KEY REFERENCES payment_j(id), upi_id TEXT NOT NULL);
INSERT INTO payment_j VALUES (1,500),(2,200);
INSERT INTO card_payment VALUES (1,'4111-xxxx');
INSERT INTO upi_payment VALUES (2,'jeet@bank');
SELECT p.id, p.amount,
       CASE WHEN c.id IS NOT NULL THEN 'CARD' ELSE 'UPI' END AS type,
       c.card_number, u.upi_id
FROM payment_j p
LEFT JOIN card_payment c ON c.id = p.id
LEFT JOIN upi_payment  u ON u.id = p.id;`,
              out: `id  dtype  amount  card_number  upi_id   
--  -----  ------  -----------  ---------
1   CARD   500     4111-xxxx             
2   UPI    200                  jeet@bank
id  amount
--  ------
2   200   
id  amount  type  card_number  upi_id   
--  ------  ----  -----------  ---------
1   500     CARD  4111-xxxx             
2   200     UPI                jeet@bank`
            }
          ],
          tips: [
            "Prefer composition over deep entity hierarchies. Inheritance in JPA is hard to change once data exists.",
            "Auditing timestamps come from the app clock. Use `Instant` (UTC) and keep server clocks in sync, or let the DB set them with defaults."
          ],
          qa: [
            ["Compare the JPA inheritance strategies.", "**SINGLE_TABLE** puts the whole hierarchy in one table with a discriminator: fastest, but subclass columns must be nullable. **JOINED** uses a table per class joined by primary key: normalized with proper constraints, but polymorphic queries need joins. **TABLE_PER_CLASS** duplicates parent columns in each concrete table and uses `UNION` for polymorphic queries: rarely used. **`@MappedSuperclass`** just shares mappings without being an entity."],
            ["What is the difference between `@MappedSuperclass` and `@Inheritance`?", "A **`@MappedSuperclass`** is not an entity: it has no table and you cannot query it or reference it in relationships. It just contributes its mapped fields (id, version, audit columns) to each subclass. **`@Inheritance`** on an `@Entity` creates a real polymorphic hierarchy that can be queried as the base type and used in associations."],
            ["How do you add created/updated audit columns automatically?", "Enable **Spring Data JPA auditing** with `@EnableJpaAuditing`, register `@EntityListeners(AuditingEntityListener.class)` on a base class, and annotate fields with `@CreatedDate`, `@LastModifiedDate`, `@CreatedBy`, `@LastModifiedBy`. Provide an **`AuditorAware`** bean that returns the current user, usually from Spring Security. For full change history, use **Hibernate Envers**."]
          ]
        },
        {
          id: "performance", t: "Performance tuning checklist", level: "adv",
          tldr: "Fetch only what you need, batch your writes, keep persistence contexts small, and always look at the generated SQL.",
          points: [
            "**See the SQL**: log `org.hibernate.SQL` in dev, enable `hibernate.generate_statistics`, and test query counts. Most JPA performance bugs are invisible until you look.",
            "**Reads**: LAZY everywhere, fetch joins or entity graphs per use case, `default_batch_fetch_size` as a safety net, **DTO projections** for lists and reports, `readOnly = true` transactions.",
            "**Writes**: `SEQUENCE` ids, `hibernate.jdbc.batch_size` (e.g. 50) with `order_inserts`/`order_updates`, `flush()`+`clear()` every batch, bulk JPQL or SQL for mass updates.",
            "**Big reads**: paginate with keyset, or stream with `Stream<T>` plus a fetch size, and detach or clear as you go. Never `findAll()` a large table.",
            "**Database side**: index foreign keys and filter columns (PostgreSQL does not index FKs automatically), size the HikariCP pool to the DB, and keep transactions short.",
            "**Schema**: `ddl-auto=validate` or `none` in production with Flyway/Liquibase. Turn on `hibernate.query.in_clause_parameter_padding` for varying `IN` lists to reuse query plans."
          ],
          table: {
            head: ["Problem", "Symptom", "Fix"],
            rows: [
              ["N+1 selects", "Hundreds of similar queries per request", "`JOIN FETCH`, `@EntityGraph`, batch size, DTOs"],
              ["Inserts one by one", "Slow imports, one round trip per row", "SEQUENCE ids + `jdbc.batch_size` + ordering"],
              ["Huge persistence context", "Memory growth, slow flushes", "`flush()`/`clear()` per batch, `StatelessSession`"],
              ["Loading full entities for lists", "Wide SELECTs, dirty-check cost", "Interface or record projections"],
              ["Deep OFFSET pages", "Slow page 1000", "Keyset pagination (`Window`)"],
              ["Pool exhaustion", "Timeouts waiting for connections", "OSIV off, short tx, no remote calls in tx"]
            ]
          },
          code: [
            {
              title: "Batch-friendly settings",
              lang: "yaml",
              src: `spring:
  jpa:
    open-in-view: false
    hibernate:
      ddl-auto: validate
    properties:
      hibernate.jdbc.batch_size: 50
      hibernate.order_inserts: true
      hibernate.order_updates: true
      hibernate.default_batch_fetch_size: 50
      hibernate.query.in_clause_parameter_padding: true
      hibernate.query.fail_on_pagination_over_collection_fetch: true
logging:
  level:
    org.hibernate.SQL: debug                  # dev only`
            },
            {
              title: "Batch insert loop that keeps memory flat",
              src: `@Transactional
public void importProducts(List<ProductRow> rows) {
    int batchSize = 50;                                 // match hibernate.jdbc.batch_size
    for (int i = 0; i < rows.size(); i++) {
        em.persist(Product.from(rows.get(i)));          // SEQUENCE id: no immediate INSERT
        if ((i + 1) % batchSize == 0) {
            em.flush();                                 // send one JDBC batch
            em.clear();                                 // drop managed entities + snapshots
        }
    }
}`
            }
          ],
          tips: [
            "`saveAll()` alone does not batch. You need `hibernate.jdbc.batch_size` and non-IDENTITY ids.",
            "Measure before tuning. A single slow query found with `EXPLAIN` usually matters more than any Hibernate setting."
          ],
          qa: [
            ["How do you make bulk inserts fast with Hibernate?", "Use **`SEQUENCE`** ids (pooled), set **`hibernate.jdbc.batch_size`** and `order_inserts`, then **flush and clear** every batch so the persistence context stays small. With IDENTITY ids Hibernate cannot batch inserts. For really large loads, use a `StatelessSession`, JDBC batch or the database's bulk load tool."],
            ["A list endpoint is slow. How do you investigate?", "First **look at the SQL**: enable SQL logging or statistics and count queries. Typical findings are **N+1** (fix with fetch joins or batch size), loading **full entities** for a list (switch to a DTO projection), a **missing index** (check `EXPLAIN`), deep **OFFSET** pages (keyset), or an expensive **count query** for `Page`. Fix the biggest one and measure again."],
            ["Why use DTO projections instead of entities for read-only screens?", "Projections **select only the needed columns**, create no managed entities, take **no snapshots**, need no dirty checking, and cannot trigger lazy loading. They are faster and safer to serialize. Use entities when you intend to **modify** them in the same transaction."],
            ["What `ddl-auto` setting do you use in production and why?", "**`validate`** or **`none`**, with the schema owned by **Flyway or Liquibase** migrations. `update` cannot handle renames or data migrations, may make changes nobody reviewed, and never drops anything. `create`/`create-drop` destroy data and are only for tests."]
          ]
        }
      ]
    }
  ]
});
