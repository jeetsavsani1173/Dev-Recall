/* Dev Recall — Indexing & Query Optimization interview cheat sheet.
   Sources consulted: PostgreSQL docs (Indexes chapter, Using EXPLAIN, Planner Statistics, Routine Vacuuming),
   MySQL 8.4 Reference Manual (InnoDB indexes, EXPLAIN output, optimization), SQLite docs (Query Planner,
   EXPLAIN QUERY PLAN, Partial and Expression indexes, FTS5), use-the-index-luke.com, and common question
   lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "indexing",
  module: "databases",
  title: "Indexing & Query Optimization",
  sub: "B+trees, composite & covering indexes, EXPLAIN plans and slow-query fixes",
  lang: "sql",
  intro: "Interviewers use this topic to see if you can make a slow query fast **and explain why**. Expect questions on how a B+tree works, clustered vs secondary indexes, the leftmost-prefix rule, covering indexes, why an index is ignored, and how to read an `EXPLAIN` plan. Senior rounds add trade-offs: write cost, too many indexes, bloat, LSM trees and pagination at scale. The SQLite snippets run as shown; PostgreSQL and MySQL examples are illustrative.",
  quick: [
    "An **index** is a separate sorted structure (key → row location). It turns an O(n) full scan into an O(log n) lookup, but every INSERT/UPDATE/DELETE must also update it, and it uses disk and memory.",
    "Most databases use a **B+tree**: wide, shallow (3–4 levels for millions of rows), data or row pointers only in the leaves, and leaves linked for fast range scans and ORDER BY.",
    "**Hash** indexes do equality only (`=`). No ranges, no sorting, no prefix match. B-tree handles `= < > BETWEEN IN`, `LIKE 'abc%'` and ORDER BY.",
    "**Clustered** index = the table itself is stored in key order (InnoDB primary key, SQL Server). Only one per table. PostgreSQL stores rows in an unordered **heap**, so every index there is secondary.",
    "InnoDB **secondary indexes store the primary key**, so a lookup is two B-tree walks. Keep the PK small and roughly increasing (BIGINT or UUIDv7, not random UUIDv4).",
    "**Composite index** `(a, b, c)` is sorted by a, then b, then c. It helps `a`, `a,b`, `a,b,c`, but not `b` or `c` alone (**leftmost-prefix rule**). Put equality columns first, the range column last.",
    "**Covering index**: every column the query needs is in the index, so the table is never touched (**index-only scan**, MySQL `Using index`). PostgreSQL and SQL Server have `INCLUDE (...)`.",
    "**Selectivity** = distinct values / rows. High selectivity (email, id) = great index. Low selectivity (gender, boolean status) is usually ignored by the planner, unless you use a partial index.",
    "**Partial index** (`WHERE deleted_at IS NULL`) indexes only the rows you query. **Expression index** (`lower(email)`) lets a function in WHERE use an index.",
    "Index is **not used** when you wrap the column in a function, use `LIKE '%x'`, compare mismatched types, use OR across different columns, skip the leftmost column, or the query returns a large share of the table.",
    "EXPLAIN plan words: **Seq Scan / ALL** = full scan; **Index Scan / ref / range** = uses index; **Index Only Scan / Using index** = covering; **Bitmap** = many rows, read in page order.",
    "Join algorithms: **nested loop** (small outer, indexed inner), **hash join** (big unsorted equi-joins), **merge join** (both inputs sorted). Index the foreign key column on the inner side.",
    "The planner is cost-based and trusts **statistics**. Stale stats cause bad plans. Run `ANALYZE` (Postgres), `ANALYZE TABLE` (MySQL) after big loads. Use `EXPLAIN ANALYZE` to compare estimated vs actual rows.",
    "Query checklist: no `SELECT *`, kill **N+1** queries (JOIN or `IN` batch), **keyset pagination** instead of large OFFSET, batch writes in one transaction, find offenders with the slow query log / `pg_stat_statements`.",
    "Too many indexes slow writes, waste buffer cache and confuse the planner. Drop unused and duplicate ones. Build new ones online (`CREATE INDEX CONCURRENTLY`) and fix **bloat** with `REINDEX CONCURRENTLY`.",
    "**LSM trees** (RocksDB, Cassandra) buffer writes in memory and flush sorted files, then compact. Faster writes, slower reads than B-trees, which update pages in place."
  ],
  groups: [
    {
      g: "Index fundamentals",
      items: [
        {
          id: "what-is-index", t: "What an index is & what it costs", level: "basic",
          tldr: "An index is an extra sorted copy of some columns that makes reads fast and writes slower.",
          points: [
            "Think of the index at the back of a book: sorted keys plus page numbers. The database finds the key in **O(log n)** and jumps to the row instead of reading every row.",
            "Without an index the database does a **full table scan** (Postgres `Seq Scan`, MySQL `type: ALL`, SQLite `SCAN`).",
            "Indexes help `WHERE`, `JOIN ... ON`, `ORDER BY`, `GROUP BY`, `MIN/MAX` and uniqueness checks.",
            "**Write cost**: each INSERT adds an entry to every index; each UPDATE of an indexed column moves an entry; each DELETE removes one. More indexes = slower writes and more WAL/redo log.",
            "**Storage cost**: indexes live on disk and compete for buffer pool memory. Large tables often have indexes bigger than the table itself.",
            "Primary key and UNIQUE constraints create an index automatically. **Foreign keys do not** in PostgreSQL (MySQL InnoDB does create one if missing)."
          ],
          table: {
            title: "Cost and benefit at a glance",
            head: ["Operation", "Without index", "With index"],
            rows: [
              ["Point lookup `WHERE id = ?`", "O(n) full scan", "O(log n) tree walk"],
              ["Range `WHERE date BETWEEN ...`", "Full scan", "Seek + walk the leaf range"],
              ["`ORDER BY col LIMIT 10`", "Read all + sort", "Read the first 10 entries in order"],
              ["INSERT / DELETE", "Write the row only", "Row + one entry per index"],
              ["UPDATE of an indexed column", "Write the row only", "Row + delete/insert in that index"]
            ]
          },
          code: {
            title: "Before and after an index (SQLite)",
            src: `CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, country TEXT, age INT);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1000)
INSERT INTO users SELECT i, 'u' || i || '@x.com',
  CASE i % 3 WHEN 0 THEN 'IN' WHEN 1 THEN 'US' ELSE 'DE' END, 18 + i % 50 FROM n;

EXPLAIN QUERY PLAN SELECT * FROM users WHERE email = 'u42@x.com';
CREATE INDEX idx_users_email ON users(email);
EXPLAIN QUERY PLAN SELECT * FROM users WHERE email = 'u42@x.com';
EXPLAIN QUERY PLAN SELECT * FROM users WHERE id = 42;
SELECT id, country, age FROM users WHERE email = 'u42@x.com';`,
            out: `QUERY PLAN
\`--SCAN users
QUERY PLAN
\`--SEARCH users USING INDEX idx_users_email (email=?)
QUERY PLAN
\`--SEARCH users USING INTEGER PRIMARY KEY (rowid=?)
id  country  age
--  -------  ---
42  IN       60`
          },
          tips: [
            "Do not index every column “just in case”. Index for the queries you actually run, and measure.",
            "On small tables (a few pages) a full scan is often faster than an index, and the planner will rightly ignore the index.",
            "Always index foreign key columns used in joins or in `ON DELETE CASCADE` checks; otherwise deleting a parent scans the child table."
          ],
          qa: [
            ["What is a database index and why does it speed up queries?", "An **index** is a separate data structure, usually a B+tree, that keeps chosen column values sorted together with a pointer to each row. To find a value the database walks the tree in O(log n) steps instead of scanning every row.\nIt also returns rows already sorted, so it helps ORDER BY, range filters and joins."],
            ["If indexes make reads faster, why not index every column?", "Because indexes have a **write and storage cost**. Every insert, delete, and update of an indexed column must also change each index, which adds I/O, WAL and locking. Indexes also use disk and push useful pages out of the buffer cache.\nToo many similar indexes also give the planner more choices and can lead to worse plans. I index for real query patterns and drop the ones that are never used."],
            ["Does creating a foreign key create an index?", "In **PostgreSQL, no**. You must create the index on the referencing column yourself. In **MySQL InnoDB, yes**; it creates one if no usable index exists.\nWithout it, joins on that column and deletes on the parent table (which must check children) do full scans of the child table."],
            ["What is the time complexity of a lookup with and without an index?", "Without an index it is a **full scan, O(n)**. With a B-tree index it is **O(log n)** to find the first match, plus O(k) to read k matching entries. Because B-tree fan-out is in the hundreds, log n is just 3–4 page reads even for hundreds of millions of rows."]
          ]
        },
        {
          id: "btree", t: "B-tree & B+tree structure", level: "mid",
          tldr: "Databases use B+trees: wide, shallow, balanced trees where all data sits in linked leaf pages.",
          points: [
            "A **B-tree** is a balanced search tree where each node is a disk **page** (8 KB in PostgreSQL, 16 KB in InnoDB, 4 KB default in SQLite) holding many sorted keys.",
            "Because one page holds hundreds of keys, the **fan-out** is huge and the tree is shallow: 3–4 levels cover millions to billions of rows. The root and upper levels usually stay cached in memory.",
            "In a **B+tree**, internal nodes hold only keys and child pointers; **all values (or row pointers) live in the leaves**. Leaves are linked to their neighbours.",
            "Linked leaves make **range scans** cheap: seek to the first key, then follow the leaf chain. That also gives ORDER BY for free.",
            "Inserts keep the tree balanced by **splitting** full pages and pushing a key up; deletes may merge pages. Every leaf stays at the same depth, so lookups are always O(log n).",
            "Indexes can be read **forwards or backwards**, so `ORDER BY col DESC` can use an ascending index."
          ],
          table: {
            title: "B-tree vs B+tree",
            head: ["", "B-tree", "B+tree (what DBs use)"],
            rows: [
              ["Where data lives", "In every node", "Only in leaf nodes"],
              ["Internal nodes", "Keys + data", "Keys only, so more keys per page"],
              ["Fan-out / height", "Lower fan-out, taller", "Higher fan-out, shallower"],
              ["Range scan", "Needs tree traversal", "Walk the linked leaf list"],
              ["Lookup cost", "Can stop early at an internal node", "Always goes to a leaf (predictable)"]
            ]
          },
          tips: [
            "Random keys (UUIDv4) insert into random leaf pages, causing **page splits**, half-empty pages and cache misses. Sequential keys append to the right-most leaf.",
            "Say “B-tree” in an interview but explain that real engines implement the **B+tree** variant (PostgreSQL's nbtree, InnoDB, SQLite indexes)."
          ],
          qa: [
            ["Why do databases use B+trees instead of binary search trees or hash tables?", "Disk and memory are read in **pages**, so the goal is to minimise page reads. A binary tree has fan-out 2 and would be ~30 levels deep for a billion rows. A **B+tree** packs hundreds of keys per page, so it is 3–4 levels deep.\nIt is always balanced, keeps keys **sorted** (ranges, ORDER BY, prefix LIKE), and its linked leaves make range scans sequential. A hash table only does equality."],
            ["What is the difference between a B-tree and a B+tree?", "In a **B-tree** every node stores keys and their data. In a **B+tree** internal nodes store only keys for routing and **all data lives in the leaves**, which are linked as a list.\nSo a B+tree has higher fan-out (shallower), predictable lookup cost, and very fast range scans."],
            ["How tall is a B+tree index on 100 million rows?", "Roughly **3–4 levels**. With a fan-out of a few hundred, two levels address ~100k leaf pages and three to four levels cover hundreds of millions of entries. With the upper levels cached, a lookup is usually one or two real disk reads."],
            ["What is a page split and why does it matter?", "When a leaf page is full and a new key must go into it, the engine **splits** it into two half-full pages and adds a separator key to the parent. Splits cost extra I/O and leave pages half empty (**fragmentation**).\nRandom inserts (UUIDv4 keys) split pages all over the index; monotonic keys mostly append at the right edge."]
          ],
          hood: {
            impl: "A lookup walks root → internal → leaf, reading one page per level; range scans then follow leaf links.",
            diagram: `                  ┌───────────────────┐
                  │ root: [ 40 | 80 ] │
                  └──┬──────┬──────┬──┘
        ┌────────────┘      │      └────────────┐
┌───────┴──────┐    ┌───────┴──────┐    ┌───────┴──────┐
│  [ 10 | 25 ] │    │  [ 50 | 65 ] │    │ [ 90 | 120 ] │ internal
└──┬────┬────┬─┘    └──┬────┬────┬─┘    └──┬────┬────┬─┘ (keys only)
   ▼    ▼    ▼         ▼    ▼    ▼         ▼    ▼    ▼
 ┌───┐┌───┐┌───┐     ┌───┐┌───┐┌───┐     ┌───┐┌───┐┌───┐
 │ 1 ├┤10 ├┤25 ├─···─┤40 ├┤50 ├┤65 ├─···─┤80 ├┤90 ├┤120│ leaves:
 └───┘└───┘└───┘     └───┘└───┘└───┘     └───┘└───┘└───┘ keys + rows
                                                        or pointers
 WHERE k BETWEEN 50 AND 95: seek to the 50 leaf, then walk right`,
            points: [
              "Each box is one page. Reading key 65 costs 3 page reads: root, one internal node, one leaf.",
              "Leaves hold either the full row (clustered index) or a row pointer: a TID in PostgreSQL, the primary key in InnoDB secondaries.",
              "PostgreSQL 13+ **deduplicates** repeated keys in B-tree leaves, which shrinks indexes on low-cardinality columns."
            ]
          }
        },
        {
          id: "hash-index", t: "Hash indexes", level: "basic",
          tldr: "Hash indexes map a key's hash to rows: great for exact `=`, useless for ranges and sorting.",
          points: [
            "A hash index stores `hash(key) → row pointers` in buckets. Lookup is **O(1)** on average for equality.",
            "It **cannot** do `<`, `>`, `BETWEEN`, `ORDER BY`, prefix `LIKE`, or use part of a composite key, because hashing destroys order.",
            "**PostgreSQL**: `CREATE INDEX ... USING HASH (col)`. It is crash-safe and replicated since PostgreSQL 10, single-column only, and cannot be UNIQUE.",
            "**MySQL**: explicit HASH indexes exist for the MEMORY engine. InnoDB always builds B-trees, but it has an internal **adaptive hash index** it builds on hot B-tree pages by itself.",
            "In practice a B-tree is almost always good enough for equality too, so hash indexes are a niche choice (e.g. very long keys like URLs where only `=` is used)."
          ],
          table: {
            head: ["Need", "B-tree", "Hash"],
            rows: [
              ["`col = ?`", "Yes, O(log n)", "Yes, O(1) average"],
              ["`col > ?`, `BETWEEN`", "Yes", "No"],
              ["`ORDER BY col`", "Yes", "No"],
              ["`LIKE 'abc%'`", "Yes", "No"],
              ["UNIQUE / multi-column", "Yes", "No (in PostgreSQL)"],
              ["Index size for long keys", "Stores the whole key", "Stores a 4-byte hash"]
            ]
          },
          code: {
            title: "PostgreSQL hash index (illustrative)",
            src: `CREATE INDEX idx_links_url_hash ON links USING HASH (url);

-- Can use the hash index
SELECT id FROM links WHERE url = 'https://example.com/a/very/long/path';

-- Cannot use it: range / sort need an ordered structure
SELECT id FROM links WHERE url > 'https://m' ORDER BY url;`
          },
          tips: [
            "Hash collisions mean the engine must still recheck the real value after a bucket lookup.",
            "If an interviewer asks “B-tree or hash for a login lookup by email?”, B-tree is fine and also gives you a UNIQUE constraint."
          ],
          qa: [
            ["Difference between a B-tree index and a hash index?", "A **B-tree** keeps keys sorted, so it supports equality, ranges, prefix LIKE, ORDER BY and composite prefixes in O(log n). A **hash index** stores hashes, so it supports **only equality** in O(1) average.\nB-tree is the default because it covers far more query shapes; hash only wins for pure equality on long keys."],
            ["What is InnoDB's adaptive hash index?", "An **in-memory hash index** that InnoDB builds automatically on top of frequently accessed B-tree pages, so hot equality lookups can skip the tree walk. You do not create it; you can only turn it on or off with `innodb_adaptive_hash_index`. Under heavy concurrent writes it can become a contention point, so some teams disable it."],
            ["Can you use a hash index for `WHERE created_at > now() - interval '1 day'`?", "No. A range predicate needs **ordered keys**. Hashing scatters neighbouring values into unrelated buckets, so only a B-tree (or BRIN for huge append-only tables) can serve it."]
          ]
        },
        {
          id: "clustered", t: "Clustered vs non-clustered (InnoDB vs Postgres heap)", level: "mid",
          tldr: "A clustered index is the table stored in key order; non-clustered indexes point to rows stored elsewhere.",
          points: [
            "**Clustered index**: the leaf pages of the index **are** the table rows, ordered by the key. Only **one** per table. InnoDB and SQL Server work this way.",
            "**InnoDB** clusters on the PRIMARY KEY. With no PK it uses the first UNIQUE NOT NULL index; failing that, a hidden 6-byte row id.",
            "InnoDB **secondary indexes store the PK value** as the row pointer. A secondary lookup = walk the secondary tree, then walk the PK tree (a “bookmark lookup”).",
            "**PostgreSQL** stores rows in an unordered **heap**. Every index, including the PK, is secondary and points to a physical location (**TID** = page, slot).",
            "PostgreSQL's `CLUSTER` command reorders the heap once by an index, but new rows are not kept in order. **BRIN** and correlation stats benefit from that order.",
            "**SQLite** tables are B-trees keyed by `rowid` (an `INTEGER PRIMARY KEY` is the rowid), and `WITHOUT ROWID` tables are clustered on their declared PK."
          ],
          table: {
            title: "InnoDB vs PostgreSQL storage",
            head: ["", "MySQL InnoDB", "PostgreSQL"],
            rows: [
              ["Table storage", "Clustered B+tree on PK", "Unordered heap"],
              ["Secondary index points to", "Primary key value", "Physical TID (page, slot)"],
              ["PK range scan", "Sequential: rows are adjacent", "May jump across heap pages"],
              ["Big PK (e.g. UUID string)", "Bloats every secondary index", "Only bloats the PK index"],
              ["Row moves on UPDATE", "Secondaries unaffected (PK unchanged)", "New tuple version; indexes may need new entries (HOT avoids it)"]
            ]
          },
          tips: [
            "In InnoDB choose a **short, monotonically increasing PK** (BIGINT auto-increment or time-ordered UUIDv7). Random UUIDv4 causes page splits and a cold buffer pool.",
            "Because InnoDB secondaries already contain the PK, an index on `(email)` is effectively `(email, id)`, so `SELECT id FROM t WHERE email = ?` is covering.",
            "PostgreSQL **HOT updates** (heap-only tuples) skip index maintenance when no indexed column changes and the page has free space. Leaving `fillfactor` headroom helps."
          ],
          qa: [
            ["What is the difference between a clustered and a non-clustered index?", "A **clustered index** decides the physical order of the table: its leaves are the rows themselves, so there can be only one. A **non-clustered (secondary) index** is a separate structure whose leaves hold the key plus a pointer to the row.\nClustered lookups and PK range scans are fast; secondary lookups need an extra hop to fetch the row."],
            ["How does a secondary index lookup work in InnoDB vs PostgreSQL?", "In **InnoDB** the secondary leaf stores the **primary key**, so the engine walks the secondary tree, then walks the clustered PK tree to get the row (two B-tree descents).\nIn **PostgreSQL** the index leaf stores a **TID** (heap page + slot), so it reads that heap page directly. It must then check MVCC visibility on the heap tuple."],
            ["Why is a random UUID a poor primary key in MySQL?", "InnoDB clusters rows by PK. **Random UUIDv4** values insert into random pages, causing **page splits**, fragmentation and poor cache locality. A 16-byte (or 36-char string) PK is also copied into **every secondary index**, making them larger.\nUse BIGINT auto-increment, or a time-ordered **UUIDv7** stored as BINARY(16) if you need global IDs."],
            ["Does PostgreSQL have clustered indexes?", "Not in the InnoDB sense. Tables are **heaps** and all indexes are secondary. `CLUSTER table USING idx` physically rewrites the table in index order **once** (with an exclusive lock), but later inserts and updates do not keep that order."]
          ],
          hood: {
            impl: "InnoDB needs two tree walks for a secondary lookup; PostgreSQL needs one index walk plus a heap page read.",
            diagram: `InnoDB: SELECT * FROM users WHERE email = 'a@x.com'
┌──────────────────────┐      ┌──────────────────────────┐
│ secondary idx(email) │      │ clustered idx (PK = id)  │
│ leaf: 'a@x.com' → 42 ├─────►│ leaf: 42 → full row data │
└──────────────────────┘ PK   └──────────────────────────┘

PostgreSQL: same query
┌──────────────────────┐      ┌──────────────────────────┐
│ btree idx(email)     │ TID  │ heap page 7 (unordered)  │
│ leaf: 'a@x.com'→(7,3)├─────►│ slot 3 → tuple (check    │
└──────────────────────┘      │ MVCC visibility)         │
                              └──────────────────────────┘`,
            points: [
              "Index-only scans skip the right-hand box entirely when the index covers the query.",
              "In PostgreSQL an index-only scan still checks the **visibility map**; pages not marked all-visible need a heap fetch.",
              "InnoDB secondaries are immune to row relocation because they reference the logical PK, not a physical address."
            ]
          }
        },
        {
          id: "primary-unique", t: "Primary, secondary & unique indexes", level: "basic",
          tldr: "PK = unique, non-null row identity; UNIQUE indexes enforce no duplicates; everything else is a secondary index.",
          points: [
            "**Primary key**: unique + NOT NULL, one per table, automatically indexed. In InnoDB it is also the clustered index.",
            "**Secondary index**: any other index. It may be unique or non-unique.",
            "**Unique index** enforces that no two rows share the key; the database checks it on every insert/update. A UNIQUE constraint is implemented with a unique index.",
            "**NULLs are distinct** by default in PostgreSQL, MySQL and SQLite, so a UNIQUE column can hold many NULLs. PostgreSQL 15+ supports `UNIQUE NULLS NOT DISTINCT`.",
            "A unique index also tells the planner “at most one row”, which enables cheaper plans (MySQL `const`/`eq_ref`).",
            "Unique indexes power **upserts**: `INSERT ... ON CONFLICT` (PostgreSQL, SQLite) and `INSERT ... ON DUPLICATE KEY UPDATE` (MySQL)."
          ],
          code: {
            title: "UNIQUE, NULLs and upsert (SQLite)",
            src: `CREATE TABLE accounts (id INTEGER PRIMARY KEY, email TEXT UNIQUE, plan TEXT);
INSERT INTO accounts (email, plan) VALUES ('a@x.com', 'free'), ('b@x.com', 'pro');

-- Upsert relies on the unique index on email
INSERT INTO accounts (email, plan) VALUES ('a@x.com', 'pro')
  ON CONFLICT(email) DO UPDATE SET plan = excluded.plan;

-- Two NULL emails are allowed: NULLs are not equal to each other
INSERT INTO accounts (email, plan) VALUES (NULL, 'free'), (NULL, 'free');

SELECT id, plan, ifnull(email, '(null)') AS email FROM accounts;
SELECT name, "unique", origin FROM pragma_index_list('accounts');`,
            out: `id  plan  email  
--  ----  -------
1   pro   a@x.com
2   pro   b@x.com
3   free  (null) 
4   free  (null) 
name                         unique  origin
---------------------------  ------  ------
sqlite_autoindex_accounts_1  1       u`
          },
          tips: [
            "Enforce uniqueness in the database, not with “SELECT then INSERT” in the app; two concurrent requests can both pass the check.",
            "A surrogate PK (`id`) plus a UNIQUE index on the natural key (`email`) is the common pattern."
          ],
          qa: [
            ["Difference between a primary key and a unique key?", "Both are backed by a **unique index**. A **primary key** also forbids NULL, there is only one per table, and it is the row's identity (and the clustered key in InnoDB). A table can have **many unique keys**, and they allow NULLs (usually many of them)."],
            ["Can a unique column contain multiple NULLs?", "Yes, by default, in PostgreSQL, MySQL and SQLite, because **NULL is not equal to NULL**. SQL Server is the classic exception: a unique index allows only one NULL unless you use a filtered index. In PostgreSQL 15+ you can declare `NULLS NOT DISTINCT` to allow just one."],
            ["How would you guarantee unique emails under high concurrency?", "Put a **UNIQUE index** on the (normalised) email, e.g. on `lower(email)`, and let the database reject duplicates. Handle the duplicate-key error or use `INSERT ... ON CONFLICT DO NOTHING/UPDATE`. An application-level check is racy without it."]
          ]
        }
      ]
    },
    {
      g: "Designing good indexes",
      items: [
        {
          id: "composite", t: "Composite indexes & the leftmost-prefix rule", level: "mid",
          tldr: "An index on (a, b, c) is sorted by a first, so queries must constrain its leading columns to seek.",
          points: [
            "A **composite (multi-column) index** sorts by the first column, then the second within equal firsts, and so on, like a phone book sorted by last name, then first name.",
            "**Leftmost-prefix rule**: `(a, b, c)` can seek on `a`, `a,b`, or `a,b,c`. A filter only on `b` or `c` cannot seek (it would need a full index scan).",
            "**Equality first, range last**: once a column is used with a range (`>`, `BETWEEN`, `LIKE 'x%'`), columns to its right cannot narrow the seek. They can still be filtered inside the index.",
            "Column order should follow your queries: equality columns used together, then the range or ORDER BY column. Cardinality is a secondary concern.",
            "An index on `(a, b)` makes a separate index on `(a)` **redundant**. It can also serve `WHERE a = ? ORDER BY b` without a sort.",
            "**Skip scan** relaxes the rule when the leading column has few distinct values: MySQL 8.0.13+ and PostgreSQL 18+ can jump through each distinct leading value."
          ],
          table: {
            title: "Index (customer_id, status, created_at)",
            head: ["WHERE clause", "Seeks on", "Why"],
            rows: [
              ["`customer_id = 7`", "customer_id", "Leftmost column"],
              ["`customer_id = 7 AND status = 'PAID'`", "customer_id, status", "Prefix of two"],
              ["`... AND status = 'PAID' AND created_at > ?`", "All three", "Equalities, then one range"],
              ["`customer_id = 7 AND created_at > ?`", "customer_id only", "Gap at status; created_at is filtered, not sought"],
              ["`status = 'PAID'`", "Nothing (scan)", "Leading column missing"],
              ["`customer_id > 5 AND status = 'PAID'`", "customer_id only", "Range on first column stops the seek"]
            ]
          },
          code: {
            title: "Leftmost prefix in action (SQLite)",
            src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, status TEXT,
                     created_at TEXT, total REAL);
CREATE INDEX idx_orders_cust_status_date ON orders(customer_id, status, created_at);

EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7;
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7 AND status = 'PAID';
EXPLAIN QUERY PLAN SELECT * FROM orders
  WHERE customer_id = 7 AND status = 'PAID' AND created_at >= '2026-01-01';
EXPLAIN QUERY PLAN SELECT * FROM orders
  WHERE customer_id = 7 AND created_at >= '2026-01-01';
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE status = 'PAID';
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id > 5 AND status = 'PAID';`,
            out: `QUERY PLAN
\`--SEARCH orders USING INDEX idx_orders_cust_status_date (customer_id=?)
QUERY PLAN
\`--SEARCH orders USING INDEX idx_orders_cust_status_date (customer_id=? AND status=?)
QUERY PLAN
\`--SEARCH orders USING INDEX idx_orders_cust_status_date (customer_id=? AND status=? AND created_at>?)
QUERY PLAN
\`--SEARCH orders USING INDEX idx_orders_cust_status_date (customer_id=?)
QUERY PLAN
\`--SCAN orders
QUERY PLAN
\`--SEARCH orders USING INDEX idx_orders_cust_status_date (customer_id>?)`
          },
          tips: [
            "The order of conditions in your WHERE clause does not matter; the order of columns in the **index** does.",
            "`(a, b)` and `(b, a)` are different indexes. Do not create both unless two hot queries really need them.",
            "For `WHERE a = ? ORDER BY b DESC LIMIT 10`, an index on `(a, b)` returns rows already sorted and stops after 10."
          ],
          qa: [
            ["What is the leftmost-prefix rule?", "A composite B-tree index on `(a, b, c)` is sorted by a, then b, then c. The database can only **seek** using a leading prefix: `a`, `a,b` or `a,b,c`. A query on `b` alone has nothing to seek on, because b values are scattered across all values of a.\nSkip scan (MySQL 8.0.13+, PostgreSQL 18+) can help when `a` has very few distinct values, but you should not design around it."],
            ["How do you choose the column order in a composite index?", "Start from the queries. Put columns used with **equality** first, then the column used for a **range or ORDER BY** last, because a range stops the seek for anything to its right. If several orders work, put the column shared by more queries first. Then use selectivity as a tie-breaker."],
            ["I have an index on (last_name, first_name). Will `WHERE first_name = 'Asha'` use it?", "Not for a seek, because `first_name` is not a leftmost prefix. The planner may still do a **full index scan** if the index is covering and smaller than the table, or a skip scan if last_name has few values. Usually you need a separate index starting with `first_name`."],
            ["Is an index on (a) redundant if (a, b) exists?", "Mostly **yes**: `(a, b)` can serve every query that `(a)` serves. The single-column index is slightly smaller, so it may be a bit faster, but it is rarely worth the extra write cost. The reverse is not true: `(a)` cannot replace `(a, b)` for `WHERE a = ? AND b = ?` or `ORDER BY b`."]
          ],
          hood: {
            impl: "Entries are sorted by the full tuple, so only a leading prefix forms one contiguous range.",
            diagram: `Index (customer_id, status, created_at) — leaf order:
┌──────┬────────┬────────────┐
│ cust │ status │ created_at │
├──────┼────────┼────────────┤
│  5   │ NEW    │ 2026-03-01 │
│  7   │ NEW    │ 2026-01-09 │ ◄┐ customer_id = 7
│  7   │ PAID   │ 2025-12-30 │  │  is one contiguous
│  7   │ PAID   │ 2026-02-14 │ ◄┤  block; status='PAID'
│  7   │ PAID   │ 2026-04-02 │ ◄┘  narrows it further
│  9   │ PAID   │ 2026-01-20 │ ◄── status = 'PAID' alone
│ 12   │ PAID   │ 2026-02-11 │ ◄── is scattered: no seek
└──────┴────────┴────────────┘`,
            points: [
              "`cust = 7 AND status = 'PAID' AND created_at > '2026-01-01'` is one tight slice of rows.",
              "`cust = 7 AND created_at > ...` seeks to the cust = 7 block, then checks dates row by row inside it."
            ]
          }
        },
        {
          id: "covering", t: "Covering indexes & index-only scans", level: "mid",
          tldr: "If the index holds every column a query needs, the database answers from the index alone and never reads the table.",
          points: [
            "A **covering index** contains all columns in SELECT, WHERE, JOIN, ORDER BY and GROUP BY for a query.",
            "The plan becomes an **index-only scan**: PostgreSQL `Index Only Scan`, MySQL `Extra: Using index`, SQLite `COVERING INDEX`.",
            "It removes the expensive random reads to the table (heap fetch / PK lookup), which matters most when many rows match.",
            "Add payload columns with `INCLUDE`: PostgreSQL 11+ and SQL Server `CREATE INDEX ... (key) INCLUDE (col)`. Included columns are stored only in leaves and are not part of the sort.",
            "MySQL has no INCLUDE; append the columns to the key instead. InnoDB secondaries already carry the PK, so the PK is covered for free.",
            "In PostgreSQL, index-only scans depend on the **visibility map**. On a table with many recent changes it still shows `Heap Fetches`; VACUUM fixes that."
          ],
          code: [
            {
              title: "Covering vs non-covering (SQLite)",
              src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, status TEXT,
                     total REAL, note TEXT);
CREATE INDEX idx_cust ON orders(customer_id);
EXPLAIN QUERY PLAN SELECT customer_id, total FROM orders WHERE customer_id = 7;

CREATE INDEX idx_cust_total ON orders(customer_id, total);
EXPLAIN QUERY PLAN SELECT customer_id, total FROM orders WHERE customer_id = 7;
-- rowid (id) is stored in every SQLite index, like the PK in InnoDB
EXPLAIN QUERY PLAN SELECT id, total FROM orders WHERE customer_id = 7;
-- SELECT * needs note and status, so it must visit the table
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7;
EXPLAIN QUERY PLAN SELECT customer_id, SUM(total) FROM orders GROUP BY customer_id;`,
              out: `QUERY PLAN
\`--SEARCH orders USING INDEX idx_cust (customer_id=?)
QUERY PLAN
\`--SEARCH orders USING COVERING INDEX idx_cust_total (customer_id=?)
QUERY PLAN
\`--SEARCH orders USING COVERING INDEX idx_cust_total (customer_id=?)
QUERY PLAN
\`--SEARCH orders USING INDEX idx_cust_total (customer_id=?)
QUERY PLAN
\`--SCAN orders USING COVERING INDEX idx_cust_total`
            },
            {
              title: "PostgreSQL INCLUDE and index-only scan (illustrative)",
              src: `CREATE INDEX idx_orders_cust_inc ON orders (customer_id) INCLUDE (total, status);

EXPLAIN (ANALYZE, BUFFERS)
SELECT total, status FROM orders WHERE customer_id = 7;
--  Index Only Scan using idx_orders_cust_inc on orders
--    (cost=0.43..8.65 rows=12 width=14) (actual time=0.021..0.030 rows=11 loops=1)
--    Index Cond: (customer_id = 7)
--    Heap Fetches: 0
--    Buffers: shared hit=4`
            }
          ],
          tips: [
            "`SELECT *` defeats covering indexes. Selecting only the columns you need is a real optimisation, not just style.",
            "Do not turn every index into a wide covering index; wide indexes are big and slow down writes. Do it for the hottest read queries."
          ],
          qa: [
            ["What is a covering index?", "An index that contains **every column the query touches**, so the database can answer from the index alone. That is an **index-only scan**: no extra reads of the table rows. It is ideal for hot queries that read a few columns but match many rows."],
            ["What does INCLUDE do and how is it different from adding a key column?", "`INCLUDE` columns are stored **only in the leaf entries** as payload. They are not part of the sort order or the inner nodes, so they cannot be used for seeking or ORDER BY. They keep inner pages small and can be added to a UNIQUE index without changing what is unique. Adding them as key columns changes the sort and the uniqueness."],
            ["The plan says Index Only Scan but it is still slow, with high Heap Fetches. Why?", "PostgreSQL must confirm row **visibility**. If the page is not marked all-visible in the **visibility map**, it reads the heap anyway. A heavily updated table that autovacuum has not processed causes many heap fetches. Running `VACUUM` (or tuning autovacuum) sets the bits and makes the scan truly index-only."]
          ]
        },
        {
          id: "selectivity", t: "Selectivity & cardinality", level: "basic",
          tldr: "An index pays off when a predicate selects a small fraction of rows; the planner estimates that from cardinality stats.",
          points: [
            "**Cardinality** = number of distinct values in a column. **Selectivity** = distinct values / total rows (1.0 for a unique column), or the fraction of rows a predicate returns.",
            "High selectivity (email, order id) = few rows per value = great index. Low selectivity (boolean, status with 3 values) = many rows per value.",
            "When a predicate matches more than a small share of the table (often quoted as roughly 5–20%, depending on the engine and caching), random index lookups cost more than one **sequential scan**, so the planner skips the index.",
            "Low-cardinality columns are still useful as the **second** column of a composite index, or as a **partial index** for the rare value (`WHERE status = 'FAILED'`).",
            "Skewed data matters: `status = 'PENDING'` may match 0.1% while `status = 'DONE'` matches 99%. The same index is good for one and useless for the other; stats like MCV lists let the planner tell them apart."
          ],
          code: {
            title: "Measuring cardinality and what SQLite's stats store",
            src: `CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, country TEXT, is_active INT);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 10000)
INSERT INTO users SELECT i, 'u' || i || '@x.com',
  CASE i % 4 WHEN 0 THEN 'IN' WHEN 1 THEN 'US' WHEN 2 THEN 'DE' ELSE 'BR' END,
  i % 50 <> 0 FROM n;
CREATE INDEX idx_email ON users(email);
CREATE INDEX idx_country ON users(country);
CREATE INDEX idx_active ON users(is_active);

SELECT COUNT(DISTINCT email) AS email_card, COUNT(DISTINCT country) AS country_card,
       COUNT(DISTINCT is_active) AS active_card, COUNT(*) AS total_rows FROM users;

ANALYZE;   -- stat = "<rows> <avg rows per distinct value>"
SELECT idx, stat FROM sqlite_stat1 ORDER BY idx;
-- With stats, the planner picks the most selective index
EXPLAIN QUERY PLAN SELECT * FROM users WHERE country = 'IN' AND email = 'u8@x.com';`,
            out: `email_card  country_card  active_card  total_rows
----------  ------------  -----------  ----------
10000       4             2            10000     
idx          stat      
-----------  ----------
idx_active   10000 5000
idx_country  10000 2500
idx_email    10000 1   
QUERY PLAN
\`--SEARCH users USING INDEX idx_email (email=?)`
          },
          tips: [
            "“Never index a boolean” is too simple. If 1% of rows are `is_active = false` and you query exactly those, a partial index on them is perfect.",
            "Selectivity is about the **query**, not just the column: `created_at > now() - 1 day` is selective, `created_at > 2000-01-01` is not."
          ],
          qa: [
            ["What is the difference between cardinality and selectivity?", "**Cardinality** is how many distinct values a column has. **Selectivity** is the fraction of rows a predicate returns (or distinct/total for a column). High cardinality usually means high selectivity, which means the index narrows the search a lot and is worth using."],
            ["Why would the database ignore an index on a `gender` or `status` column?", "Because the predicate matches a **large fraction** of the table. Fetching, say, 40% of rows through the index means many random page reads, which is slower than a **sequential scan** that reads every page once. The cost-based planner sees that from statistics and picks the scan."],
            ["How would you index a status column where 99% of rows are 'DONE' and you query 'PENDING'?", "Use a **partial index**: `CREATE INDEX ON jobs (created_at) WHERE status = 'PENDING'`. It only contains the rare rows, so it is tiny, cheap to maintain and very selective. Alternatively, put status as the leading column of a composite index with the sort column."]
          ]
        },
        {
          id: "partial-expression", t: "Partial & expression indexes", level: "mid",
          tldr: "Partial indexes cover only rows matching a WHERE; expression indexes index a computed value like `lower(email)`.",
          points: [
            "**Partial (filtered) index**: `CREATE INDEX ... WHERE condition`. Smaller, cheaper to update, and only used when the query's WHERE implies the index condition.",
            "Classic uses: soft deletes (`WHERE deleted_at IS NULL`), queues (`WHERE status = 'PENDING'`), and **partial unique** constraints (one active email per user).",
            "Supported in PostgreSQL, SQLite, and SQL Server (filtered indexes). **MySQL has no partial indexes**.",
            "**Expression (functional) index**: indexes the result of an expression, e.g. `lower(email)` or `(data->>'type')`. The query must use the **same expression**.",
            "MySQL 8.0.13+ supports functional key parts with double parentheses: `INDEX ((lower(email)))`. Older MySQL used an indexed generated column.",
            "Expression functions must be **deterministic** (IMMUTABLE in PostgreSQL). You cannot index `now()`."
          ],
          code: [
            {
              title: "Expression + partial unique index (SQLite)",
              src: `CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, deleted_at TEXT);
CREATE INDEX idx_email_lower ON users(lower(email));
EXPLAIN QUERY PLAN SELECT id FROM users WHERE lower(email) = 'asha@x.com';

-- Only one *active* user per email; deleted rows are not in the index
CREATE UNIQUE INDEX uq_active_email ON users(email) WHERE deleted_at IS NULL;
EXPLAIN QUERY PLAN SELECT id FROM users WHERE email = 'asha@x.com' AND deleted_at IS NULL;
-- Without the matching condition the partial index cannot be used
EXPLAIN QUERY PLAN SELECT id FROM users WHERE email = 'asha@x.com';

INSERT INTO users VALUES (1, 'asha@x.com', '2025-05-01');
INSERT INTO users VALUES (2, 'asha@x.com', NULL);
INSERT INTO users VALUES (3, 'asha@x.com', NULL) ON CONFLICT DO NOTHING;
SELECT id, ifnull(deleted_at, '-') AS deleted_at, email FROM users;`,
              out: `QUERY PLAN
\`--SEARCH users USING COVERING INDEX idx_email_lower (<expr>=?)
QUERY PLAN
\`--SEARCH users USING INDEX uq_active_email (email=?)
QUERY PLAN
\`--SCAN users
id  deleted_at  email     
--  ----------  ----------
1   2025-05-01  asha@x.com
2   -           asha@x.com`
            },
            {
              title: "PostgreSQL and MySQL equivalents (illustrative)",
              src: `-- PostgreSQL
CREATE INDEX idx_jobs_pending ON jobs (run_at) WHERE status = 'PENDING';
CREATE INDEX idx_users_email_lower ON users (lower(email));
CREATE INDEX idx_events_type ON events ((payload->>'type'));

-- MySQL 8.0.13+: functional key part (note the double parentheses)
CREATE INDEX idx_users_email_lower ON users ((lower(email)));`
            }
          ],
          tips: [
            "If the query uses a parameter (`WHERE status = $1`), PostgreSQL may not prove it matches the partial index condition with a generic plan. Write the literal condition in the query.",
            "An expression index only helps when the query text uses the exact same expression; `lower(email)` will not match `upper(email)`."
          ],
          qa: [
            ["What is a partial index and when would you use one?", "A **partial index** has a WHERE clause, so it only contains matching rows. I use it when queries always target a small subset: active rows in a soft-delete table, PENDING jobs in a queue, or unpaid invoices. It is smaller, faster to scan and cheaper to maintain than a full index."],
            ["How do you enforce 'unique email among non-deleted users'?", "A **partial unique index**: `CREATE UNIQUE INDEX ON users (email) WHERE deleted_at IS NULL`. Deleted rows are outside the index, so they never conflict. In MySQL, which lacks partial indexes, a common workaround is a generated column that is NULL for deleted rows, with a unique index on it."],
            ["Why doesn't `WHERE lower(email) = ?` use my index on email, and how do you fix it?", "The index stores raw `email` values, but the query asks for `lower(email)`, so the sorted keys do not match the predicate. Create an **expression index** on `lower(email)`, store emails normalised, or use a case-insensitive type or collation (e.g. `citext` in PostgreSQL)."]
          ]
        },
        {
          id: "specialised-indexes", t: "Full-text, GIN, GiST & BRIN", level: "adv",
          tldr: "Beyond B-trees: inverted indexes for text/JSON/arrays, GiST for geometry and ranges, BRIN for huge naturally ordered tables.",
          points: [
            "**Full-text index** = an **inverted index**: word → list of documents. It supports word search, stemming and ranking, which `LIKE '%word%'` cannot do efficiently.",
            "MySQL: `FULLTEXT` index + `MATCH(col) AGAINST('...')`. PostgreSQL: `tsvector` + `@@` with a GIN index. SQLite: the FTS5 virtual table.",
            "**GIN** (Generalized Inverted Index, PostgreSQL): many keys per row. Use it for `jsonb` containment (`@>`), arrays, full-text, and trigram `LIKE '%x%'` via `pg_trgm`. Reads are fast; writes are slower.",
            "**GiST**: a balanced tree framework for overlapping data: geometry (PostGIS), ranges, nearest-neighbour `ORDER BY location <-> point`, and **exclusion constraints** (no overlapping bookings).",
            "**BRIN** (Block Range INdex): stores min/max per block range. Tiny and great for huge append-only tables where the value follows the physical order (timestamps in logs). Poor if data is randomly ordered.",
            "**SP-GiST** supports space-partitioned structures (quadtrees, tries). Also: spatial R-tree indexes in MySQL and SQLite."
          ],
          table: {
            title: "Picking a PostgreSQL index type",
            head: ["Type", "Best for", "Example operator"],
            rows: [
              ["B-tree (default)", "Equality, ranges, sorting", "`= < > BETWEEN`, `LIKE 'a%'`"],
              ["Hash", "Equality only", "`=`"],
              ["GIN", "jsonb, arrays, full-text, trigrams", "`@>`, `?`, `@@`, `LIKE '%x%'` (pg_trgm)"],
              ["GiST", "Geometry, ranges, nearest neighbour", "`&&`, `<->`, exclusion constraints"],
              ["SP-GiST", "Non-balanced partitioned data", "Points, IP ranges, text prefixes"],
              ["BRIN", "Huge, naturally ordered tables", "`created_at > ?` on append-only logs"]
            ]
          },
          code: [
            {
              title: "Full-text search with SQLite FTS5",
              src: `CREATE VIRTUAL TABLE docs USING fts5(title, body);
INSERT INTO docs VALUES
  ('B-tree basics', 'Indexes keep keys sorted so range queries are fast'),
  ('Hash indexes', 'Good for equality lookups, useless for ranges'),
  ('LSM trees', 'Write-optimised storage used by RocksDB and Cassandra');

SELECT title FROM docs WHERE docs MATCH 'range*' ORDER BY rank;
SELECT title FROM docs WHERE docs MATCH 'equality OR rocksdb' ORDER BY rank;`,
              out: `title        
-------------
Hash indexes 
B-tree basics
title       
------------
Hash indexes
LSM trees`
            },
            {
              title: "PostgreSQL GIN / GiST / BRIN (illustrative)",
              src: `-- jsonb containment and full-text
CREATE INDEX idx_events_payload ON events USING GIN (payload);
SELECT id FROM events WHERE payload @> '{"type": "signup"}';

CREATE INDEX idx_articles_fts ON articles
  USING GIN (to_tsvector('english', title || ' ' || body));
SELECT id FROM articles
WHERE to_tsvector('english', title || ' ' || body) @@ to_tsquery('english', 'index & tuning');

-- Substring search with trigrams
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX idx_users_name_trgm ON users USING GIN (name gin_trgm_ops);
SELECT id FROM users WHERE name ILIKE '%sav%';

-- No two overlapping bookings for the same room (needs btree_gist for '=')
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE bookings ADD CONSTRAINT no_overlap
  EXCLUDE USING GIST (room_id WITH =, during WITH &&);

-- Tiny index for a huge append-only log table
CREATE INDEX idx_logs_created_brin ON logs USING BRIN (created_at);`
            }
          ],
          tips: [
            "MySQL FULLTEXT has a minimum token length and stopword list; short words may silently not match.",
            "GIN indexes on busy tables use a **pending list** (`fastupdate`) to batch writes; very large pending lists can make some reads slow until they are merged."
          ],
          qa: [
            ["How would you implement search on product descriptions?", "Not with `LIKE '%term%'`, which cannot use a B-tree. For simple needs use the database's **full-text index**: PostgreSQL `tsvector` with a **GIN** index, or MySQL `FULLTEXT` with `MATCH ... AGAINST`. They handle tokens, stemming and ranking. For fuzzy matching, typo tolerance, facets and scale, use a search engine such as Elasticsearch or OpenSearch, fed by CDC."],
            ["What is a GIN index and when do you use it?", "**GIN** is an **inverted index**: each key (a word, a JSON key/value, an array element) maps to the rows containing it. I use it for `jsonb @>` queries, array containment, full-text search, and `pg_trgm` substring search. It is fast to read but more expensive to update than a B-tree."],
            ["When is BRIN a better choice than a B-tree?", "On **very large, append-only** tables where the indexed value correlates with physical order, like `created_at` on logs or events. BRIN stores only min/max per block range, so it is often thousands of times smaller than a B-tree and nearly free to maintain. It is lossy: it finds candidate block ranges, then rechecks rows. If the data is randomly ordered, it is useless."],
            ["Difference between GIN and GiST?", "**GIN** is an inverted index: exact, fast lookups for items contained in composite values (words, JSON keys, array elements), but slower to build and update. **GiST** is a balanced tree of bounding predicates for **overlapping** data: geometry, ranges, nearest neighbour and exclusion constraints. It can be lossy, so matches are rechecked."]
          ]
        }
      ]
    },
    {
      g: "How the planner uses indexes",
      items: [
        {
          id: "index-not-used", t: "When indexes are NOT used", level: "mid",
          tldr: "Functions on the column, leading wildcards, type mismatches, ORs, skipped leading columns and low selectivity all block index use.",
          points: [
            "**Function or math on the column**: `WHERE YEAR(created_at) = 2026`, `lower(email) = ?`, `price * 1.2 > 100`. Rewrite as a range on the raw column (**sargable**) or add an expression index.",
            "**Leading wildcard**: `LIKE '%son'` has no fixed prefix to seek. `LIKE 'Jo%'` can use a B-tree (in PostgreSQL needs C collation or `text_pattern_ops`; in SQLite needs matching case sensitivity).",
            "**Implicit type cast**: in MySQL, `WHERE phone = 98765` on a VARCHAR column converts every row's value to a number, so the index is skipped. Mismatched charsets/collations in joins have the same effect.",
            "**OR across different columns**: needs a BitmapOr (PostgreSQL), index merge (MySQL) or MULTI-INDEX OR (SQLite); if any branch has no index, it is a full scan. A `UNION ALL` rewrite can help.",
            "**Leftmost column missing** from a composite index, `!=` / `NOT IN` (usually match most rows), and `IS NULL` on engines or index types that do not index NULLs.",
            "**Low selectivity or a tiny table**: the planner correctly prefers a sequential scan. **Stale statistics** can also make it wrongly ignore a good index."
          ],
          table: {
            title: "Non-sargable → sargable rewrites",
            head: ["Slow (no index)", "Fast (uses index on col)"],
            rows: [
              ["`WHERE YEAR(created_at) = 2026`", "`WHERE created_at >= '2026-01-01' AND created_at < '2027-01-01'`"],
              ["`WHERE DATE(created_at) = '2026-05-01'`", "`WHERE created_at >= '2026-05-01' AND created_at < '2026-05-02'`"],
              ["`WHERE price * 1.18 > 1000`", "`WHERE price > 1000 / 1.18`"],
              ["`WHERE lower(email) = ?`", "Expression index on `lower(email)`, or store it lowercased"],
              ["`WHERE phone = 98765` (VARCHAR)", "`WHERE phone = '98765'`"],
              ["`WHERE name LIKE '%son'`", "Trigram GIN index, full-text, or a reversed-string column"],
              ["`WHERE a = 1 OR b = 2`", "Index both columns, or `... WHERE a = 1 UNION ALL ... WHERE b = 2 AND a <> 1`"]
            ]
          },
          code: [
            {
              title: "Spot the full scans (SQLite)",
              src: `CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, name TEXT, phone TEXT,
                    created_at TEXT);
CREATE INDEX idx_email ON users(email);
CREATE INDEX idx_name ON users(name);
CREATE INDEX idx_created ON users(created_at);
CREATE INDEX idx_phone ON users(phone);

EXPLAIN QUERY PLAN SELECT * FROM users WHERE lower(email) = 'a@x.com';
EXPLAIN QUERY PLAN SELECT * FROM users WHERE substr(created_at, 1, 4) = '2026';
EXPLAIN QUERY PLAN SELECT * FROM users
  WHERE created_at >= '2026-01-01' AND created_at < '2027-01-01';
EXPLAIN QUERY PLAN SELECT * FROM users WHERE name LIKE '%son';
EXPLAIN QUERY PLAN SELECT * FROM users WHERE email = 'a@x.com' OR name = 'Asha';
EXPLAIN QUERY PLAN SELECT * FROM users WHERE email = 'a@x.com' OR phone LIKE '%99';
EXPLAIN QUERY PLAN SELECT * FROM users WHERE id + 0 = 5;`,
              out: `QUERY PLAN
\`--SCAN users
QUERY PLAN
\`--SCAN users
QUERY PLAN
\`--SEARCH users USING INDEX idx_created (created_at>? AND created_at<?)
QUERY PLAN
\`--SCAN users
QUERY PLAN
\`--MULTI-INDEX OR
   |--INDEX 1
   |  \`--SEARCH users USING INDEX idx_email (email=?)
   \`--INDEX 2
      \`--SEARCH users USING INDEX idx_name (name=?)
QUERY PLAN
\`--SCAN users
QUERY PLAN
\`--SCAN users`
            },
            {
              title: "Prefix LIKE needs matching case rules (SQLite)",
              src: `CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, name TEXT);
CREATE INDEX idx_name ON users(name);
-- SQLite LIKE is case-insensitive by default; the index is case-sensitive
EXPLAIN QUERY PLAN SELECT * FROM users WHERE name LIKE 'Jo%';
PRAGMA case_sensitive_like = ON;
EXPLAIN QUERY PLAN SELECT * FROM users WHERE name LIKE 'Jo%';
-- Or keep LIKE case-insensitive and index with NOCASE
PRAGMA case_sensitive_like = OFF;
CREATE INDEX idx_name_nocase ON users(name COLLATE NOCASE);
EXPLAIN QUERY PLAN SELECT * FROM users WHERE name LIKE 'Jo%';`,
              out: `QUERY PLAN
\`--SCAN users
QUERY PLAN
\`--SEARCH users USING INDEX idx_name (name>? AND name<?)
QUERY PLAN
\`--SEARCH users USING INDEX idx_name_nocase (name>? AND name<?)`
            }
          ],
          tips: [
            "**Sargable** (Search ARGument ABLE) means the column stands alone on one side of the comparison, so the engine can seek on it.",
            "ORMs and drivers can introduce casts: e.g. a JDBC string parameter bound as NVARCHAR against a VARCHAR column in SQL Server, or a bigint column compared with a numeric parameter. Check the actual plan.",
            "`WHERE col + 0 = 5` or `WHERE col || '' = 'x'` is an old trick to **deliberately** stop the planner using an index."
          ],
          qa: [
            ["List common reasons an index is not used.", "1) A **function or expression** wraps the column (`YEAR(col)`, `lower(col)`). 2) A **leading wildcard** `LIKE '%x'`. 3) **Implicit type conversion** or collation mismatch. 4) **OR** across columns where one side has no index. 5) The **leading column** of a composite index is not filtered. 6) The predicate is **not selective**, or the table is tiny, so a full scan is cheaper. 7) **Stale statistics** mislead the planner."],
            ["What does 'sargable' mean? Give an example.", "A predicate is **sargable** when the engine can use an index seek for it, which means the indexed column appears alone. `WHERE YEAR(order_date) = 2026` is not sargable. The equivalent `WHERE order_date >= '2026-01-01' AND order_date < '2027-01-01'` is, so an index on order_date can be used."],
            ["A query with `WHERE phone = 9876543210` is slow on MySQL even though `phone` is indexed. Why?", "`phone` is a VARCHAR but the literal is a number. MySQL compares string and number **as numbers**, so it must convert every row's phone value, and the index cannot be used (many strings map to the same number, e.g. '09876543210'). Quote the value: `WHERE phone = '9876543210'`."],
            ["How do you speed up `LIKE '%term%'` searches?", "A B-tree cannot help with a leading wildcard. In PostgreSQL use a **trigram GIN index** (`pg_trgm`), which supports `LIKE`/`ILIKE` with wildcards anywhere. Or use **full-text search**, or an external search engine. For suffix-only search, index a reversed copy of the column and search for the reversed prefix."]
          ]
        },
        {
          id: "explain", t: "Reading EXPLAIN plans", level: "mid",
          tldr: "EXPLAIN shows the plan and estimates; EXPLAIN ANALYZE runs the query and shows actual rows and time per step.",
          points: [
            "**PostgreSQL**: `EXPLAIN` = estimated plan. `EXPLAIN (ANALYZE, BUFFERS)` = really executes and adds actual time, actual rows, loops and page reads. Wrap writes in `BEGIN ... ROLLBACK`.",
            "Read the plan tree **inside-out / bottom-up**. `cost=startup..total` is in arbitrary planner units; compare `rows` (estimate) to `actual rows`, and multiply by `loops`.",
            "**Scan types**: `Seq Scan` (all pages), `Index Scan` (index + heap), `Index Only Scan` (index only), `Bitmap Index Scan` + `Bitmap Heap Scan` (collect matching TIDs, then read heap pages in physical order; good for medium result sets and combining indexes with BitmapAnd/Or).",
            "**MySQL** `EXPLAIN`: key columns are `type` (best to worst: `system/const`, `eq_ref`, `ref`, `range`, `index`, `ALL`), `key`, `rows`, `filtered` and `Extra`.",
            "MySQL `Extra` red flags: `Using filesort` (sort not from an index), `Using temporary` (temp table for GROUP BY/DISTINCT). Good signs: `Using index` (covering), `Using index condition` (index condition pushdown).",
            "MySQL 8.0.18+ has `EXPLAIN ANALYZE` (tree format with actual times). SQLite has `EXPLAIN QUERY PLAN` (SCAN vs SEARCH, COVERING INDEX, TEMP B-TREE)."
          ],
          table: {
            title: "Same idea, different words",
            head: ["Meaning", "PostgreSQL", "MySQL (type / Extra)", "SQLite"],
            rows: [
              ["Full table scan", "Seq Scan", "`ALL`", "SCAN t"],
              ["Index seek + row fetch", "Index Scan", "`ref` / `eq_ref` / `range`", "SEARCH t USING INDEX"],
              ["Covering index", "Index Only Scan", "Extra: Using index", "USING COVERING INDEX"],
              ["Full index scan", "Index (Only) Scan, no Index Cond", "`index`", "SCAN t USING INDEX"],
              ["Sort not from index", "Sort node", "Using filesort", "USE TEMP B-TREE FOR ORDER BY"],
              ["Single-row PK lookup", "Index Scan on pkey", "`const`", "SEARCH USING INTEGER PRIMARY KEY"]
            ]
          },
          code: [
            {
              title: "ORDER BY with and without an index (SQLite)",
              src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, total REAL, created_at TEXT);
EXPLAIN QUERY PLAN SELECT * FROM orders ORDER BY created_at DESC LIMIT 10;
CREATE INDEX idx_orders_created ON orders(created_at);
EXPLAIN QUERY PLAN SELECT * FROM orders ORDER BY created_at DESC LIMIT 10;`,
              out: `QUERY PLAN
|--SCAN orders
\`--USE TEMP B-TREE FOR ORDER BY
QUERY PLAN
\`--SCAN orders USING INDEX idx_orders_created`
            },
            {
              title: "PostgreSQL EXPLAIN ANALYZE (illustrative)",
              src: `EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE customer_id = 42 AND status = 'PAID';

-- Bitmap Heap Scan on orders  (cost=12.10..410.55 rows=95 width=64)
--                             (actual time=0.180..0.910 rows=102 loops=1)
--   Recheck Cond: (customer_id = 42)
--   Filter: (status = 'PAID'::text)
--   Rows Removed by Filter: 31
--   Heap Blocks: exact=97
--   Buffers: shared hit=101
--   ->  Bitmap Index Scan on idx_orders_customer  (cost=0.00..12.08 rows=130 width=0)
--         (actual time=0.090..0.090 rows=133 loops=1)
--         Index Cond: (customer_id = 42)
-- Planning Time: 0.140 ms
-- Execution Time: 0.980 ms
-- Reading it: the index finds 133 rows, the filter drops 31.
-- A (customer_id, status) index would avoid the filter step.`
            },
            {
              title: "MySQL EXPLAIN (illustrative)",
              src: `EXPLAIN SELECT id, total FROM orders WHERE customer_id = 42 ORDER BY created_at;
-- +----+-------+------+---------------------+------+----------+----------------+
-- | id | table | type | key                 | rows | filtered | Extra          |
-- +----+-------+------+---------------------+------+----------+----------------+
-- |  1 | orders| ref  | idx_orders_customer |  130 |   100.00 | Using filesort |
-- +----+-------+------+---------------------+------+----------+----------------+
-- Fix the filesort with a composite index that matches WHERE + ORDER BY:
CREATE INDEX idx_orders_cust_created ON orders (customer_id, created_at);

EXPLAIN ANALYZE SELECT id, total FROM orders WHERE customer_id = 42 ORDER BY created_at;
-- -> Index lookup on orders using idx_orders_cust_created (customer_id=42)
--      (cost=45.5 rows=130) (actual time=0.05..0.31 rows=130 loops=1)`
            }
          ],
          tips: [
            "A big gap between **estimated and actual rows** (e.g. 10 vs 500,000) is the number one sign of stale or missing statistics or correlated columns.",
            "`EXPLAIN ANALYZE` executes the statement. For UPDATE/DELETE run it inside a transaction and roll back.",
            "Look at the most expensive node by **actual time × loops**, not at the top-line cost."
          ],
          qa: [
            ["How do you investigate a slow query?", "First reproduce it with real parameters, then run `EXPLAIN (ANALYZE, BUFFERS)` (or MySQL `EXPLAIN ANALYZE`). I look for **full scans on big tables**, **estimated vs actual row mismatches**, expensive sorts or temp tables, nested loops with a huge number of loops, and many rows removed by filter. Then I fix the root cause: add or adjust an index, rewrite a non-sargable predicate, refresh statistics, or change the query shape. Finally I re-measure."],
            ["Difference between EXPLAIN and EXPLAIN ANALYZE?", "**EXPLAIN** only shows the chosen plan with **estimated** costs and row counts; the query does not run. **EXPLAIN ANALYZE** actually **executes** it and reports actual rows, time and loops for each node, so you can see where the time goes and where estimates are wrong."],
            ["What is a Bitmap Heap Scan and when is it chosen?", "PostgreSQL first runs a **Bitmap Index Scan** to collect matching row locations into a bitmap, then a **Bitmap Heap Scan** reads those heap pages **in physical order**, each page once. It sits between an index scan (few rows) and a seq scan (most rows). It also lets the planner combine several indexes with BitmapAnd or BitmapOr."],
            ["In MySQL EXPLAIN, what do type = ALL and Extra = Using filesort mean?", "`type = ALL` is a **full table scan**: no usable index for the access. `Using filesort` means MySQL must **sort** the result itself (in memory or on disk) because no index delivers rows in ORDER BY order. Usually a composite index on `(filter columns..., sort column)` fixes both."]
          ]
        },
        {
          id: "joins", t: "Join algorithms: nested loop, hash & merge", level: "adv",
          tldr: "Nested loop for small or indexed lookups, hash join for large unsorted equi-joins, merge join for pre-sorted inputs.",
          points: [
            "**Nested loop join**: for each outer row, look up matching inner rows. Fast when the outer side is small and the **inner join column is indexed**; terrible otherwise (O(n × m)).",
            "**Hash join**: build a hash table on the smaller input's join key, then probe it with each row of the bigger input. O(n + m), equality joins only, needs memory (`work_mem` in PostgreSQL) or spills to disk.",
            "**Merge join**: both inputs sorted on the join key (by indexes or explicit sorts), then merged in one pass. Great for large inputs already in order; supports equality joins (and some ranges).",
            "MySQL supports nested loop (with index lookups) and, since 8.0.18, **hash join**. PostgreSQL supports all three. SQLite uses nested loops only, sometimes with an automatic temporary index or bloom filter.",
            "The planner picks **join order** too; with many tables it uses heuristics (PostgreSQL switches to the genetic optimizer above `geqo_threshold` tables).",
            "Index the **foreign key** columns: they are the inner side of most nested-loop joins."
          ],
          table: {
            head: ["Algorithm", "Best when", "Cost", "Needs"],
            rows: [
              ["Nested loop", "Small outer, indexed inner, LIMIT queries", "O(n × log m) with index", "Index on inner key"],
              ["Hash join", "Large, unsorted, equality join", "O(n + m)", "Memory for the build side"],
              ["Merge join", "Both sides sorted / large", "O(n + m) after sorting", "Sorted inputs"]
            ]
          },
          code: {
            title: "Index on the FK flips the join (SQLite)",
            src: `CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, country TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, total REAL);

-- No index on orders.customer_id: scan orders, look up each customer by PK
EXPLAIN QUERY PLAN
SELECT c.name, o.total FROM customers c JOIN orders o ON o.customer_id = c.id
WHERE c.country = 'IN';

CREATE INDEX idx_orders_customer ON orders(customer_id);
-- Now: filter customers, then seek their orders through the new index
EXPLAIN QUERY PLAN
SELECT c.name, o.total FROM customers c JOIN orders o ON o.customer_id = c.id
WHERE c.country = 'IN';`,
            out: `QUERY PLAN
|--SCAN o
\`--SEARCH c USING INTEGER PRIMARY KEY (rowid=?)
QUERY PLAN
|--SCAN c
\`--SEARCH o USING INDEX idx_orders_customer (customer_id=?)`
          },
          tips: [
            "A nested loop with `loops=200000` on the inner node is the classic sign of an underestimated outer row count.",
            "Hash joins that spill (`Batches: 8` in PostgreSQL) may speed up with more `work_mem` for that session."
          ],
          qa: [
            ["Explain nested loop, hash and merge joins.", "**Nested loop**: for each outer row, find inner matches, ideally with an index. Best for small outer sets. **Hash join**: build a hash table on the smaller side, probe with the larger; best for big unsorted equality joins. **Merge join**: walk two sorted inputs together; best when both are already sorted, e.g. by indexes.\nThe planner picks based on estimated row counts, available indexes, sort order and memory."],
            ["Why might a join suddenly become slow after data growth?", "Usually the planner's **row estimates** are off, so it keeps choosing a **nested loop** that was fine for 100 rows but now runs 1M inner lookups. Or a hash join's build side no longer fits in memory and **spills to disk**. Check `EXPLAIN ANALYZE` for estimate vs actual, refresh statistics, add the missing FK index, or raise work_mem."],
            ["Which side should be the hash table in a hash join?", "The **smaller** input (after filters), because the hash table must fit in memory and building is the costly part. The larger input is streamed through and probed. The planner decides this from estimated row counts, which is another reason good statistics matter."]
          ],
          hood: {
            impl: "Three ways to match rows from two inputs; the planner costs each and picks the cheapest.",
            diagram: `NESTED LOOP              HASH JOIN                 MERGE JOIN
for c in customers:      build: small side         both sorted by key
  seek idx(o.cust_id)    ┌──────────────┐          c: 1 2 4 7 9
  ┌────┐   ┌──────┐      │ hash(cust_id)│          o: 1 1 4 7 7 8
  │ c1 ├──►│ idx  │      │ 1 → [c1]     │          ▲      ▲
  │ c2 ├──►│ seek │      │ 4 → [c4]     │          └─ advance the
  │ c3 ├──►│      │      └──────▲───────┘             smaller key,
  └────┘   └──────┘     probe: │ each o row           emit on equal
  cost ≈ n × log m       cost ≈ n + m, needs RAM    cost ≈ n + m`,
            points: [
              "Nested loop is the only one that can return the first rows instantly, which is why it pairs well with LIMIT.",
              "Hash join needs an equality condition; merge join needs a sortable join key."
            ]
          }
        },
        {
          id: "statistics", t: "Statistics, ANALYZE & the cost-based optimizer", level: "adv",
          tldr: "The optimizer estimates row counts from table statistics; bad stats mean bad plans.",
          points: [
            "A **cost-based optimizer** enumerates plans and estimates their I/O and CPU cost. Its key input is **cardinality estimates**: how many rows each step returns.",
            "**PostgreSQL** keeps per-column stats in `pg_stats`: `null_frac`, `n_distinct`, **most common values** (MCV) with frequencies, a **histogram** of the rest, and `correlation` with physical order.",
            "Stats are refreshed by `ANALYZE` (also run by **autovacuum**). Raise detail with `ALTER TABLE ... ALTER COLUMN ... SET STATISTICS 1000` (default target 100).",
            "The planner assumes columns are **independent**. For correlated columns (city and zip), use `CREATE STATISTICS ... (dependencies, ndistinct, mcv)` in PostgreSQL.",
            "**MySQL**: InnoDB samples index pages for persistent stats; refresh with `ANALYZE TABLE`. MySQL 8.0+ adds **histograms** for non-indexed columns: `ANALYZE TABLE t UPDATE HISTOGRAM ON col`.",
            "**SQLite**: `ANALYZE` fills `sqlite_stat1`; `PRAGMA optimize` runs it when useful.",
            "Prepared statements can use a **generic plan** that ignores the actual parameter value; for skewed data this can be wrong (PostgreSQL `plan_cache_mode`)."
          ],
          code: {
            title: "Inspecting and fixing stats in PostgreSQL (illustrative)",
            src: `-- What the planner believes about a column
SELECT attname, n_distinct, most_common_vals, most_common_freqs, correlation
FROM pg_stats WHERE tablename = 'orders' AND attname = 'status';

-- When were stats last refreshed?
SELECT relname, last_analyze, last_autoanalyze, n_mod_since_analyze
FROM pg_stat_user_tables WHERE relname = 'orders';

ANALYZE orders;                                     -- refresh now
ALTER TABLE orders ALTER COLUMN status SET STATISTICS 500;

-- Tell the planner that city and zip are correlated
CREATE STATISTICS addr_stats (dependencies, ndistinct) ON city, zip FROM addresses;
ANALYZE addresses;

-- MySQL equivalents
-- ANALYZE TABLE orders;
-- ANALYZE TABLE orders UPDATE HISTOGRAM ON status WITH 64 BUCKETS;`
          },
          tips: [
            "After a bulk load or a large delete, run ANALYZE yourself; do not wait for autovacuum.",
            "Avoid optimizer hints as a first fix. They freeze one plan while the data keeps changing. Fix stats, indexes or the query first. (PostgreSQL has no built-in hints; MySQL has `FORCE INDEX` and optimizer hints.)"
          ],
          qa: [
            ["How does the query optimizer choose between a seq scan and an index scan?", "It is **cost-based**. From statistics it estimates how many rows match the predicate and how many pages each plan reads, weighting random I/O (`random_page_cost`) against sequential I/O (`seq_page_cost`) and CPU. If few rows match, the index wins; if a large share matches, the sequential scan is cheaper."],
            ["A query was fast yesterday and slow today with no code change. What do you check?", "Likely a **plan change**. I compare the current `EXPLAIN ANALYZE` with the old plan: **stale statistics** after a big data change, a new parameter value hitting skewed data, a dropped or invalid index, or table/index **bloat**. I also check locks and server load. Fixes: ANALYZE, rebuild or add the index, or adjust the query."],
            ["What are extended statistics and why are they needed?", "By default the planner assumes **column independence** and multiplies selectivities. For correlated columns, like `city = 'Pune' AND state = 'MH'`, that badly underestimates rows. PostgreSQL `CREATE STATISTICS` records **functional dependencies**, multi-column distinct counts and multi-column MCVs, so estimates become realistic."],
            ["What is the problem with generic plans for prepared statements?", "A **generic plan** is built without knowing the parameter value. If data is skewed, a plan that suits a rare value (index scan) can be terrible for a common value (where a seq scan is better), or the reverse. PostgreSQL switches to a generic plan after five executions if it seems no worse; you can force custom plans with `plan_cache_mode = force_custom_plan`."]
          ]
        }
      ]
    },
    {
      g: "Query optimization in practice",
      items: [
        {
          id: "query-checklist", t: "Query optimization checklist", level: "basic",
          tldr: "Fetch less, ask fewer times, and let indexes do the filtering and sorting.",
          points: [
            "**Avoid `SELECT *`**: it moves more data, breaks covering indexes and breaks when columns change. Select only the columns you use.",
            "**Kill N+1 queries**: loading 100 orders and then running one query per order for its customer = 101 round trips. Use a JOIN or one `WHERE id IN (...)` batch (ORM eager loading: `JOIN FETCH`, `select_related`/`prefetch_related`, `include`).",
            "**Filter and aggregate in the database**, not in application memory. Push `WHERE`, `LIMIT`, `COUNT` down.",
            "**Batch writes**: multi-row INSERT, bulk `COPY`/`LOAD DATA`, and one transaction per batch instead of a commit per row.",
            "**Make predicates sargable** and index the WHERE, JOIN and ORDER BY columns of hot queries.",
            "Avoid `COUNT(*)` on huge tables for every page view, `DISTINCT` to hide bad joins, `ORDER BY RAND()`, and correlated subqueries that run per row (rewrite as JOIN or `EXISTS`).",
            "Beyond queries: connection pooling, caching hot reads, read replicas, materialized views or summary tables for heavy reports, and partitioning very large tables."
          ],
          code: [
            {
              title: "N+1 vs one batched query (SQLite)",
              src: `CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, total REAL);
CREATE INDEX idx_orders_customer ON orders(customer_id);
INSERT INTO customers VALUES (1, 'Asha'), (2, 'Ravi'), (3, 'Meera');
INSERT INTO orders VALUES (10, 1, 250), (11, 2, 99.5), (12, 1, 40), (13, 3, 610);

-- N+1: the app loops over orders and runs one of these per row
--   SELECT name FROM customers WHERE id = ?;   (x 4 round trips)

-- One round trip with a JOIN
SELECT o.id AS order_id, c.name, o.total
FROM orders o JOIN customers c ON c.id = o.customer_id
ORDER BY o.id;

-- Or one batched lookup for all ids the app collected
SELECT id, name FROM customers WHERE id IN (1, 2, 3);`,
              out: `order_id  name   total
--------  -----  -----
10        Asha   250.0
11        Ravi   99.5 
12        Asha   40.0 
13        Meera  610.0
id  name 
--  -----
1   Asha 
2   Ravi 
3   Meera`
            },
            {
              title: "Batching writes (illustrative)",
              src: `-- Slow: 10,000 separate statements, each its own transaction (autocommit)
INSERT INTO events (user_id, type) VALUES (1, 'click');
-- ... repeated 10,000 times

-- Fast: one transaction, multi-row inserts in chunks of ~500-1000 rows
BEGIN;
INSERT INTO events (user_id, type) VALUES
  (1, 'click'), (2, 'view'), (3, 'click') /* ... */;
