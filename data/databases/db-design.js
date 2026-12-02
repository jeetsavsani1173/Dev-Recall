/* Dev Recall — Database Design & Normalization interview cheat sheet.
   Sources consulted: PostgreSQL documentation (constraints, DDL, UUID functions, row security),
   SQLite documentation (foreign keys, STRICT tables, partial indexes), RFC 9562 (UUIDv7),
   Codd/Date normal-form definitions, Kimball dimensional-modelling notes, and common question
   lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet with
   `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "db-design",
  module: "databases",
  title: "Database Design & Normalization",
  sub: "Keys, ER modelling, 1NF→BCNF, denormalization and real-world schema trade-offs",
  lang: "sql",
  intro: "Design rounds check whether you can turn a fuzzy requirement into **tables, keys and constraints** that keep data correct, and whether you know when to bend the rules for speed. Expect definitions (keys, normal forms, anomalies), a decomposition exercise, and a whiteboard schema such as an online shop or a URL shortener. Read the 15-minute revision, run the SQLite snippets in your head, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "**RDBMS** = DBMS that stores data as relations (tables) with keys, constraints, joins, SQL and ACID transactions.",
    "Super key ⊇ candidate key (minimal super key) → one is chosen as **primary key**; the rest are **alternate keys**. A **foreign key** points at a candidate key of another table.",
    "**Surrogate key** = meaningless generated ID; **natural key** = real-world value (email, ISBN). Common default: surrogate PK + `UNIQUE` on the natural key.",
    "Referential actions on delete/update: `CASCADE`, `SET NULL`, `SET DEFAULT`, `RESTRICT`, `NO ACTION` (default). Index the FK column on the child side.",
    "Cardinality: 1:1 → FK with `UNIQUE`; 1:N → FK on the **many** side; M:N → **junction table** with a composite PK of both FKs.",
    "A **weak entity** has no key of its own; its PK = owner's PK + a partial key (order_id, line_no).",
    "**Functional dependency** X → Y: the same X always gives the same Y. Normal forms are rules about which FDs are allowed.",
    "Anomalies of a bad table: **insert** (can't add a fact without an unrelated one), **update** (same fact in many rows), **delete** (losing a fact by deleting another).",
    "**1NF** atomic values, no repeating groups. **2NF** no partial dependency on part of a composite key. **3NF** no transitive dependency (non-key → non-key).",
    "**BCNF**: for every non-trivial X → Y, X is a super key. 3NF allows Y to be prime; BCNF does not. BCNF may lose dependency preservation.",
    "**4NF** removes independent multi-valued facts in one table; **5NF** removes join dependencies. Rare in interviews beyond the definition.",
    "**Denormalize** only for measured read hot spots: counters, snapshots, read models. You then own keeping copies in sync.",
    "**OLTP** = many small writes, normalized. **OLAP** = big scans/aggregates, star schema (fact + dimensions), columnar storage.",
    "Random UUIDv4 PKs fragment B-tree indexes; **UUIDv7** is time-ordered (RFC 9562) and inserts near the right edge like an auto-increment.",
    "Soft delete = `deleted_at` + partial unique index + filtered views. Audit = `created_at/updated_at/created_by` or a separate history table.",
    "Zero-downtime migrations use **expand → migrate → contract**: add new shape, dual-write and backfill, switch reads, then drop the old shape."
  ],
  groups: [
    {
      g: "Relational foundations",
      items: [
        {
          id: "relational-model", t: "DBMS vs RDBMS & relational terms", level: "basic",
          tldr: "An RDBMS stores data as relations (tables) linked by keys and protects it with constraints and transactions.",
          points: [
            "A **DBMS** is any software that stores and manages data: files, hierarchical, network, document or key-value stores all count.",
            "An **RDBMS** follows Codd's relational model: data lives in **relations** (tables), rows are related through **keys**, and you query with a declarative language (SQL).",
            "Relational terms: **relation** = table, **tuple** = row, **attribute** = column, **domain** = set of allowed values, **degree** = number of columns, **cardinality** = number of rows.",
            "A relation is a **set**: rows have no order and (in theory) no duplicates. That is why every table should have a key.",
            "**Integrity rules**: entity integrity (PK is never NULL) and referential integrity (every FK value matches an existing parent key or is NULL).",
            "The **schema** is the structure (tables, columns, constraints); an **instance** is the data at one moment."
          ],
          table: {
            title: "DBMS vs RDBMS",
            head: ["Aspect", "DBMS (general)", "RDBMS"],
            rows: [
              ["Data shape", "Files, trees, documents, key-value", "Tables of rows and columns"],
              ["Relationships", "Pointers or app code", "Primary and foreign keys, joins"],
              ["Integrity", "Mostly enforced by the app", "Constraints enforced by the engine"],
              ["Query language", "Product-specific API", "SQL (declarative)"],
              ["Transactions", "May be missing", "ACID transactions"],
              ["Normalization", "Not applicable", "Core design discipline"],
              ["Examples", "File systems, early IMS, many NoSQL stores", "PostgreSQL, MySQL, SQL Server, Oracle, SQLite"]
            ]
          },
          tips: [
            "Do not say “an RDBMS is a DBMS with tables” and stop. Mention keys, constraints, joins, SQL and ACID.",
            "**Cardinality** means two things: the row count of a table, and the 1:1 / 1:N / M:N ratio of a relationship. Say which one you mean."
          ],
          qa: [
            ["What is the difference between a DBMS and an RDBMS?", "A **DBMS** is any system that stores and retrieves data. An **RDBMS** is a DBMS built on the relational model: data is kept in tables, tables are linked with primary and foreign keys, the engine enforces constraints, and you query with SQL inside ACID transactions.\nSo every RDBMS is a DBMS, but document stores or plain file stores are DBMSs that are not relational."],
            ["Define tuple, attribute, domain, degree and cardinality.", "A **tuple** is a row and an **attribute** is a column. The **domain** is the set of legal values for an attribute, such as positive integers. **Degree** is the number of attributes in the relation, and **cardinality** is the number of tuples it currently holds."],
            ["What are entity integrity and referential integrity?", "**Entity integrity** says the primary key must be unique and never NULL, so every row can be identified. **Referential integrity** says every foreign key value must match an existing key in the parent table, or be NULL if that is allowed. Databases enforce both with PK and FK constraints."]
          ]
        },
        {
          id: "keys", t: "Keys: super, candidate, primary, foreign, surrogate", level: "basic",
          tldr: "A candidate key is a minimal set of columns that identifies a row; you pick one as primary key and enforce the rest with UNIQUE.",
          points: [
            "**Super key**: any set of columns that uniquely identifies a row. `{emp_id, name}` is a super key if `emp_id` alone is.",
            "**Candidate key**: a super key with no extra columns (minimal). A table can have several: `emp_id`, `email`, `ssn`.",
            "**Primary key**: the candidate key you choose as the main identifier. Unique and NOT NULL, one per table. The rest are **alternate keys** and get `UNIQUE` constraints.",
            "**Composite key**: a key of two or more columns, typical in junction tables (`student_id, course_id`).",
            "**Foreign key**: column(s) in a child table that reference a candidate key (usually the PK) of a parent table.",
            "**Surrogate key** is generated and meaningless (`BIGINT` identity, UUID). **Natural key** comes from the domain (ISBN, country code). Natural keys can change or be reused; surrogates never do."
          ],
          table: {
            title: "Surrogate vs natural keys",
            head: ["", "Surrogate key", "Natural key"],
            rows: [
              ["Example", "`id BIGINT GENERATED ALWAYS AS IDENTITY`", "`email`, `isbn`, `country_code`"],
              ["Stability", "Never changes", "Can change (email, name) and cascade everywhere"],
              ["Size", "Small, fixed (8 or 16 bytes)", "Often wide strings, bigger indexes"],
              ["Meaning", "None, so it leaks nothing", "Self-describing, fewer joins"],
              ["Duplicate risk", "Must still add UNIQUE on the business key", "Uniqueness is built in"],
              ["Good fit", "Most entity tables", "Stable codes: ISO currency, lookup tables"]
            ]
          },
          code: {
            title: "Surrogate PK, alternate keys, composite PK",
            src: `CREATE TABLE employee (
  emp_id INTEGER PRIMARY KEY,         -- surrogate primary key
  email  TEXT NOT NULL UNIQUE,        -- candidate key -> alternate key
  ssn    TEXT NOT NULL UNIQUE,        -- another alternate key
  name   TEXT NOT NULL
);
CREATE TABLE project (code TEXT PRIMARY KEY, title TEXT NOT NULL); -- natural key
CREATE TABLE assignment (
  emp_id INTEGER NOT NULL REFERENCES employee(emp_id),
  code   TEXT    NOT NULL REFERENCES project(code),
  role   TEXT    NOT NULL,
  PRIMARY KEY (emp_id, code)          -- composite key
);
INSERT INTO employee (email, ssn, name)
VALUES ('asha@x.io', '111', 'Asha'), ('ravi@x.io', '222', 'Ravi');
INSERT INTO project VALUES ('SRCH', 'Search'), ('BILL', 'Billing');
INSERT INTO assignment VALUES (1, 'SRCH', 'lead'), (1, 'BILL', 'dev'), (2, 'SRCH', 'dev');
INSERT OR IGNORE INTO assignment VALUES (1, 'SRCH', 'dev');  -- same pair: skipped
INSERT OR IGNORE INTO employee (email, ssn, name) VALUES ('asha@x.io', '333', 'Fake');
SELECT e.name, a.code, a.role
FROM assignment a JOIN employee e USING (emp_id)
ORDER BY e.name, a.code;
SELECT count(*) AS employees FROM employee;`,
            out: `name  code  role
----  ----  ----
Asha  BILL  dev 
Asha  SRCH  lead
Ravi  SRCH  dev 
employees
---------
2`
          },
          tips: [
            "A surrogate PK alone does not stop duplicates. Always add `UNIQUE` on the real business key too.",
            "Every candidate key is a super key, but not the other way round.",
            "In most engines a PK automatically creates a unique index. A FK does **not** create an index on the child column (MySQL InnoDB is the exception)."
          ],
          qa: [
            ["Difference between a super key, a candidate key and a primary key?", "A **super key** is any column set that uniquely identifies a row, even with extra columns. A **candidate key** is a minimal super key: drop any column and it stops being unique. The **primary key** is the one candidate key we pick as the main identifier; it must be unique and not NULL. The other candidate keys become alternate keys."],
            ["Primary key vs unique key?", "Both enforce uniqueness. A **primary key** is one per table, can never be NULL, and is the default target for foreign keys. A **unique constraint** can appear many times per table and usually allows NULLs (in most engines, several NULLs, because NULL is not equal to NULL)."],
            ["Would you use a natural key or a surrogate key?", "Usually a **surrogate key** for entity tables, because business values like email or phone change and would cascade into every child table. I still put a `UNIQUE` constraint on the natural key so duplicates are impossible.\nFor small, truly stable code lists (ISO country or currency codes) a natural key is fine and saves joins."],
            ["Can a foreign key reference a non-primary-key column?", "Yes. A foreign key can reference any **candidate key**, meaning a column set with a `PRIMARY KEY` or `UNIQUE` constraint. It cannot reference a column that is not guaranteed unique."]
          ]
        },
        {
          id: "constraints", t: "Constraints & referential actions", level: "basic",
          tldr: "Constraints let the database reject bad data; referential actions decide what happens to children when a parent changes.",
          points: [
            "Column/table constraints: `NOT NULL`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY`, `CHECK`, `DEFAULT`. PostgreSQL also has `EXCLUDE` (for example, no overlapping bookings).",
            "Referential actions on `ON DELETE` / `ON UPDATE`: `CASCADE` (delete or update children too), `SET NULL`, `SET DEFAULT`, `RESTRICT` (fail at once), `NO ACTION` (default; fail at end of statement, or at commit if deferred).",
            "Pick by meaning: order lines **CASCADE** with the order; a ticket's assignee is **SET NULL** when a user leaves; an invoice's customer is **RESTRICT**ed so history is never lost.",
            "**Deferrable** constraints (PostgreSQL `DEFERRABLE INITIALLY DEFERRED`) are checked at commit. Useful for circular references or swapping unique values.",
            "Constraints are the last line of defence: app validation can be bypassed by scripts, other services or race conditions; the DB constraint cannot.",
            "SQLite only enforces foreign keys after `PRAGMA foreign_keys = ON`, per connection."
          ],
          table: {
            title: "Referential actions",
            head: ["Action", "When the parent row is deleted", "Typical use"],
            rows: [
              ["`CASCADE`", "Children are deleted too", "Order → order lines, post → its likes"],
              ["`SET NULL`", "Child FK becomes NULL", "Optional link: ticket → assignee"],
              ["`SET DEFAULT`", "Child FK becomes its default", "Reassign to a placeholder row"],
              ["`RESTRICT`", "Delete fails immediately", "Protect financial history"],
              ["`NO ACTION`", "Delete fails at end of statement (or commit if deferred)", "Default; like RESTRICT but deferrable"]
            ]
          },
          code: {
            title: "CHECK, CASCADE and SET NULL in action",
            src: `PRAGMA foreign_keys = ON;            -- SQLite: FKs are off by default
CREATE TABLE customer (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE orders (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customer(id) ON DELETE CASCADE,
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0)
);
CREATE TABLE ticket (
  id          INTEGER PRIMARY KEY,
  customer_id INTEGER REFERENCES customer(id) ON DELETE SET NULL,
  subject     TEXT NOT NULL
);
INSERT INTO customer VALUES (1, 'Asha'), (2, 'Ravi');
INSERT INTO orders VALUES (10, 1, 2500), (11, 1, 900), (12, 2, 4000);
INSERT INTO ticket VALUES (100, 1, 'Late delivery');
INSERT OR IGNORE INTO orders VALUES (13, 2, -5);   -- CHECK fails: row skipped
DELETE FROM customer WHERE id = 1;
SELECT id, customer_id, total_cents FROM orders;
SELECT id, customer_id IS NULL AS orphaned_link, subject FROM ticket;`,
            out: `id  customer_id  total_cents
--  -----------  -----------
12  2            4000       
id   orphaned_link  subject      
---  -------------  -------------
100  1              Late delivery`
          },
          tips: [
            "`CASCADE` on a big parent can delete millions of rows in one transaction and hold locks. Be careful on hot tables.",
            "Always index the FK column in the child table. Without it, every parent delete or key update scans the whole child table.",
            "`CHECK` cannot reference other rows or tables in most engines. Use a FK, a trigger or an exclusion constraint for that."
          ],
          qa: [
            ["What is the difference between `RESTRICT` and `NO ACTION`?", "Both block deleting a parent that still has children. **RESTRICT** checks immediately, row by row. **NO ACTION** (the SQL default) checks at the end of the statement, and if the constraint is deferrable it can wait until commit. So `NO ACTION` lets a later step in the same transaction fix the reference first."],
            ["When would you use `ON DELETE CASCADE` and when would you avoid it?", "Use **CASCADE** for true composition, where children make no sense alone: order lines, a post's likes. Avoid it for independent or financial data, such as invoices of a customer, where silent mass deletion would destroy history. There I use `RESTRICT` plus soft deletes."],
            ["Why keep constraints in the database if the application already validates?", "Because the database is shared by many writers: other services, migrations, admin scripts and concurrent requests. App checks can race (two requests both see the email as free); a **UNIQUE constraint** cannot. Constraints also document the model and help the optimizer."]
          ],
          hood: {
            impl: "A FK is enforced by an index lookup on the parent for every child write, and by a lookup on the child for every parent delete or key update.",
            diagram: `INSERT INTO orders(customer_id=7)       DELETE FROM customer WHERE id=7
          │                                        │
          ▼                                        ▼
┌──────────────────────┐              ┌──────────────────────────┐
│ customer PK index    │              │ orders(customer_id) idx? │
│ probe id = 7         │              │ yes → index probe (fast) │
│ found? else → error  │              │ no  → full table scan    │
└──────────────────────┘              └──────────────────────────┘
  parent PK index always exists          child FK index is on YOU`,
            points: [
              "The parent side is cheap because the referenced key always has a unique index.",
              "PostgreSQL implements FKs with internal system triggers, and takes a `FOR KEY SHARE` lock on the parent row so it cannot vanish mid-transaction.",
              "Bulk loads sometimes disable or defer FKs and validate afterwards; PostgreSQL offers `ADD CONSTRAINT ... NOT VALID` then `VALIDATE CONSTRAINT`."
            ]
          }
        }
      ]
    },
    {
      g: "ER modelling",
      items: [
        {
          id: "er-model", t: "ER modelling: entities, attributes, weak entities", level: "basic",
          tldr: "An ER model names the things (entities), their facts (attributes) and how they relate, before you write any table.",
          points: [
            "**Entity** = a thing you store facts about (Customer, Order). **Entity set** = all of them; it becomes a table.",
            "Attribute kinds: **simple** (price), **composite** (address = street + city + zip), **multi-valued** (phone numbers) → separate table, **derived** (age from birth date) → usually not stored, **key** attribute (underlined).",
            "A **relationship** links entities (Customer *places* Order). It has a **cardinality** (1:1, 1:N, M:N) and a **participation**: total (every order must have a customer) or partial.",
            "A **weak entity** cannot be identified by its own attributes. It depends on an owner through an **identifying relationship**, and its key is owner key + **partial key** (`order_id, line_no`).",
            "Relationships can have their own attributes (an enrollment's `grade`). For M:N these become columns of the junction table.",
            "Notations: Chen (diamonds for relationships) in textbooks, **crow's foot** in industry tools. Know how to read both."
          ],
          table: {
            title: "Mapping ER constructs to tables",
            head: ["ER construct", "Becomes"],
            rows: [
              ["Strong entity", "Table with its own PK"],
              ["Composite attribute", "Several columns (`street`, `city`, `zip`)"],
              ["Multi-valued attribute", "Child table (`customer_phone(customer_id, phone)`)"],
              ["Derived attribute", "Computed in a query, view or generated column"],
              ["Weak entity", "Table with PK = owner FK + partial key, `ON DELETE CASCADE`"],
              ["1:N relationship", "FK column on the N side"],
              ["M:N relationship", "Junction table with both FKs as composite PK"],
              ["Total participation", "`NOT NULL` on the FK"]
            ]
          },
          tips: [
            "Start every design question by listing entities and their relationships out loud. It shows structure before you jump into columns.",
            "Store birth date, not age. Store line price and quantity; compute totals unless you need a snapshot."
          ],
          qa: [
            ["What is a weak entity? Give an example.", "A **weak entity** has no key of its own and only makes sense with its owner. An order line is identified by its order plus a line number, so its PK is `(order_id, line_no)` and it is deleted when the order is deleted. Other examples: a hotel room within a building, a dependant of an employee."],
            ["How do you map a multi-valued attribute to tables?", "Put it in a **separate child table** with a FK to the owner, for example `customer_phone(customer_id, phone, PRIMARY KEY(customer_id, phone))`. Storing a comma-separated list in one column breaks 1NF and makes searching and constraints impossible."],
            ["What is the difference between total and partial participation?", "**Total participation** means every entity must take part in the relationship: every order must belong to a customer, so `customer_id` is `NOT NULL`. **Partial participation** means it is optional: not every customer has placed an order, and a ticket's assignee may be NULL."]
          ],
          hood: {
            impl: "Turning an ER diagram into tables is mechanical: entities become tables, the N side gets the FK, and M:N becomes a junction table.",
            diagram: `ER (crow's foot)                         Tables
┌──────────┐ 1     N ┌──────────┐         customer(id PK, name)
│ Customer │────────<│  Order   │         orders(id PK,
└──────────┘ places  └────┬─────┘                customer_id FK NOT NULL)
                          │ 1
                          │ contains (identifying)
                          ▼ N
                    ┌───────────┐   M   N ┌─────────┐
                    │ OrderLine │>───────<│ Product │
                    └───────────┘         └─────────┘
order_line(order_id FK, line_no, product_id FK, qty,
           PRIMARY KEY (order_id, line_no))`,
            points: [
              "OrderLine is weak: its key borrows `order_id` from its owner.",
              "OrderLine also acts as the junction that resolves the M:N between Order and Product, with its own attributes (`qty`, `unit_price`)."
            ]
          }
        },
        {
          id: "cardinality", t: "Cardinality: 1:1, 1:N, M:N & junction tables", level: "basic",
          tldr: "Put the FK on the many side for 1:N, add UNIQUE to it for 1:1, and use a junction table for M:N.",
          points: [
            "**1:N** (customer → orders): FK `customer_id` in `orders`. Never put a list of order ids in `customer`.",
            "**1:1** (user → profile): FK in the dependent table with `UNIQUE`, or share the PK (`profile.user_id` is both PK and FK). Use it to split rarely-read or sensitive columns, or optional data.",
            "**M:N** (students ↔ courses): a **junction / associative / bridge table** `enrollment(student_id, course_id)` with a composite PK, which also stops duplicate pairs.",
            "The junction table can carry relationship data: `enrolled_at`, `grade`, `role`. At that point it is often a real entity (Enrollment, Membership).",
            "Add a second index on the junction in reverse order (`course_id, student_id`) so lookups from both sides are fast.",
            "Self-referencing relationships: `employee.manager_id → employee.id` (1:N tree) or `follows(follower_id, followee_id)` (M:N graph)."
          ],
          code: {
            title: "1:1 and M:N with a junction table",
            src: `CREATE TABLE student (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE student_profile (                -- 1:1: PK is also the FK
  student_id INTEGER PRIMARY KEY REFERENCES student(id),
  bio TEXT
);
CREATE TABLE course (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE enrollment (                     -- M:N junction table
  student_id INTEGER NOT NULL REFERENCES student(id),
  course_id  INTEGER NOT NULL REFERENCES course(id),
  grade      TEXT,                            -- attribute of the relationship
  PRIMARY KEY (student_id, course_id)
);
CREATE INDEX enrollment_by_course ON enrollment(course_id, student_id);
INSERT INTO student VALUES (1, 'Asha'), (2, 'Ravi'), (3, 'Mei');
INSERT INTO course  VALUES (10, 'Databases'), (20, 'Networks');
INSERT INTO enrollment VALUES (1, 10, 'A'), (1, 20, 'B'), (2, 10, NULL), (3, 20, 'A');
SELECT c.title, count(*) AS students, group_concat(s.name, ', ') AS names
FROM course c
JOIN enrollment e ON e.course_id = c.id
JOIN student s    ON s.id = e.student_id
GROUP BY c.id ORDER BY c.title;`,
            out: `title      students  names     
---------  --------  ----------
Databases  2         Asha, Ravi
Networks   2         Asha, Mei`
          },
          tips: [
            "Comma-separated id lists (`tags = '1,4,9'`) are the classic anti-pattern. Use a junction table.",
            "If a 1:1 side is optional, the FK belongs on the optional side so the mandatory table has no NULLs."
          ],
          qa: [
            ["How do you model a many-to-many relationship?", "With a **junction table** that holds a FK to each side, for example `enrollment(student_id, course_id)`. Its PK is the pair, which prevents duplicates, and I add an index on the reversed pair for lookups from the other side. Any data about the relationship itself, like `grade` or `joined_at`, goes in the junction table."],
            ["Where does the foreign key go in a one-to-many relationship?", "On the **many** side. Each order stores its `customer_id`; the customer stores nothing about orders. Putting it on the one side would need a list in a single column, which breaks 1NF."],
            ["When would you split data into a 1:1 table?", "When some columns are **optional, large, rarely read or sensitive**: a user's profile blob, KYC documents, or billing details with stricter access. It keeps the main row narrow and hot in cache. If the data is always read together and always present, keep it in one table."]
          ]
        }
      ]
    },
    {
      g: "Normalization",
      items: [
        {
          id: "functional-deps", t: "Functional dependencies & finding keys", level: "mid",
          tldr: "X → Y means rows that agree on X always agree on Y; closures of attribute sets tell you the candidate keys.",
          points: [
            "**Functional dependency** X → Y: for any two rows, equal X values force equal Y values. `emp_id → name`, `zip → city`.",
            "**Trivial** FD: Y is a subset of X (`{a,b} → a`). Normal forms only care about non-trivial ones.",
            "**Full** dependency: Y depends on the whole key. **Partial**: Y depends on part of a composite key (2NF problem). **Transitive**: key → A → B where A is not a key (3NF problem).",
            "**Armstrong's axioms**: reflexivity (Y ⊆ X ⇒ X → Y), augmentation (X → Y ⇒ XZ → YZ), transitivity (X → Y, Y → Z ⇒ X → Z). Derived: union, decomposition, pseudo-transitivity.",
            "**Attribute closure** X⁺ = everything X determines. If X⁺ contains all attributes, X is a super key; if no proper subset does, it is a candidate key.",
            "**Prime attribute** = belongs to some candidate key. Matters for 2NF/3NF definitions.",
            "Trick: attributes that never appear on any right-hand side must be in **every** candidate key."
          ],
          code: {
            title: "Attribute closure and candidate keys (Python)",
            lang: "py",
            src: `from itertools import combinations

def closure(attrs, fds):
    result = set(attrs)
    changed = True
    while changed:
        changed = False
        for lhs, rhs in fds:
            if set(lhs) <= result and not set(rhs) <= result:
                result |= set(rhs)
                changed = True
    return result

R = "ABCDE"
fds = [("A", "B"), ("B", "C"), ("CD", "E")]   # A→B, B→C, CD→E
print("A+  =", "".join(sorted(closure("A", fds))))
print("AD+ =", "".join(sorted(closure("AD", fds))))

keys = []
for size in range(1, len(R) + 1):
    for combo in combinations(R, size):
        if closure(combo, fds) == set(R) and not any(set(k) <= set(combo) for k in keys):
            keys.append("".join(combo))
print("candidate keys:", keys)`,
            out: `A+  = ABC
AD+ = ABCDE
candidate keys: ['AD']`
          },
          tips: [
            "FDs come from business rules, not from the sample data. Three rows that happen to agree prove nothing.",
            "In the example, A and D never appear on a right-hand side, so every key must contain both. That shortcut saves time in exams."
          ],
          qa: [
            ["What is a functional dependency?", "A **functional dependency** X → Y says that X determines Y: whenever two rows have the same X, they must have the same Y. For example `isbn → title`. Normal forms are defined in terms of which FDs a table is allowed to have."],
            ["How do you find the candidate keys of a relation from its FDs?", "Compute **attribute closures**. Start with attributes that never appear on a right-hand side; they must be in every key. Take their closure; if it covers all attributes, that set is the key. Otherwise add other attributes one at a time and test, keeping only minimal sets."],
            ["What is the difference between a partial and a transitive dependency?", "A **partial dependency** is a non-key column depending on only part of a composite key, like `course_title` depending on `course_id` in a `(student_id, course_id)` table; it violates 2NF. A **transitive dependency** is a non-key column depending on another non-key column, like `dept_name` depending on `dept_id` in an employee table; it violates 3NF."]
          ]
        },
        {
          id: "anomalies", t: "Insert, update & delete anomalies", level: "basic",
          tldr: "When one table stores several independent facts, adding, changing or deleting one fact damages another.",
          points: [
            "**Update anomaly**: the same fact is copied in many rows; changing it in one row and not the others leaves the data contradicting itself.",
            "**Insert anomaly**: you cannot record one fact without inventing another, e.g. you cannot add a new course until a student enrols.",
            "**Delete anomaly**: removing one fact wipes out another, e.g. the last student drops a course and the course's instructor is forgotten.",
            "Root cause: columns that depend on different keys share one table, so a single row mixes several facts.",
            "Fix: **decompose** the table so each fact is stored once, linked by keys. That is what normalization does."
          ],
          code: {
            title: "A flat table shows all three anomalies",
            src: `CREATE TABLE enrollment_flat (
  student_id INTEGER, student_name TEXT,
  course_id  TEXT,    course_title TEXT, instructor TEXT,
  PRIMARY KEY (student_id, course_id)
);
INSERT INTO enrollment_flat VALUES
  (1, 'Asha', 'DB101',  'Databases', 'Dr. Rao'),
  (2, 'Ravi', 'DB101',  'Databases', 'Dr. Rao'),
  (3, 'Mei',  'NET201', 'Networks',  'Dr. Kim');

-- Update anomaly: change the instructor in only one row
UPDATE enrollment_flat SET instructor = 'Dr. Iyer'
WHERE course_id = 'DB101' AND student_id = 1;
SELECT DISTINCT course_id, instructor FROM enrollment_flat
WHERE course_id = 'DB101' ORDER BY instructor;

-- Delete anomaly: the only Networks student leaves
DELETE FROM enrollment_flat WHERE student_id = 3;
SELECT count(*) AS networks_rows FROM enrollment_flat WHERE course_id = 'NET201';
-- Insert anomaly: a new course with no students needs a fake student_id`,
            out: `course_id  instructor
---------  ----------
DB101      Dr. Iyer  
DB101      Dr. Rao   
networks_rows
-------------
0`
          },
          tips: [
            "Interviewers love asking for one example of each anomaly. Use the student/course/instructor table; it covers all three.",
            "Anomalies are about **correctness**, while the extra storage is a minor side effect."
          ],
          qa: [
            ["What are insert, update and delete anomalies?", "They are problems caused by storing several facts in one table. **Update anomaly**: a course title stored in 100 rows must be changed in all 100, or the data disagrees. **Insert anomaly**: I can't add a course until some student enrols. **Delete anomaly**: deleting the last student of a course also deletes everything we knew about the course."],
            ["How does normalization remove anomalies?", "It **decomposes** the table so each fact lives in exactly one place, keyed by what it depends on: students in `student`, courses in `course`, and enrollments in a junction table. Now a course title is one row, a course can exist with no students, and deleting an enrollment never removes the course."]
          ]
        },
        {
          id: "normal-forms", t: "1NF, 2NF, 3NF with a worked example", level: "mid",
          tldr: "1NF: atomic values. 2NF: no partial dependencies. 3NF: no transitive dependencies. In short, every non-key column depends on the key, the whole key, and nothing but the key.",
          points: [
            "**1NF**: every column holds one atomic value of one type, there are no repeating groups (`phone1, phone2, phone3`) and the table has a key.",
            "**2NF**: 1NF + no non-prime column depends on **part** of a composite key. A table with a single-column key in 1NF is automatically in 2NF.",
            "**3NF**: 2NF + no non-prime column depends on another non-prime column (no **transitive** dependency). Formally: for every X → A, X is a super key or A is prime.",
            "Worked example: `order_line(order_id, product_id, qty, product_name, order_date, customer_id, customer_city)` with key `(order_id, product_id)`.",
            "2NF fix: `product_name` depends only on `product_id`, and `order_date, customer_id` only on `order_id`, so move them into `product` and `orders`.",
            "3NF fix: `customer_city` depends on `customer_id`, not on the order, so move it into `customer`.",
            "Each decomposition must be **lossless**: joining the pieces gives back exactly the original rows. It is lossless when the shared columns are a key of at least one piece."
          ],
          table: {
            title: "Normal forms at a glance",
            head: ["Form", "Rule", "Violation example", "Fix"],
            rows: [
              ["1NF", "Atomic values, no repeating groups", "`tags = 'sql,db'`, `phone1, phone2`", "Child table, one value per row"],
              ["2NF", "No partial dependency on a composite key", "`(order_id, product_id) → product_name` via `product_id` only", "Move to `product`"],
              ["3NF", "No transitive dependency", "`order_id → customer_id → customer_city`", "Move to `customer`"],
              ["BCNF", "Every determinant is a super key", "`instructor → course` where instructor is not a key", "Split on the bad FD"]
            ]
          },
          code: {
            title: "Normalized to 3NF, lossless join rebuilds the original",
            src: `CREATE TABLE customer (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
CREATE TABLE product  (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE orders (
  id INTEGER PRIMARY KEY, order_date TEXT,
  customer_id INTEGER REFERENCES customer(id)
);
CREATE TABLE order_line (
  order_id   INTEGER REFERENCES orders(id),
  product_id INTEGER REFERENCES product(id),
  qty        INTEGER NOT NULL,
  PRIMARY KEY (order_id, product_id)
);
INSERT INTO customer VALUES (1, 'Asha', 'Pune'), (2, 'Ravi', 'Delhi');
INSERT INTO product  VALUES (7, 'Keyboard'), (8, 'Mouse');
INSERT INTO orders   VALUES (100, '2026-01-05', 1), (101, '2026-01-06', 2);
INSERT INTO order_line VALUES (100, 7, 1), (100, 8, 2), (101, 8, 1);

UPDATE customer SET city = 'Mumbai' WHERE id = 1;   -- one row, no anomaly

SELECT ol.order_id, p.name AS product, ol.qty, o.order_date, c.city
FROM order_line ol
JOIN orders   o ON o.id = ol.order_id
JOIN product  p ON p.id = ol.product_id
JOIN customer c ON c.id = o.customer_id
ORDER BY ol.order_id, p.name;`,
            out: `order_id  product   qty  order_date  city  
--------  --------  ---  ----------  ------
100       Keyboard  1    2026-01-05  Mumbai
100       Mouse     2    2026-01-05  Mumbai
101       Mouse     1    2026-01-06  Delhi`
          },
          tips: [
            "Remember the oath: “the key (1NF), the whole key (2NF), and nothing but the key (3NF), so help me Codd”.",
            "JSON or array columns do not automatically break 1NF in practice, but if you filter, join or constrain on the inner values, use a child table.",
            "3NF is the usual target for OLTP. Going further is rarely needed and going less is a deliberate choice."
          ],
          qa: [
            ["Explain 1NF, 2NF and 3NF with an example.", "**1NF**: each cell holds a single value and there are no repeating column groups, so a list of phones becomes a child table. **2NF**: in an `order_line(order_id, product_id, …)` table, `product_name` depends only on `product_id`, which is part of the key, so it moves to `product`. **3NF**: `customer_city` depends on `customer_id`, a non-key column, so it moves to `customer`.\nAfter that, every non-key column depends on the key, the whole key, and nothing but the key."],
            ["If a table has a single-column primary key, can it violate 2NF?", "No. A **partial dependency** needs a composite key to have a “part”. A 1NF table whose candidate keys are all single columns is automatically in 2NF. It can still violate 3NF through transitive dependencies."],
            ["What is a lossless decomposition, and why does it matter?", "A decomposition is **lossless** if joining the pieces gives back exactly the original rows, no more and no fewer. For two pieces it holds when their common columns form a key of at least one piece. A lossy split creates spurious rows on join, which is worse than the redundancy you removed."],
            ["Does normalization always make queries slower?", "Not usually. Normalized tables are narrower, so more rows fit in cache and writes touch fewer rows. Joins on indexed keys are cheap. It only hurts at scale for specific hot read paths that join many tables or aggregate a lot; those are the cases for targeted **denormalization**."]
          ]
        },
        {
          id: "bcnf-4nf-5nf", t: "BCNF, 4NF & 5NF", level: "adv",
          tldr: "BCNF says every determinant must be a super key; 4NF and 5NF deal with multi-valued and join dependencies.",
          points: [
            "**BCNF** (Boyce–Codd): for every non-trivial FD X → Y, X is a super key. It is stricter than 3NF, which also allows Y to be a prime attribute.",
            "Classic 3NF-but-not-BCNF case: `teaching(student, course, instructor)` with FDs `{student, course} → instructor` and `instructor → course` (each instructor teaches one course). `instructor` is not a super key.",
            "Decomposing into `instructor_course(instructor PK, course)` and `student_instructor(student, instructor)` is lossless, but the FD `{student, course} → instructor` is no longer enforceable by a single key: BCNF can **lose dependency preservation**. 3NF can always keep it.",
            "**4NF**: BCNF + no non-trivial **multi-valued dependency** (X →→ Y). Example: `employee_skill_language(emp, skill, language)` where skills and languages are independent, so every skill is paired with every language. Split into `emp_skill` and `emp_language`.",
            "**5NF** (project-join NF): no non-trivial **join dependency** except those implied by keys. The table cannot be split into three or more pieces that rejoin losslessly. The textbook case is agent–company–product with a cyclic business rule.",
            "Higher forms exist (DKNF, 6NF). 6NF shows up in temporal and some data-warehouse designs. In interviews, define them and move on."
          ],
          code: {
            title: "3NF but not BCNF → split on instructor → course",
            src: `CREATE TABLE teaching (student TEXT, course TEXT, instructor TEXT,
                       PRIMARY KEY (student, course));
INSERT INTO teaching VALUES
  ('Asha', 'DB',  'Rao'), ('Ravi', 'DB', 'Rao'), ('Mei', 'DB', 'Iyer'),
  ('Asha', 'NET', 'Kim');
-- instructor -> course, but instructor is not a key: course repeats per student

CREATE TABLE instructor_course (instructor TEXT PRIMARY KEY, course TEXT NOT NULL);
CREATE TABLE student_instructor (student TEXT, instructor TEXT
                                 REFERENCES instructor_course(instructor),
                                 PRIMARY KEY (student, instructor));
INSERT INTO instructor_course  SELECT DISTINCT instructor, course FROM teaching;
INSERT INTO student_instructor SELECT student, instructor FROM teaching;

SELECT count(*) AS rejoined_rows,
       (SELECT count(*) FROM teaching) AS original_rows
FROM student_instructor si JOIN instructor_course ic USING (instructor);`,
            out: `rejoined_rows  original_rows
-------------  -------------
4              4`
          },
          tips: [
            "After the BCNF split, nothing stops Asha from taking two DB instructors. You need a trigger or app check, which is the dependency-preservation cost.",
            "If asked “3NF or BCNF?”, say: aim for BCNF, but accept 3NF when BCNF would drop an important dependency."
          ],
          qa: [
            ["What is the difference between 3NF and BCNF?", "Both forbid non-key columns depending on non-keys. **3NF** allows an FD X → A when A is a **prime attribute** (part of some candidate key), even if X is not a super key. **BCNF** removes that exception: every determinant must be a super key. So BCNF is stricter; it differs only when a table has overlapping composite candidate keys."],
            ["Give an example of a table in 3NF but not in BCNF.", "`teaching(student, course, instructor)` where each instructor teaches exactly one course. Keys are `{student, course}` and `{student, instructor}`. The FD `instructor → course` has a non-super-key on the left, but `course` is prime, so it is 3NF and not BCNF. Split into `instructor_course` and `student_instructor`."],
            ["Can every relation be decomposed into BCNF while preserving dependencies?", "No. **BCNF** decomposition is always possible losslessly, but not always **dependency-preserving**; the teaching example loses `{student, course} → instructor`. **3NF** synthesis always gives a lossless and dependency-preserving result, which is why 3NF is the practical default."],
            ["What does 4NF fix?", "**Multi-valued dependencies**: two independent lists about the same key stored in one table, like an employee's skills and languages. Every combination must be stored, so adding one language means adding a row per skill. 4NF splits them into two tables keyed by employee."]
          ]
        },
        {
          id: "denormalization", t: "Denormalization: when and how", level: "mid",
          tldr: "Copy or precompute data on purpose to speed up a proven hot read path, and own the job of keeping it consistent.",
          points: [
            "**Denormalization** = deliberately storing redundant or derived data: counters (`comment_count`), copied columns (`author_name` on a post), precomputed aggregates, or a wide read table.",
            "Do it **after** measuring: a frequent query that joins many tables or aggregates millions of rows, and indexes or caching are not enough.",
            "Keep copies in sync with **triggers**, application code in the same transaction, **materialized views** (refreshed), or async events (CDC/outbox) if eventual consistency is fine.",
            "Not all copies are denormalization: an **order line's unit price** is a historical snapshot, not a duplicate. It must not change when the catalog price does.",
            "Costs: more write work, risk of drift, harder migrations. Add a reconciliation job for important counters.",
            "Read-heavy systems (feeds, dashboards, search) and OLAP are where denormalized models are the norm."
          ],
          table: {
            title: "Normalized vs denormalized",
            head: ["", "Normalized", "Denormalized"],
            rows: [
              ["Redundancy", "Each fact stored once", "Facts copied or precomputed"],
              ["Writes", "Simple, one place", "More work, must update copies"],
              ["Reads", "More joins", "Fewer joins, faster hot paths"],
              ["Consistency", "Guaranteed by design", "Your job (triggers, jobs, events)"],
              ["Best for", "OLTP, source of truth", "Read models, reporting, OLAP"]
            ]
          },
          code: {
            title: "A trigger-maintained counter",
            src: `CREATE TABLE post (id INTEGER PRIMARY KEY, title TEXT,
                   comment_count INTEGER NOT NULL DEFAULT 0);   -- denormalized
CREATE TABLE comment (id INTEGER PRIMARY KEY,
                      post_id INTEGER NOT NULL REFERENCES post(id), body TEXT);
CREATE TRIGGER comment_added AFTER INSERT ON comment BEGIN
  UPDATE post SET comment_count = comment_count + 1 WHERE id = NEW.post_id;
END;
CREATE TRIGGER comment_removed AFTER DELETE ON comment BEGIN
  UPDATE post SET comment_count = comment_count - 1 WHERE id = OLD.post_id;
END;
INSERT INTO post (id, title) VALUES (1, 'Normal forms'), (2, 'Indexes');
INSERT INTO comment (post_id, body) VALUES (1, 'Nice'), (1, 'Thanks'), (2, 'Hmm');
DELETE FROM comment WHERE body = 'Hmm';
SELECT p.id, p.comment_count,
       (SELECT count(*) FROM comment c WHERE c.post_id = p.id) AS real_count
FROM post p;`,
            out: `id  comment_count  real_count
--  -------------  ----------
1   2              2         
2   0              0`
          },
          tips: [
            "A hot counter row becomes a lock hot spot under heavy writes. Shard the counter or aggregate asynchronously.",
            "Say “normalize until it hurts, denormalize until it works”, then back it with a measured reason."
          ],
          qa: [
            ["When would you denormalize a schema?", "When a **measured** hot read path is too slow even with good indexes, for example a feed that would join posts, users and like counts on every request. I would store a `like_count` on the post or a copied author name, and keep them in sync with a trigger, same-transaction write or async event. I would not do it up front."],
            ["Is storing the price on an order line denormalization?", "No. It is a **snapshot** of a different fact: the price at the time of purchase. The product's current price and the price the customer paid are different facts, so both belong in the model. Recomputing totals from today's catalog would be a bug."],
            ["How do you keep denormalized data consistent?", "Options, from strongest to weakest: update the copy in the **same transaction** (app code or trigger), use a **materialized view** refreshed on a schedule, or publish change events (outbox or CDC) and update read models asynchronously. For counters I also add a periodic reconciliation job that recounts from the source."]
          ]
        }
      ]
    },
    {
      g: "Practical schema decisions",
      items: [
        {
          id: "data-types", t: "Choosing data types", level: "basic",
          tldr: "Use the narrowest type that fits the meaning: exact decimals or integer cents for money, timestamptz for instants, real types instead of strings.",
          points: [
            "**Money**: `NUMERIC(12,2)` / `DECIMAL`, or integer minor units (cents) plus a currency column. Never `FLOAT`/`DOUBLE`, which are binary approximations.",
            "**Time**: store instants as `timestamptz` (PostgreSQL) in UTC; use `date` for calendar dates (birthdays); keep the user's time zone name separately if you need local times.",
            "**IDs**: `BIGINT` identity rather than `INT` for busy tables (INT tops out near 2.1 billion), or `UUID` (16 bytes), not UUID stored as a 36-char string.",
            "**Strings**: in PostgreSQL `text` and `varchar(n)` perform the same; use a `CHECK` or `varchar(n)` when a real limit exists. MySQL `utf8mb4` is needed for full Unicode (emoji).",
            "**Enums**: a lookup table (flexible, can hold labels) or a `CHECK (status IN (...))`. Native ENUM types are fast but harder to change.",
            "**Booleans** as `boolean`, **JSON** as `jsonb` for flexible attributes, but keep anything you filter, join or constrain in real columns.",
            "SQLite uses dynamic typing with **type affinity**; `STRICT` tables (3.37+) make it reject wrong types."
          ],
          table: {
            title: "Common choices",
            head: ["Data", "Good choice", "Avoid"],
            rows: [
              ["Money", "`NUMERIC(12,2)` or `BIGINT` cents + currency", "`FLOAT`, `REAL`, `money` type"],
              ["Instant in time", "`timestamptz` (UTC)", "Local time strings, epoch in `INT` (2038)"],
              ["Birthday", "`date`", "`timestamp` with a fake midnight"],
              ["Primary key", "`BIGINT` identity or `UUID` (v7)", "`INT` on huge tables, UUID as `varchar(36)`"],
              ["Status", "Lookup table or `CHECK IN (...)`", "Free text"],
              ["IP address", "`inet` (PostgreSQL)", "`varchar` without validation"],
              ["Flexible attributes", "`jsonb` + GIN index", "EAV tables everywhere"]
            ]
          },
          code: {
            title: "Floats vs integer cents, and SQLite type affinity",
            src: `SELECT 0.1 + 0.2 = 0.3 AS float_equal, 10 + 20 = 30 AS cents_equal;

CREATE TABLE loose   (qty INTEGER);
CREATE TABLE checked (qty INTEGER CHECK (typeof(qty) = 'integer'));
-- (a STRICT table would also reject 'abc', but with an error)
INSERT INTO loose VALUES ('12'), ('abc');              -- '12' coerced, 'abc' kept!
INSERT OR IGNORE INTO checked VALUES ('12'), ('abc');  -- 'abc' rejected
SELECT 'loose' AS tbl, qty, typeof(qty) AS stored_as FROM loose
UNION ALL
SELECT 'checked', qty, typeof(qty) FROM checked;`,
            out: `float_equal  cents_equal
-----------  -----------
0            1          
tbl      qty  stored_as
-------  ---  ---------
loose    12   integer  
loose    abc  text     
checked  12   integer`
          },
          tips: [
            "Running out of `INT` ids is a real outage pattern. Changing a PK type on a huge table is a painful migration, so start with `BIGINT`.",
            "Store `timestamptz` and convert at the edge. Comparing local timestamps across DST changes gives wrong answers."
          ],
          qa: [
            ["How should you store money in a database?", "Use an exact type: `NUMERIC/DECIMAL` with fixed scale, or an **integer of minor units** (cents) with a currency code column. Floating point cannot represent values like 0.1 exactly, so sums drift. Also store the currency, because amounts in different currencies cannot be added."],
            ["`timestamp` vs `timestamptz` in PostgreSQL?", "`timestamp` (without time zone) stores a wall-clock value with no zone, so its meaning depends on who reads it. `timestamptz` stores an **absolute instant** (internally UTC) and converts to the session time zone on output. Use `timestamptz` for events like created_at."],
            ["When would you use a JSON column instead of real columns?", "For **sparse, varied or user-defined attributes**, such as product specs that differ per category, or raw payloads you rarely query. Anything you join on, filter often, or need constraints on should be a real column. `jsonb` with a GIN index handles occasional containment queries."]
          ]
        },
        {
          id: "ids", t: "Auto-increment vs UUID vs UUIDv7", level: "mid",
          tldr: "Sequential integers are small and fast; random UUIDs are globally unique but fragment indexes; UUIDv7 gives you both uniqueness and time order.",
          points: [
            "**Auto-increment / identity** (`BIGINT GENERATED ALWAYS AS IDENTITY`): 8 bytes, ordered, great index locality. But ids are guessable, leak volume, and need a central counter, so they are awkward when merging databases or generating ids offline.",
            "**UUIDv4**: 122 random bits, 16 bytes, generate anywhere without coordination. Random values land on random B-tree pages → **page splits, cache misses, bloated indexes, more WAL**.",
            "**UUIDv7** (RFC 9562, 2024): 48-bit Unix millisecond timestamp + version + random bits. Roughly sorted by creation time, so inserts go to the right edge like a sequence.",
            "PostgreSQL 18 ships a built-in `uuidv7()` function; older versions use an extension or generate ids in the app. Store as the native `uuid` type, never as text.",
            "UUIDv7 leaks the creation time. If that matters, keep an internal key and expose a random public id or an opaque slug.",
            "Other options: Snowflake-style 64-bit ids (timestamp + machine + sequence), ULID (a 128-bit time-ordered id with a Crockford base32 text form)."
          ],
          table: {
            title: "Id strategies",
            head: ["", "BIGINT identity", "UUIDv4", "UUIDv7"],
            rows: [
              ["Size", "8 bytes", "16 bytes", "16 bytes"],
              ["Generated", "By the DB (central)", "Anywhere", "Anywhere"],
              ["Index locality", "Excellent (append)", "Poor (random)", "Good (time-ordered)"],
              ["Guessable / leaks", "Yes, count and order", "No", "Creation time only"],
              ["Merging shards/systems", "Collisions", "Safe", "Safe"],
              ["Sort by id ≈ by time", "Yes", "No", "Yes (ms precision)"]
            ]
          },
          code: {
            title: "Building a UUIDv7 by hand to see its layout (Python 3.9)",
            lang: "py",
            src: `import uuid

def uuid7(unix_ms, rand10):
    b = bytearray(unix_ms.to_bytes(6, "big") + rand10)  # 48-bit timestamp first
    b[6] = 0x70 | (b[6] & 0x0F)    # version 7 in the high nibble
    b[8] = 0x80 | (b[8] & 0x3F)    # RFC variant bits 10
    return uuid.UUID(bytes=bytes(b))

t0 = 1_764_684_000_000            # a fixed millisecond timestamp
ids = [uuid7(t0 + i, bytes([0xAB - i] * 10)) for i in range(3)]
for u in ids:
    print(u, "version", u.version)
print("sorted by value == created order:", sorted(ids) == ids)
print("timestamp back:", int(ids[0].hex[:12], 16) == t0)`,
            out: `019adf5c-eb00-7bab-abab-abababababab version 7
019adf5c-eb01-7aaa-aaaa-aaaaaaaaaaaa version 7
019adf5c-eb02-79a9-a9a9-a9a9a9a9a9a9 version 7
sorted by value == created order: True
timestamp back: True`
          },
          tips: [
            "Do not expose sequential ids in public URLs if enumeration is a risk (`/invoice/1001`, `/invoice/1002`).",
            "In MySQL InnoDB the table is clustered by PK, so random UUID PKs hurt even more. Use ordered ids there."
          ],
          qa: [
            ["UUID or auto-increment primary key?", "**Auto-increment BIGINT** is smallest and fastest for a single database, but it is guessable and needs a central generator. **UUIDs** can be generated anywhere and are safe to merge across systems. Random **UUIDv4** fragments B-tree indexes, so today I prefer **UUIDv7**, which is time-ordered and indexes almost like a sequence. If the id is public and creation time is sensitive, I expose a separate random id."],
            ["Why do random UUIDs hurt insert performance?", "A B-tree keeps keys sorted. Random keys land on **random leaf pages**, so the working set is the whole index instead of the last page. That causes more cache misses, more page splits, half-empty pages and more write-ahead log. Time-ordered keys always append near the right-most page, which stays in memory."],
            ["What is inside a UUIDv7?", "A **48-bit Unix timestamp in milliseconds** in the most significant bits, then the 4-bit version (7), then random bits (with optional sub-millisecond counter for monotonicity), and the 2-bit variant. Because the timestamp comes first, sorting the bytes sorts by creation time."]
          ],
          hood: {
            impl: "Index locality decides insert cost: ordered keys touch one hot leaf page; random keys touch pages all over the B-tree.",
            diagram: `Sequential / UUIDv7 inserts           Random UUIDv4 inserts
          ┌──────┐                            ┌──────┐
          │ root │                            │ root │
          └──┬───┘                            └──┬───┘
   ┌─────┬───┴─┬─────┐               ┌─────┬───┴─┬─────┐
   ▼     ▼     ▼     ▼               ▼     ▼     ▼     ▼
 [full][full][full][hot]←new       [½] ←  [½] ←  [½] ←  [½] ←
                                    new    new    new    new
 one leaf in cache, pages 100%      every leaf must be in cache,
 full, few splits                   frequent splits, ~70% full pages`,
            points: [
              "When a full leaf receives a key in the middle it splits into two half-full pages; random inserts do this everywhere.",
              "PostgreSQL also writes a full-page image to WAL on the first change after a checkpoint, so touching many pages multiplies WAL volume.",
              "UUIDv7 ids created in the same millisecond on different nodes still interleave, but only within a tiny right-hand region of the index."
            ]
          }
        },
        {
          id: "soft-deletes-audit", t: "Soft deletes & audit columns", level: "mid",
          tldr: "Soft delete marks a row as deleted instead of removing it; audit columns and history tables record who changed what and when.",
          points: [
            "**Soft delete**: `deleted_at timestamptz NULL` (better than a boolean, since it records when). Queries must filter `WHERE deleted_at IS NULL`, ideally through a view or ORM default scope.",
            "Unique constraints break with soft deletes (a deleted user still holds the email). Fix with a **partial unique index** `WHERE deleted_at IS NULL`.",
            "FKs still point at soft-deleted parents, and `ON DELETE CASCADE` never fires. Decide how children behave.",
            "Alternatives: move deleted rows to an **archive table**, or rely on a history/audit table and hard delete. GDPR erasure may legally require a real delete or anonymization.",
            "**Audit columns**: `created_at`, `updated_at`, `created_by`, `updated_by`, maybe `version` for optimistic locking. Set them with defaults and triggers so no code path forgets.",
            "For a full trail use an **audit/history table** (old and new values, actor, time) written by triggers or CDC, or system-versioned temporal tables where supported (SQL Server, MariaDB)."
          ],
          code: {
            title: "Soft delete with a partial unique index and an updated_at trigger",
            src: `CREATE TABLE app_user (
  id         INTEGER PRIMARY KEY,
  email      TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT '2026-01-01',
  updated_at TEXT NOT NULL DEFAULT '2026-01-01',
  deleted_at TEXT                                  -- NULL = active
);
CREATE UNIQUE INDEX one_active_email ON app_user(email) WHERE deleted_at IS NULL;
CREATE VIEW active_user AS SELECT * FROM app_user WHERE deleted_at IS NULL;
CREATE TRIGGER touch AFTER UPDATE OF email, deleted_at ON app_user BEGIN
  UPDATE app_user SET updated_at = '2026-03-15' WHERE id = NEW.id;
END;

INSERT INTO app_user (id, email) VALUES (1, 'asha@x.io');
UPDATE app_user SET deleted_at = '2026-03-15' WHERE id = 1;   -- soft delete
INSERT INTO app_user (id, email) VALUES (2, 'asha@x.io');      -- email reusable
INSERT OR IGNORE INTO app_user (id, email) VALUES (3, 'asha@x.io'); -- blocked
SELECT id, email, updated_at, deleted_at FROM app_user;
SELECT count(*) AS active FROM active_user;`,
            out: `id  email      updated_at  deleted_at
--  ---------  ----------  ----------
1   asha@x.io  2026-03-15  2026-03-15
2   asha@x.io  2026-01-01            
active
------
1`
          },
          tips: [
            "Forgetting the `deleted_at IS NULL` filter in one report is the most common soft-delete bug. Views or row-level security help.",
            "Soft-deleted rows still bloat tables and indexes. Use partial indexes on active rows and purge old rows on a schedule."
          ],
          qa: [
            ["What are the pros and cons of soft deletes?", "**Pros**: easy undo, keeps history and references intact, helps audits. **Cons**: every query must filter deleted rows, unique constraints need partial indexes, FKs and cascades no longer clean up, tables grow, and privacy laws may require a real delete. I use it where undo or history matters and pair it with a purge job."],
            ["How do you keep an email unique among active users when using soft deletes?", "Create a **partial unique index**: `CREATE UNIQUE INDEX ... ON users(email) WHERE deleted_at IS NULL`. Deleted rows are outside the index, so the email can be reused, but two active users cannot share it. In MySQL, which lacks partial indexes, a common trick is a generated column that is NULL for deleted rows."],
            ["How would you audit all changes to a table?", "For simple needs, **audit columns** (`created_at/by`, `updated_at/by`). For a full trail, a **history table** filled by row-level triggers with old values, new values, actor and timestamp, or CDC from the write-ahead log into an audit store. The actor is passed in via a session variable such as PostgreSQL `SET LOCAL app.user_id`."]
          ]
        },
        {
          id: "polymorphic", t: "Polymorphic associations", level: "adv",
          tldr: "One table pointing at “one of several parent tables” loses foreign keys; use exclusive arcs, a shared supertype, or separate tables instead.",
          points: [
            "The Rails-style pattern: `comment(commentable_type TEXT, commentable_id INT)` can point at a post or a photo. Easy in an ORM, but **no FK is possible**, so orphans and typos slip in.",
            "**Exclusive arc**: one nullable FK per parent (`post_id`, `photo_id`) plus `CHECK` that exactly one is set. Real FKs, simple joins; good for a few parent types.",
            "**Shared supertype**: a `commentable(id)` table; `post.id` and `photo.id` are FKs to it; comments reference `commentable`. Real FKs and any number of types, at the cost of one more table.",
            "**Separate tables**: `post_comment`, `photo_comment`. Simplest integrity, but duplicated structure and harder “all comments” queries.",
            "Related inheritance mappings: **single table** (one table + type column, many NULLs), **class table** (base + child tables with shared PK), **concrete table** (one full table per subtype)."
          ],
          table: {
            title: "Options for “comments on posts or photos”",
            head: ["Approach", "Real FKs?", "Adding a new parent type", "Querying"],
            rows: [
              ["type + id columns", "No", "No schema change", "Conditional joins per type"],
              ["Exclusive arc", "Yes", "New column + CHECK change", "LEFT JOIN each parent"],
              ["Shared supertype table", "Yes", "Parent row also in supertype", "One join to supertype"],
              ["Table per parent", "Yes", "New table", "UNION ALL across tables"]
            ]
          },
          code: {
            title: "Type/id loses integrity; exclusive arc keeps it",
            src: `PRAGMA foreign_keys = ON;
CREATE TABLE post  (id INTEGER PRIMARY KEY, title TEXT);
CREATE TABLE photo (id INTEGER PRIMARY KEY, url TEXT);
INSERT INTO post VALUES (1, 'Hello');
INSERT INTO photo VALUES (1, 'cat.png');

-- Polymorphic: nothing stops a dangling reference
CREATE TABLE comment_poly (id INTEGER PRIMARY KEY, target_type TEXT, target_id INTEGER);
INSERT INTO comment_poly VALUES (1, 'post', 1), (2, 'photo', 99), (3, 'Pots', 1);

-- Exclusive arc: real FKs + exactly one parent
CREATE TABLE comment_arc (
  id INTEGER PRIMARY KEY,
  post_id  INTEGER REFERENCES post(id),
  photo_id INTEGER REFERENCES photo(id),
  CHECK ((post_id IS NOT NULL) + (photo_id IS NOT NULL) = 1)
);
INSERT INTO comment_arc VALUES (1, 1, NULL), (2, NULL, 1);
INSERT OR IGNORE INTO comment_arc VALUES (3, 1, 1);     -- both set: rejected
SELECT count(*) AS orphan_poly_rows FROM comment_poly c
WHERE NOT EXISTS (SELECT 1 FROM post  WHERE c.target_type = 'post'  AND id = c.target_id)
  AND NOT EXISTS (SELECT 1 FROM photo WHERE c.target_type = 'photo' AND id = c.target_id);
SELECT id, coalesce('post:' || post_id, 'photo:' || photo_id) AS target FROM comment_arc;`,
            out: `orphan_poly_rows
----------------
2               
id  target 
--  -------
1   post:1 
2   photo:1`
          },
          tips: [
            "If an interviewer proposes `commentable_type/commentable_id`, mention the lost FK and offer an exclusive arc or supertype.",
            "The `CHECK` trick `(a IS NOT NULL) + (b IS NOT NULL) = 1` relies on booleans being 0/1, which works in SQLite and MySQL; in PostgreSQL use `num_nonnulls(a, b) = 1`."
          ],
          qa: [
            ["What is a polymorphic association and what is wrong with it?", "A **polymorphic association** stores a type name and an id so one row can point at different parent tables, like `commentable_type = 'Post', commentable_id = 7`. The database cannot declare a foreign key on that, so it cannot stop dangling ids, misspelled types or deletes that leave orphans. All integrity moves into app code."],
            ["How would you let comments attach to posts, photos and videos with real foreign keys?", "Either an **exclusive arc**: a nullable FK column per parent type plus a `CHECK` that exactly one is non-null. Or a **shared supertype**: a `commentable` table whose id is the PK of each post, photo and video, and comments reference `commentable`. The arc is simpler for a few types; the supertype scales to many."],
            ["Single-table vs class-table inheritance?", "**Single table**: all subtypes in one table with a `type` column; fast, no joins, but many nullable columns and weak constraints. **Class table**: a base table with common columns and one table per subtype sharing the PK; clean constraints, but reads need a join. Pick single table for small, similar subtypes and class table when subtypes differ a lot."]
          ]
        },
        {
          id: "multi-tenancy", t: "Multi-tenancy schema patterns", level: "adv",
          tldr: "Tenants can share tables (tenant_id column), get their own schema, or get their own database; isolation goes up as density goes down.",
          points: [
            "**Shared schema** (pool): every table has `tenant_id`; one set of tables for all. Cheapest and easy to migrate, but one missing filter leaks data and noisy neighbours share resources.",
            "**Schema per tenant** (PostgreSQL schemas / MySQL databases): same tables duplicated per tenant. Better isolation and per-tenant restore, but migrations run N times and catalogs grow.",
            "**Database per tenant** (silo): strongest isolation, per-tenant tuning, encryption keys and region. Highest cost and operational effort. Often used only for large/enterprise tenants.",
            "In a shared schema, lead composite keys and indexes with `tenant_id` (`PRIMARY KEY (tenant_id, id)`, `INDEX (tenant_id, created_at)`), and include it in FKs so a row can only reference rows of the same tenant.",
            "Enforce isolation in the database, not just in code: PostgreSQL **row-level security** policies on `tenant_id = current_setting('app.tenant_id')`.",
            "Scale out by sharding on `tenant_id` (e.g. Citus distributes tables by a tenant column). Hybrid models move big tenants to their own DB."
          ],
          table: {
            title: "Tenancy models",
            head: ["", "Shared tables", "Schema per tenant", "DB per tenant"],
            rows: [
              ["Isolation", "Logical (tenant_id, RLS)", "Namespace", "Physical"],
              ["Cost per tenant", "Lowest", "Medium", "Highest"],
              ["Migrations", "Once", "Once per schema", "Once per database"],
              ["Tenant count it suits", "Thousands to millions", "Hundreds to low thousands", "Tens to hundreds"],
              ["Per-tenant backup/restore", "Hard", "Easier", "Easy"],
              ["Noisy neighbour risk", "High", "Medium", "Low"]
            ]
          },
          code: {
            title: "Shared schema with row-level security (PostgreSQL)",
            lang: "sql",
            src: `CREATE TABLE invoice (
  tenant_id  uuid   NOT NULL REFERENCES tenant(id),
  id         bigint GENERATED ALWAYS AS IDENTITY,
  customer_id bigint NOT NULL,
  total      numeric(12,2) NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, customer_id) REFERENCES customer(tenant_id, id)
);
ALTER TABLE invoice ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON invoice
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);

-- per request, inside a transaction:
BEGIN;
SET LOCAL app.tenant_id = '6f1c...';      -- set from the authenticated user
SELECT * FROM invoice;                    -- only this tenant's rows
COMMIT;`
          },
          tips: [
            "RLS does not apply to the table owner or superusers by default; run the app as a separate role, or use `FORCE ROW LEVEL SECURITY`.",
            "Unique constraints usually become per-tenant: `UNIQUE (tenant_id, email)`, not `UNIQUE (email)`."
          ],
          qa: [
            ["How would you design a multi-tenant SaaS database?", "Default to a **shared schema with `tenant_id`** on every tenant-owned table, composite keys and indexes that start with `tenant_id`, composite FKs so cross-tenant references are impossible, and **row-level security** as a safety net. Large or regulated tenants can be moved to a dedicated database later, and the whole thing can be sharded by tenant."],
            ["What are the trade-offs of schema-per-tenant?", "It gives better isolation and easy per-tenant backup and deletion, but every **migration runs once per schema**, the system catalog grows with thousands of schemas, and connection pooling is harder because the search path differs. It fits hundreds of mid-sized tenants, not millions of small ones."],
            ["How do you prevent one tenant from seeing another's data?", "Layers: the app scopes every query by `tenant_id` from the authenticated context; the DB enforces **RLS** policies using a session variable; composite FKs include `tenant_id`; and tests check cross-tenant access. Isolated schemas or databases add physical separation where contracts require it."]
          ]
        }
      ]
    },
    {
      g: "Analytics, evolution & choosing a store",
      items: [
        {
          id: "oltp-olap", t: "OLTP vs OLAP, star vs snowflake", level: "mid",
          tldr: "OLTP systems run many small normalized transactions; OLAP systems scan and aggregate history in denormalized star schemas.",
          points: [
            "**OLTP**: orders, payments, logins. Short transactions touching few rows, high concurrency, normalized (3NF), row-oriented storage, indexes on keys.",
            "**OLAP**: reports, dashboards, BI. Few users running large scans and aggregates over history, read-mostly, loaded by ETL/ELT, often **columnar** (BigQuery, Snowflake, Redshift, ClickHouse).",
            "**Star schema**: a central **fact table** (measures such as `amount`, `qty` + FKs) surrounded by denormalized **dimension tables** (date, product, store, customer). One join per dimension.",
            "**Snowflake schema**: dimensions are normalized into sub-dimensions (product → category → department). Less redundancy, more joins.",
            "**Grain** = what one fact row means (“one line item per order”). Decide it first. Dimensions often use **surrogate keys** and **slowly changing dimension** (SCD) handling, e.g. Type 2 adds a new row with valid-from/valid-to.",
            "Fact types: transaction, periodic snapshot, accumulating snapshot. Measures can be additive (amount), semi-additive (balance) or non-additive (ratios)."
          ],
          table: {
            title: "OLTP vs OLAP",
            head: ["", "OLTP", "OLAP"],
            rows: [
              ["Workload", "Many short reads/writes", "Few long analytical queries"],
              ["Data", "Current state", "History, often years"],
              ["Schema", "Normalized (3NF)", "Star / snowflake, denormalized"],
              ["Storage", "Row-oriented", "Column-oriented, compressed"],
              ["Typical query", "Fetch order 42", "Revenue by month and region"],
              ["Examples", "PostgreSQL, MySQL", "Snowflake, BigQuery, Redshift, ClickHouse"]
            ]
          },
          code: {
            title: "A tiny star schema and a typical OLAP query",
            src: `CREATE TABLE dim_date    (date_key INTEGER PRIMARY KEY, month TEXT);
CREATE TABLE dim_product (product_key INTEGER PRIMARY KEY, name TEXT, category TEXT);
CREATE TABLE fact_sales (                           -- grain: one row per line item
  date_key    INTEGER REFERENCES dim_date(date_key),
  product_key INTEGER REFERENCES dim_product(product_key),
  qty INTEGER, amount_cents INTEGER
);
INSERT INTO dim_date VALUES (20260105, '2026-01'), (20260210, '2026-02');
INSERT INTO dim_product VALUES (1, 'Keyboard', 'Peripherals'),
                               (2, 'Mouse', 'Peripherals'), (3, 'Laptop', 'Computers');
INSERT INTO fact_sales VALUES (20260105, 1, 2, 5000), (20260105, 3, 1, 90000),
                              (20260210, 2, 5, 7500), (20260210, 1, 1, 2500);
SELECT d.month, p.category, sum(f.qty) AS units, sum(f.amount_cents) / 100 AS revenue
FROM fact_sales f
JOIN dim_date d    USING (date_key)
JOIN dim_product p USING (product_key)
GROUP BY d.month, p.category
ORDER BY d.month, revenue DESC;`,
            out: `month    category     units  revenue
-------  -----------  -----  -------
2026-01  Computers    1      900    
2026-01  Peripherals  2      50     
2026-02  Peripherals  6      100`
          },
          tips: [
            "Do not run heavy reports on the primary OLTP database. Use a replica, or better, ship data to a warehouse.",
            "Star is the default in Kimball-style warehouses; snowflake only when dimensions are huge or shared sub-dimensions matter."
          ],
          qa: [
            ["What is the difference between OLTP and OLAP?", "**OLTP** handles day-to-day transactions: many concurrent, short reads and writes on current data, with a normalized schema and row storage. **OLAP** handles analysis: fewer, heavy queries scanning and aggregating historical data, using star schemas and columnar storage. They are usually separate systems connected by ETL or CDC."],
            ["Star schema vs snowflake schema?", "Both have a central fact table. In a **star**, each dimension is one denormalized table, so queries need one join per dimension and are easy for BI tools. In a **snowflake**, dimensions are normalized into several tables (product → category → department), saving space and keeping hierarchies consistent but needing more joins. Star is the usual default."],
            ["What is a slowly changing dimension?", "A dimension attribute that changes over time, like a customer's city. **Type 1** overwrites the value (no history). **Type 2** inserts a new dimension row with a new surrogate key and validity dates, so old facts keep pointing at the old version. **Type 3** keeps a “previous value” column."]
          ],
          hood: {
            impl: "Columnar engines store each column separately, so an aggregate reads only the columns it needs and compresses repeated values well.",
            diagram: `Row store (OLTP)                  Column store (OLAP)
┌────┬──────┬─────┬────────┐      date_key │20260105│20260105│20260210│…
│ d1 │ p1   │ 2   │ 5000   │      prod_key │   1    │   3    │   2    │…
├────┼──────┼─────┼────────┤      qty      │   2    │   1    │   5    │…
│ d1 │ p3   │ 1   │ 90000  │      amount   │  5000  │ 90000  │  7500  │…
├────┼──────┼─────┼────────┤
│ d2 │ p2   │ 5   │ 7500   │      SUM(amount) reads 1 column, not 4
└────┴──────┴─────┴────────┘      runs of equal values → RLE/dictionary
fetch one row = 1 page read       compression, vectorized execution`,
            points: [
              "Row stores win when you read or update whole rows by key, which is exactly OLTP.",
              "Column stores win on wide tables where queries touch a few columns of many rows; updating a single row is comparatively expensive.",
              "Many warehouses also prune data by partition or by min/max metadata per block, skipping blocks that cannot match the filter."
            ]
          }
        },
        {
          id: "migrations", t: "Schema migrations & zero-downtime changes", level: "adv",
          tldr: "Version every schema change, keep each step backward compatible, and use expand → migrate → contract so old and new code run side by side.",
          points: [
            "Use a migration tool (Flyway, Liquibase, Alembic, Rails/Django/Prisma migrations): versioned scripts in git, applied in order, recorded in a history table.",
            "During a rolling deploy, **old and new app versions run at the same time**, so every schema state must work with both.",
            "**Expand/contract** (parallel change): 1) **expand**: add the new column/table, nullable or with a default; 2) deploy code that **writes both**; 3) **backfill** in small batches; 4) switch **reads** to the new shape; 5) stop writing the old; 6) **contract**: drop the old column.",
            "Renaming a column directly breaks the running old version; do it as add-new + dual-write + backfill + drop-old.",
            "Lock awareness (PostgreSQL): `CREATE INDEX CONCURRENTLY`; add FKs/CHECKs as `NOT VALID` then `VALIDATE CONSTRAINT`; set a short `lock_timeout` so a blocked `ALTER` does not queue every other query behind it.",
            "Adding a column with a constant default is metadata-only in PostgreSQL 11+ and MySQL 8 (instant ADD COLUMN), but changing a column's type usually rewrites the table.",
            "Make migrations **idempotent where possible**, small, and reversible; never edit a migration that already ran in production."
          ],
          table: {
            title: "Risky change → safe pattern",
            head: ["Change", "Risk", "Safe approach"],
            rows: [
              ["Rename column", "Old code breaks", "Expand/contract: add, dual-write, backfill, switch, drop"],
              ["Add NOT NULL column", "Old code inserts fail", "Add nullable/default → backfill → add constraint"],
              ["Add index", "Table write lock", "`CREATE INDEX CONCURRENTLY` (PostgreSQL)"],
              ["Add FK / CHECK", "Long scan under lock", "`NOT VALID`, then `VALIDATE CONSTRAINT`"],
              ["Change column type", "Full rewrite + lock", "New column, backfill, swap"],
              ["Drop column", "Old code still reads it", "Stop using it in code first, drop in a later release"]
            ]
          },
          code: {
            title: "Renaming users.name → full_name without downtime (PostgreSQL)",
            src: `-- Release 1: EXPAND (old code keeps working)
ALTER TABLE users ADD COLUMN full_name text;           -- nullable, instant

-- Release 2: app writes BOTH name and full_name; backfill in batches
UPDATE users SET full_name = name
WHERE id IN (SELECT id FROM users
             WHERE full_name IS NULL LIMIT 10000);       -- repeat until 0 rows

-- Release 3: app reads full_name; then enforce it safely
ALTER TABLE users ADD CONSTRAINT full_name_nn
  CHECK (full_name IS NOT NULL) NOT VALID;              -- no long lock
ALTER TABLE users VALIDATE CONSTRAINT full_name_nn;    -- scans, allows writes
CREATE INDEX CONCURRENTLY users_full_name_idx ON users (full_name);

-- Release 4: CONTRACT, once no running code touches "name"
ALTER TABLE users DROP COLUMN name;`
          },
          tips: [
            "`CREATE INDEX CONCURRENTLY` cannot run inside a transaction block, and a failed run leaves an INVALID index to drop and retry.",
            "Deploy order matters: schema expand **before** code that needs it; contract **after** all old code is gone.",
            "Large backfills: batch, commit often, throttle, and watch replication lag."
          ],
          qa: [
            ["How do you rename a column with zero downtime?", "Use **expand/contract**. Add the new column, deploy code that writes both columns, backfill old rows in batches, switch reads to the new column, stop writing the old one, and finally drop it in a later release. At every step both the old and new app versions can run, which is what rolling deploys need."],
            ["How do you add a NOT NULL column to a huge table safely?", "Add it **nullable** (or with a constant default, which is a fast metadata change in modern PostgreSQL and MySQL), update the app to write it, backfill in small batches, then add the constraint. In PostgreSQL I add a `CHECK (col IS NOT NULL) NOT VALID` and `VALIDATE` it, which avoids holding a strong lock during the scan."],
            ["Why can a simple `ALTER TABLE` take production down even if it is fast?", "It needs a strong **lock** on the table. If a long query holds a conflicting lock, the `ALTER` waits, and every new query queues **behind the ALTER**. The table looks frozen. Set a short `lock_timeout` and retry, and avoid running DDL while long transactions are open."],
            ["How do you handle migrations in a microservice or CI/CD setup?", "Keep versioned migrations in the service repo, run them automatically in the pipeline before the new code rolls out, make each one backward compatible with the previous app version, and separate destructive steps into a later release. Each service owns its schema, so no other service depends on its tables directly."]
          ],
          hood: {
            impl: "Expand/contract keeps the schema compatible with two adjacent app versions at every moment of a rolling deploy.",
            diagram: `time ───────────────────────────────────────────────────────────►
schema │ name          │ name+full_name                  │ full_name
       ├───────────────┼─────────────────────────────────┼──────────
app v1 │ r/w name      │ r/w name ✓ (ignores new column) │
app v2 │               │ write both, read name           │
app v3 │               │ write both, read full_name      │
app v4 │               │ write full_name only            │ ✓
       │               │◄── backfill in batches ──►      │
       └─ EXPAND ──────┴──── MIGRATE ────────────────────┴─ CONTRACT`,
            points: [
              "At each boundary, the versions that may still be running are compatible with the schema on both sides.",
              "Rollback stays easy until the contract step, because the old column is still being written.",
              "Triggers can do the dual-write inside the database if changing every writer is hard."
            ]
          }
        },
        {
          id: "sql-vs-nosql", t: "SQL vs NoSQL: choosing a store", level: "mid",
          tldr: "Choose relational for relationships, constraints and transactions; choose a NoSQL model when access patterns are simple, known, and need massive scale or a special data shape.",
          points: [
            "**Relational**: fixed schema, joins, constraints, ACID, flexible ad-hoc queries. Scales up easily and out with replicas, partitioning or distributed SQL (CockroachDB, Spanner, Citus).",
            "**Document** (MongoDB, Firestore): JSON-like aggregates read and written as a unit; good when data is naturally nested and schemas vary.",
            "**Key-value** (Redis, DynamoDB): fastest lookups by key; you design tables around **access patterns**, not entities.",
            "**Wide-column** (Cassandra, ScyllaDB, Bigtable): huge write throughput, partition key + clustering key, query-first modelling, tunable consistency.",
            "**Graph** (Neo4j): many-hop relationship queries (friends of friends, fraud rings). **Time-series** and **search** engines are other specialised stores.",
            "NoSQL modelling is usually **denormalized and query-driven**: you duplicate data so each query hits one partition. Modern Postgres (`jsonb`) and MongoDB (multi-document transactions) blur the lines."
          ],
          table: {
            title: "Picking a data store",
            head: ["Need", "Lean towards", "Why"],
            rows: [
              ["Money, inventory, bookings", "Relational", "ACID transactions and constraints"],
              ["Ad-hoc reporting and joins", "Relational / warehouse", "Flexible SQL over normalized data"],
              ["Nested, varied records (catalog, CMS)", "Document or Postgres `jsonb`", "Aggregate read as a unit"],
              ["Session, cache, rate limits", "Key-value (Redis)", "Sub-ms lookups, TTLs"],
              ["Massive writes, known queries (events, IoT)", "Wide-column / DynamoDB", "Linear horizontal scale"],
              ["Deep relationship traversal", "Graph", "Index-free adjacency, path queries"],
              ["Full-text search, relevance", "Search engine (Elasticsearch/OpenSearch)", "Inverted index, scoring"]
            ]
          },
          tips: [
            "“NoSQL is faster” is not an answer. Name the access pattern, consistency need and scale that drive the choice.",
            "Many systems use both: PostgreSQL as source of truth plus Redis cache plus a search index (**polyglot persistence**)."
          ],
          qa: [
            ["When would you choose NoSQL over SQL?", "When the **access patterns are simple and known** (get by key, list by partition), the data shape is naturally nested or varies a lot, and the scale or write rate needs easy horizontal partitioning. Examples: session store, event or IoT ingestion, product catalog documents. If I need multi-row transactions, joins or ad-hoc queries, I stay relational."],
            ["How does schema design differ in DynamoDB or Cassandra compared with SQL?", "In SQL I model **entities** and normalize, then write any query. In DynamoDB or Cassandra I start from the **queries**: pick partition and sort keys so each query reads one partition, and duplicate data across tables or items (single-table design) to avoid joins, which these stores do not have."],
            ["Can a relational database scale horizontally?", "Yes, with effort. **Read replicas** scale reads; **partitioning** and **sharding** (by tenant or user id) scale writes; distributed SQL systems such as CockroachDB, YugabyteDB, Spanner or Citus shard automatically while keeping SQL and transactions. Cross-shard joins and transactions are the cost."]
          ]
        }
      ]
    },
    {
      g: "Design exercises",
      items: [
        {
          id: "design-ecommerce", t: "Design: e-commerce schema", level: "mid",
          tldr: "Customers, products, orders and order lines with price snapshots, stock checks and a clear order status lifecycle.",
          points: [
            "Core entities: `customer`, `address`, `product` (+ `product_variant` for size/colour SKUs), `category`, `cart`/`cart_item`, `orders`, `order_item`, `payment`, `shipment`, `inventory`.",
            "`order_item` stores **quantity and unit price at purchase time** (snapshot), plus product id for reference. Order also snapshots shipping address and currency.",
            "Order status as a constrained column (`pending → paid → shipped → delivered / cancelled / refunded`) plus an `order_status_history` table for audit.",
            "Stock: decrement inside the order transaction with a guard (`UPDATE ... SET stock = stock - :q WHERE id = :id AND stock >= :q`), or reserve stock with an expiring reservation row.",
            "Categories are a tree (`parent_id`) or M:N (`product_category`) if a product sits in several. Reviews: `review(product_id, customer_id, rating CHECK 1–5, UNIQUE(product_id, customer_id))`.",
            "Payments: separate table, many attempts per order, store the provider's id and an **idempotency key** with a `UNIQUE` constraint."
          ],
          code: {
            title: "Core order model with snapshot prices and a safe stock decrement",
            src: `CREATE TABLE product (id INTEGER PRIMARY KEY, sku TEXT UNIQUE NOT NULL,
                      name TEXT NOT NULL, price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
                      stock INTEGER NOT NULL CHECK (stock >= 0));
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL,
                     status TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','paid','shipped','delivered','cancelled')));
CREATE TABLE order_item (
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  line_no  INTEGER,
  product_id INTEGER NOT NULL REFERENCES product(id),
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price_cents INTEGER NOT NULL,                 -- snapshot at purchase
  PRIMARY KEY (order_id, line_no)
);
INSERT INTO product VALUES (1, 'KB-01', 'Keyboard', 2500, 10), (2, 'MS-01', 'Mouse', 900, 1);
INSERT INTO orders (id, customer_id) VALUES (500, 42);
INSERT INTO order_item SELECT 500, 1, id, 2, price_cents FROM product WHERE id = 1;
INSERT INTO order_item SELECT 500, 2, id, 1, price_cents FROM product WHERE id = 2;
UPDATE product SET stock = stock - 2 WHERE id = 1 AND stock >= 2;
UPDATE product SET stock = stock - 1 WHERE id = 2 AND stock >= 1;
UPDATE product SET stock = stock - 1 WHERE id = 2 AND stock >= 1;   -- sold out: 0 rows
SELECT changes() AS rows_updated_last;
UPDATE product SET price_cents = 3000 WHERE id = 1;                  -- later price rise
SELECT o.id, o.status, sum(oi.qty * oi.unit_price_cents) AS total_cents
FROM orders o JOIN order_item oi ON oi.order_id = o.id GROUP BY o.id;
SELECT sku, stock FROM product;`,
            out: `rows_updated_last
-----------------
0                
id   status   total_cents
---  -------  -----------
500  pending  5900       
sku    stock
-----  -----
KB-01  8    
MS-01  0`
          },
          tips: [
            "Never compute an old order's total from the current product price.",
            "Mention **idempotency** for checkout and payment callbacks: a retry must not create a second order or charge."
          ],
          qa: [
            ["Design the schema for an online store.", "Entities: customer, address, product and variants, category, cart, order, order item, payment, shipment and inventory. An order has many items; each item stores product id, **quantity and unit price at purchase time**. Orders snapshot shipping address and currency, and status changes go to a history table. Payments are separate with a unique idempotency key. Categories are a tree or M:N, and I add indexes on `orders(customer_id, created_at)` for order history."],
            ["How do you prevent overselling stock?", "Make the decrement **atomic and conditional**: `UPDATE inventory SET qty = qty - :n WHERE sku = :s AND qty >= :n` and check the affected row count, inside the same transaction that creates the order. A `CHECK (qty >= 0)` is the safety net. For flash sales, use short-lived reservations or a queue in front of the hot row."],
            ["How would you model product variants like size and colour?", "A `product` holds shared data (name, description, brand) and a `product_variant` row per sellable **SKU** holds the price, stock and attribute values. Attributes can be columns if fixed, an `attribute/variant_attribute_value` pair of tables if configurable, or a `jsonb` column if they are mostly displayed, not filtered."]
          ]
        },
        {
          id: "design-shortener-feed", t: "Design: URL shortener & social feed", level: "adv",
          tldr: "A URL shortener is one hot key-value lookup; a social feed is a follow graph plus either fan-out-on-read or fan-out-on-write timelines.",
          points: [
            "**URL shortener**: `short_url(code PK, long_url, owner_id, created_at, expires_at)`. Reads dominate (often 100:1), so it is effectively key → value with a cache in front.",
            "Code generation: **base62 of a sequence id** (short, no collisions, but guessable), **random base62** with a unique constraint and retry, or a hash of the URL (dedup, but collisions to handle). 7 base62 chars give about 3.5 trillion codes.",
            "Store clicks in a separate append-only `click` table or stream, aggregated asynchronously; never `UPDATE short_url SET clicks = clicks + 1` on every hit.",
            "**Social feed**: `user`, `follow(follower_id, followee_id, PRIMARY KEY both)`, `post(id, author_id, created_at, body)`, `like(user_id, post_id, PRIMARY KEY both)`; index `post(author_id, created_at DESC)`.",
            "**Fan-out on read (pull)**: build the feed at read time from followees' recent posts. Simple and cheap writes; slow for users following thousands.",
            "**Fan-out on write (push)**: on each post insert `(follower_id, post_id, created_at)` into each follower's `timeline` table/cache. Fast reads; celebrity posts cause write storms. Real systems use a **hybrid** (push for normal users, pull for celebrities).",
            "Paginate feeds with **keyset/cursor pagination** (`WHERE (created_at, id) < (:ts, :id)`), not `OFFSET`."
          ],
          code: [
            {
              title: "URL shortener: base62 encoding of an id with a recursive CTE",
              src: `CREATE TABLE short_url (id INTEGER PRIMARY KEY, code TEXT UNIQUE,
                        long_url TEXT NOT NULL);
INSERT INTO short_url (id, long_url) VALUES
  (125, 'https://example.com/a'), (3843, 'https://example.com/b'),
  (1000000, 'https://example.com/c');
WITH RECURSIVE b62(id, n, code) AS (
  SELECT id, id, '' FROM short_url
  UNION ALL
  SELECT id, n / 62,
         substr('0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
                n % 62 + 1, 1) || code
  FROM b62 WHERE n > 0
)
UPDATE short_url SET code = (SELECT code FROM b62
                             WHERE b62.id = short_url.id AND n = 0);
SELECT id, code, long_url FROM short_url ORDER BY id;`,
              out: `id       code  long_url             
-------  ----  ---------------------
125      21    https://example.com/a
3843     ZZ    https://example.com/b
1000000  4c92  https://example.com/c`
            },
            {
              title: "Social feed: fan-out on read with keyset pagination",
              src: `CREATE TABLE follow (follower_id INTEGER, followee_id INTEGER,
                     PRIMARY KEY (follower_id, followee_id));
CREATE TABLE post (id INTEGER PRIMARY KEY, author_id INTEGER NOT NULL,
                   created_at TEXT NOT NULL, body TEXT);
CREATE INDEX post_by_author ON post(author_id, created_at DESC);
INSERT INTO follow VALUES (1, 2), (1, 3);          -- user 1 follows 2 and 3
INSERT INTO post VALUES
  (10, 2, '2026-02-01 09:00', 'hello'),   (11, 3, '2026-02-01 10:00', 'coffee'),
  (12, 4, '2026-02-01 11:00', 'not followed'), (13, 2, '2026-02-01 12:00', 'lunch'),
  (14, 3, '2026-02-01 13:00', 'meeting');
-- page 1
SELECT p.id, p.author_id, p.created_at, p.body
FROM post p JOIN follow f ON f.followee_id = p.author_id AND f.follower_id = 1
ORDER BY p.created_at DESC, p.id DESC LIMIT 2;
-- page 2: continue after the last row seen (cursor), no OFFSET
SELECT p.id, p.author_id, p.created_at, p.body
FROM post p JOIN follow f ON f.followee_id = p.author_id AND f.follower_id = 1
WHERE (p.created_at, p.id) < ('2026-02-01 12:00', 13)
ORDER BY p.created_at DESC, p.id DESC LIMIT 2;`,
              out: `id  author_id  created_at        body   
--  ---------  ----------------  -------
14  3          2026-02-01 13:00  meeting
13  2          2026-02-01 12:00  lunch  
id  author_id  created_at        body  
--  ---------  ----------------  ------
11  3          2026-02-01 10:00  coffee
10  2          2026-02-01 09:00  hello`
            }
          ],
          tips: [
            "For the shortener, say the read path out loud: CDN/cache → key lookup → 301 (cacheable) or 302 (if you need every click counted).",
            "For the feed, the key interview point is the **push vs pull trade-off** and the celebrity problem."
          ],
          qa: [
            ["Design the database for a URL shortener.", "One main table `short_url(code PRIMARY KEY, long_url, owner_id, created_at, expires_at)`. Codes come from **base62 of a unique id** (from a sequence or a range allocator per server) or random base62 with a unique constraint and retry. Reads are a single key lookup, so put a cache in front and consider a key-value store at very large scale. Click analytics go to an append-only events table or stream, aggregated later."],
            ["How would you generate short codes without collisions across many servers?", "Give each server a **block of ids** from a central counter (for example 1000 at a time) and base62-encode them, or use Snowflake-style ids. Both are collision-free without a lookup. Random codes also work if a `UNIQUE` constraint catches the rare collision and the insert retries; random codes are also harder to enumerate."],
            ["Fan-out on write vs fan-out on read for a news feed?", "**Fan-out on write** pushes each new post id into every follower's timeline at post time, so reads are one fast range scan but a celebrity post means millions of writes. **Fan-out on read** queries followees' posts when the feed is opened, so writes are cheap but reads get slow with many followees. Most large systems use a **hybrid**: push for normal accounts, pull and merge for celebrity accounts."],
            ["Why use keyset pagination instead of OFFSET for a feed?", "`OFFSET 10000` still reads and discards 10,000 rows, so deep pages get slower, and new posts shift the pages so users see duplicates or skip items. **Keyset pagination** remembers the last `(created_at, id)` and asks for rows before it, which uses the index directly and stays stable as new rows arrive."]
          ]
        }
      ]
    }
  ]
});