COMMIT;

-- Bulk load: PostgreSQL COPY / MySQL LOAD DATA
COPY events (user_id, type) FROM '/data/events.csv' WITH (FORMAT csv, HEADER);

-- Large deletes in batches to keep locks and replication lag small (MySQL)
DELETE FROM events WHERE created_at < '2025-01-01' LIMIT 5000;  -- repeat until 0 rows`
            }
          ],
          tips: [
            "Turn on SQL logging in development and count queries per request; N+1 shows up as dozens of near-identical statements.",
            "Very long `IN (...)` lists hurt parsing and plan caching; chunk them (e.g. 500–1000 ids) or join against a temp table / array parameter."
          ],
          qa: [
            ["What is the N+1 query problem and how do you fix it?", "You run **1 query** to load a list, then **N more** queries to load a related object for each item, usually from lazy loading in an ORM. It causes N round trips and high latency.\nFix it with a **JOIN** or **eager loading** (`JOIN FETCH`, `select_related`, `include`), or a single batched `WHERE id IN (...)` query (DataLoader pattern)."],
            ["Why is `SELECT *` considered bad practice?", "It reads and sends **columns you do not need** (more I/O and network, large TEXT/JSON values), prevents **covering index** scans, and couples code to the table layout, so adding a column can break things or slow them down. Explicit columns are faster and safer."],
            ["How would you speed up inserting a million rows?", "Use **bulk load** (`COPY` / `LOAD DATA`) or multi-row INSERTs in **large transactions** rather than one commit per row. Consider dropping non-essential indexes and re-creating them after the load, disabling triggers if safe, and running ANALYZE at the end."],
            ["Give quick wins for a slow dashboard query that aggregates millions of rows.", "Check the plan and add a **composite or covering index** matching the filter and grouping. If it is still heavy, precompute: a **materialized view** or **summary table** refreshed on a schedule, or incremental counters. Cache the result for a short TTL. Run reports on a **read replica** so they do not compete with OLTP traffic."]
          ]
        },
        {
          id: "pagination", t: "Pagination: OFFSET vs keyset", level: "mid",
          tldr: "OFFSET reads and discards every skipped row; keyset (seek) pagination jumps straight to the next page via an index.",
          points: [
            "`LIMIT 20 OFFSET 100000` makes the database **produce and throw away 100,000 rows** first. Cost grows linearly with the page number.",
            "OFFSET pages also **drift**: inserts or deletes between requests cause duplicates or skipped rows.",
            "**Keyset (seek / cursor) pagination**: remember the last row's sort key and ask for rows after it: `WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 20`.",
            "Needs a **unique, deterministic sort** (add `id` as a tie-breaker) and an index on exactly those columns. Every page is then an index seek, so page 5,000 is as fast as page 1.",
            "Trade-offs: no “jump to page 37”, and cursors are opaque. Good for infinite scroll, APIs (`next_cursor`) and batch jobs.",
            "Row-value comparison `(a, b) < (x, y)` works in PostgreSQL, MySQL and SQLite. Otherwise expand it: `a < x OR (a = x AND b < y)`."
          ],
          table: {
            head: ["", "OFFSET / LIMIT", "Keyset / cursor"],
            rows: [
              ["Cost of page N", "Grows with N (reads skipped rows)", "Constant (index seek)"],
              ["Jump to arbitrary page", "Yes", "No (next/prev only)"],
              ["Stable under inserts/deletes", "No (duplicates/skips)", "Yes"],
              ["Index needed", "On the ORDER BY columns", "On ORDER BY columns + unique tie-breaker"],
              ["Typical use", "Admin tables, small data", "Feeds, APIs, exports, batch jobs"]
            ]
          },
          code: {
            title: "Keyset pagination (SQLite)",
            src: `CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT, created_at TEXT);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 100)
INSERT INTO posts SELECT i, 'Post ' || i, date('2026-01-01', '+' || (i / 3) || ' days') FROM n;
CREATE INDEX idx_posts_created_id ON posts(created_at, id);

-- Page 1
SELECT id, created_at FROM posts ORDER BY created_at DESC, id DESC LIMIT 3;
-- Page 2 (keyset): pass the last row of page 1 as the cursor
SELECT id, created_at FROM posts
WHERE (created_at, id) < ('2026-02-02', 98)
ORDER BY created_at DESC, id DESC LIMIT 3;
-- Same page with OFFSET: works, but reads and discards the skipped rows
SELECT id, created_at FROM posts ORDER BY created_at DESC, id DESC LIMIT 3 OFFSET 3;

EXPLAIN QUERY PLAN SELECT id, created_at FROM posts
WHERE (created_at, id) < ('2026-02-02', 98) ORDER BY created_at DESC, id DESC LIMIT 3;`,
            out: `id   created_at
---  ----------
100  2026-02-03
99   2026-02-03
98   2026-02-02
id  created_at
--  ----------
97  2026-02-02
96  2026-02-02
95  2026-02-01
id  created_at
--  ----------
97  2026-02-02
96  2026-02-02
95  2026-02-01
QUERY PLAN
\`--SEARCH posts USING COVERING INDEX idx_posts_created_id (created_at<?)`
          },
          tips: [
            "If you must support deep OFFSET pages, use a **deferred join**: paginate a covering index for ids only, then join back for the full rows.",
            "Exact total counts on huge tables are expensive. Show “more results” or an estimate (PostgreSQL `reltuples`) instead."
          ],
          qa: [
            ["Why is OFFSET pagination slow for deep pages?", "The database cannot jump to row 100,000. It must **walk and discard** all skipped rows, even with an index, so page N costs O(N + page size). Deep pages therefore get slower and slower, and concurrent inserts shift rows between pages."],
            ["How does keyset pagination work?", "The client sends the **sort key of the last row** it saw (a cursor). The next query uses `WHERE (created_at, id) < (:last_created, :last_id) ORDER BY created_at DESC, id DESC LIMIT 20`. With an index on `(created_at, id)` that is a single index **seek** plus reading 20 entries, regardless of how deep you are."],
            ["Why include `id` in the keyset sort?", "Because `created_at` is **not unique**. Without a tie-breaker, rows with the same timestamp have no stable order, so a cursor could skip or repeat them. Adding a unique column makes the order total and the cursor exact."]
          ]
        },
        {
          id: "slow-query-log", t: "Finding slow queries: slow log & pg_stat_statements", level: "basic",
          tldr: "Measure first: log queries over a threshold and rank normalized queries by total time.",
          points: [
            "**MySQL slow query log**: `slow_query_log = ON`, `long_query_time = 0.5` (seconds), optional `log_queries_not_using_indexes`. Summarise with `mysqldumpslow` or Percona's `pt-query-digest`.",
            "MySQL **Performance Schema** / `sys` schema: `events_statements_summary_by_digest`, `sys.statements_with_full_table_scans`, `sys.schema_unused_indexes`.",
            "**PostgreSQL**: `log_min_duration_statement = 500ms` logs slow statements; `auto_explain` logs their plans automatically.",
            "**pg_stat_statements** (load via `shared_preload_libraries`) aggregates normalized queries: calls, total and mean time, rows, buffer hits/reads.",
            "Optimise by **total time** (calls × mean), not just the slowest single query. A 5 ms query called 2 million times a day matters more than one 10 s report.",
            "APM tools (Datadog, New Relic, OpenTelemetry traces) tie slow queries back to the endpoint that issued them."
          ],
          code: {
            title: "Enabling and using the slow-query tooling (illustrative)",
            src: `-- MySQL (runtime; persist in my.cnf for restarts)
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 0.5;
SET GLOBAL log_queries_not_using_indexes = 'ON';
-- shell: pt-query-digest /var/lib/mysql/host-slow.log

-- PostgreSQL (postgresql.conf)
-- shared_preload_libraries = 'pg_stat_statements,auto_explain'
-- log_min_duration_statement = 500ms
-- auto_explain.log_min_duration = 500ms
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

SELECT query, calls,
       round(total_exec_time::numeric, 0) AS total_ms,
       round(mean_exec_time::numeric, 2)  AS mean_ms,
       rows
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 10;`
          },
          tips: [
            "Setting `long_query_time = 0` logs everything; useful briefly for a full picture, but it generates a lot of I/O.",
            "Reset stats (`pg_stat_statements_reset()`) after deploying a fix so you can measure the effect cleanly."
          ],
          qa: [
            ["How do you find which queries to optimise in production?", "Turn on the **slow query log** (MySQL) or `log_min_duration_statement` (PostgreSQL) and use **pg_stat_statements** / Performance Schema digests to rank normalized queries by **total time**, calls and rows. Then take the top offenders, run `EXPLAIN ANALYZE` with realistic parameters, and fix them one by one."],
            ["What is pg_stat_statements?", "A PostgreSQL extension that **groups queries by normalized text** (constants replaced with `$1`) and tracks calls, total/mean/max execution time, rows and buffer usage. It is the standard way to find the queries that consume the most database time. It must be loaded through `shared_preload_libraries`."],
            ["Should you optimise the slowest query or the most frequent one?", "Rank by **total time** = frequency × average duration. A small saving on a query that runs millions of times often beats making one nightly report faster. Also consider latency-critical paths (checkout, login) even if their total is smaller."]
          ]
        },
        {
          id: "index-maintenance", t: "Too many indexes, bloat & index maintenance", level: "adv",
          tldr: "Every index taxes writes; drop unused or duplicate ones, build new ones online, and rebuild bloated ones.",
          points: [
            "**Too many indexes**: slower INSERT/UPDATE/DELETE, more WAL and replication traffic, more memory pressure, longer backups, fewer HOT updates in PostgreSQL, and more choices for the planner to get wrong.",
            "Find **unused** indexes: PostgreSQL `pg_stat_user_indexes.idx_scan = 0` (check every replica too); MySQL `sys.schema_unused_indexes`. Find **duplicates/redundant** ones: `(a)` next to `(a, b)`, or MySQL `sys.schema_redundant_indexes`.",
            "Test a drop safely: MySQL 8.0 **invisible indexes** (`ALTER TABLE t ALTER INDEX i INVISIBLE`) keep the index maintained but hide it from the optimizer.",
            "**Bloat (PostgreSQL)**: MVCC leaves dead tuples; VACUUM marks space reusable but rarely shrinks files. Indexes on heavily updated columns grow and get sparse. Fix with `REINDEX INDEX CONCURRENTLY` (PG 12+) or `pg_repack`.",
            "**Fragmentation (InnoDB)**: random inserts and deletes leave half-empty pages. `OPTIMIZE TABLE` (or `ALTER TABLE ... ENGINE=InnoDB`) rebuilds the table and its indexes.",
            "**Building indexes on live tables**: plain `CREATE INDEX` in PostgreSQL blocks writes. Use `CREATE INDEX CONCURRENTLY`; if it fails it leaves an **INVALID** index to drop and retry. MySQL InnoDB builds most secondary indexes with online DDL (`ALGORITHM=INPLACE, LOCK=NONE`)."
          ],
          code: {
            title: "Housekeeping queries (illustrative)",
            src: `-- PostgreSQL: indexes never used since stats reset, biggest first
SELECT s.relname AS table_name, s.indexrelname AS index_name, s.idx_scan,
       pg_size_pretty(pg_relation_size(s.indexrelid)) AS size
FROM pg_stat_user_indexes s
JOIN pg_index i ON i.indexrelid = s.indexrelid
WHERE s.idx_scan = 0 AND NOT i.indisunique
ORDER BY pg_relation_size(s.indexrelid) DESC;

-- Build and rebuild without blocking writes
CREATE INDEX CONCURRENTLY idx_orders_status_created ON orders (status, created_at);
REINDEX INDEX CONCURRENTLY idx_orders_status_created;
DROP INDEX CONCURRENTLY IF EXISTS idx_orders_status;

-- MySQL 8.0+: hide an index before dropping it
ALTER TABLE orders ALTER INDEX idx_orders_status INVISIBLE;
SELECT * FROM sys.schema_unused_indexes WHERE object_schema = 'shop';
ALTER TABLE orders ADD INDEX idx_cust_created (customer_id, created_at),
  ALGORITHM = INPLACE, LOCK = NONE;`
          },
          tips: [
            "Never drop an index that backs a PRIMARY KEY, UNIQUE constraint or FK lookup just because `idx_scan` is low; it still enforces correctness.",
            "Index usage counters are per server. An index unused on the primary may be critical for reports on a replica.",
            "`CREATE INDEX CONCURRENTLY` cannot run inside a transaction block, which matters for migration tools that wrap every migration in one."
          ],
          qa: [
            ["Can having too many indexes hurt performance? How?", "Yes. Every write must update **every index**, so inserts and updates get slower and generate more WAL/redo and replication traffic. Indexes use disk and **buffer pool memory**, pushing out hot data. In PostgreSQL, indexing a frequently updated column blocks **HOT updates**. The planner also has more options to misjudge. I periodically drop unused and redundant indexes."],
            ["What is index bloat and how do you fix it?", "In PostgreSQL, updates and deletes leave **dead index entries**. Vacuum makes the space reusable, but pages can stay mostly empty, so the index is much bigger than its live data and scans read more pages. Prevent it with healthy autovacuum. Fix it with `REINDEX INDEX CONCURRENTLY` or `pg_repack`, which rebuild a compact index without long locks."],
            ["How do you add an index to a 500 GB table in production without downtime?", "In PostgreSQL use `CREATE INDEX CONCURRENTLY`: it takes longer and scans the table twice, but does not block writes. Check afterwards that it is not INVALID. In MySQL use **online DDL** (`ALGORITHM=INPLACE, LOCK=NONE`) or tools like `gh-ost`/`pt-online-schema-change`. Run it off-peak, watch replication lag and disk space, and test on a staging copy first."],
            ["How do you safely remove an index you think is unused?", "Check **usage stats on all nodes** (primary and replicas) over a full business cycle, and make sure it does not back a constraint. In MySQL make it **INVISIBLE** first and watch for regressions, then drop it. In PostgreSQL, drop it with `DROP INDEX CONCURRENTLY`, keeping the CREATE statement ready to restore it."]
          ]
        },
        {
          id: "lsm-vs-btree", t: "LSM trees vs B-trees", level: "adv",
          tldr: "B-trees update pages in place and favour reads; LSM trees append and compact, favouring heavy writes.",
          points: [
            "**LSM tree (Log-Structured Merge)**: writes go to a WAL and an in-memory sorted **memtable**. When full, it is flushed as an immutable sorted file (**SSTable**). Background **compaction** merges files and drops overwritten or deleted keys.",
            "Reads check the memtable, then SSTables from newest to oldest. **Bloom filters** skip files that cannot contain the key, and sparse indexes locate blocks inside a file.",
            "Used by **RocksDB, LevelDB, Cassandra, ScyllaDB, HBase**, and MyRocks (MySQL); also inside many NewSQL systems (CockroachDB's Pebble, TiKV).",
            "**B-tree**: one copy of each key, updated in place. Predictable reads and range scans; random small writes rewrite whole pages (write amplification) and cause splits.",
            "Trade-off in three words: **write, read and space amplification**. LSM = cheap sequential writes, but reads may touch several files, and compaction uses CPU/disk in the background. Leveled compaction favours reads, size-tiered favours writes.",
            "Deletes in LSM are **tombstones**; they only disappear after compaction, and many tombstones slow reads (a known Cassandra issue)."
          ],
          table: {
            head: ["", "B-tree (InnoDB, PostgreSQL)", "LSM tree (RocksDB, Cassandra)"],
            rows: [
              ["Write path", "Find page, update in place", "Append to WAL + memtable, flush sequentially"],
              ["Write throughput", "Good; random I/O", "Very high; sequential I/O"],
              ["Point reads", "One tree walk", "Memtable + several SSTables (bloom filters help)"],
              ["Range scans", "Excellent (linked leaves)", "Good; merge across files"],
              ["Background work", "Vacuum / page splits", "Compaction (CPU + I/O spikes)"],
              ["Best for", "Read-heavy OLTP, mixed workloads", "Write-heavy: logs, metrics, time series, feeds"]
            ]
          },
          tips: [
            "Secondary indexes on LSM stores are expensive or limited (Cassandra secondary indexes are generally discouraged); you model tables per query instead.",
            "Compaction can cause latency spikes. Tune it, and leave disk headroom because compaction temporarily needs extra space."
          ],
          qa: [
            ["What is an LSM tree and why is it good for writes?", "An **LSM tree** buffers writes in an in-memory sorted **memtable** (plus a WAL for durability) and flushes it as an immutable sorted **SSTable**. All disk writes are **sequential appends**, never in-place page updates, so write throughput is very high. Background **compaction** merges SSTables and removes old versions."],
            ["Compare B-trees and LSM trees.", "**B-trees** update data in place in fixed pages. They give fast, predictable reads and range scans, but random writes and page splits. **LSM trees** turn writes into sequential appends and compaction, so they handle far more writes, but reads may check several files (helped by bloom filters) and compaction costs background I/O. Choose B-trees for read-heavy OLTP and LSM for write-heavy logs, metrics and time series."],
            ["What are bloom filters used for in LSM storage?", "Each SSTable keeps a **bloom filter** of its keys. Before reading a file for a point lookup, the engine asks the filter. “Definitely not here” skips the file with no disk I/O; “maybe” means read it. That keeps point reads fast even with many SSTables. False positives are possible, false negatives are not."]
          ],
          hood: {
            impl: "Writes land in memory, flush as sorted immutable files, and compaction keeps the number of files under control.",
            diagram: `  write(k,v)
     │
     ▼
┌──────────┐   ┌───────────────────┐
│   WAL    │   │ memtable (sorted, │  in memory
│ (append) │   │ e.g. skiplist)    │
└──────────┘   └─────────┬─────────┘
                         │ flush when full
                         ▼
L0  ┌──────┐ ┌──────┐ ┌──────┐   immutable SSTables
    │ SST  │ │ SST  │ │ SST  │   (+ bloom filter each)
    └──┬───┘ └──┬───┘ └──┬───┘
       └────────┼────────┘  compaction: merge-sort,
                ▼           drop old versions/tombstones
L1  ┌──────────────────────────┐
    │ larger sorted run (SSTs) │
    └──────────────────────────┘
read(k): memtable → L0 (newest first) → L1 → ...`,
            points: [
              "The newest version of a key wins, so reads search from newest to oldest and stop at the first hit.",
              "Compaction trades background I/O for fewer files to check on reads and reclaimed space."
            ]
          }
        }
      ]
    }
  ]
});
