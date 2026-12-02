/* Dev Recall — MySQL interview cheat sheet.
   Sources consulted: MySQL Reference Manual (8.0 / 8.4 / 9.x, InnoDB, replication, optimizer chapters),
   MySQL release notes and endoflife.date for the release model, Percona XtraBackup docs, vitess.io docs,
   lefred.be notes on 8.4 defaults, and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. MySQL is not installed where checks run, so MySQL-only SQL is shown without
   `out`. Every snippet with `out` is portable SQL executed in SQLite by tools/check.mjs and must print
   exactly that output. */
DR.register({
  id: "mysql",
  module: "databases",
  title: "MySQL",
  sub: "InnoDB internals, MVCC & locking, EXPLAIN, replication, backups and scaling",
  lang: "sql",
  intro: "MySQL rounds go past plain SQL. Interviewers check that you know **how InnoDB stores and protects data**: the clustered primary key, the buffer pool, redo and undo logs, MVCC and next-key locks. Then they move to operations: reading `EXPLAIN`, fixing slow queries, replication lag, backups and sharding. Read the 15-minute revision first, then use **Quiz** mode and answer out loud. MySQL-only snippets are illustrative; snippets with output are portable SQL run in SQLite.",
  quick: [
    "Layers: **connection layer** (thread per connection, auth) → **SQL layer** (parser, optimizer, executor, binlog) → **storage engine API** → engine (InnoDB by default).",
    "**InnoDB** = transactions, row locks, MVCC, crash recovery, foreign keys. **MyISAM** = table locks, no transactions, no crash safety. Use InnoDB.",
    "InnoDB tables **are** a B+tree on the primary key (the **clustered index**). Leaf pages hold the full row. Pages are 16 KB by default.",
    "**Secondary indexes store the PK value**, not a row pointer. A non-covering lookup does two B+tree searches. Keep the PK short.",
    "Prefer a short, increasing PK (`BIGINT AUTO_INCREMENT` or time-ordered UUID in `BINARY(16)`). Random UUIDv4 keys cause **page splits**, fragmentation and cache misses.",
    "**Buffer pool** caches data and index pages in RAM (LRU with young/old sublists). Size it to roughly 50–75% of RAM on a dedicated server.",
    "**Redo log** = write-ahead log for durability (replayed after a crash). **Undo log** = old row versions for rollback and MVCC. **Doublewrite** protects against torn pages.",
    "Default isolation is **REPEATABLE READ**. Plain `SELECT` reads a snapshot (read view); `FOR UPDATE`/`UPDATE`/`DELETE` read the **latest** rows and take locks.",
    "RR uses **next-key locks** (record + gap before it) on locking reads to block phantoms. `READ COMMITTED` mostly drops gap locks.",
    "Deadlocks are detected automatically; InnoDB rolls back the cheaper transaction (error 1213). Read `SHOW ENGINE INNODB STATUS` → LATEST DETECTED DEADLOCK, then retry in the app.",
    "`EXPLAIN` `type` from best to worst: `const` → `eq_ref` → `ref` → `range` → `index` → `ALL`. Watch `Extra`: `Using index` good; `Using filesort`, `Using temporary` need a look.",
    "Composite indexes follow the **leftmost prefix** rule. Put equality columns first, then the range or sort column. A range stops later columns from being used for seeking.",
    "Use `utf8mb4` (real UTF-8, emoji). `utf8` is an alias for 3-byte `utf8mb3`. `TIMESTAMP` is stored as UTC and ends in 2038; `DATETIME` has no time zone and runs to 9999.",
    "Replication ships the **binlog** (ROW format by default) from source to replicas. Async by default; **semi-sync** waits for one replica ACK; **GTIDs** make failover simple.",
    "Backups: `mysqldump --single-transaction` (logical, small DBs), **XtraBackup** or MySQL Enterprise Backup (physical, hot). PITR = full backup + replay binlogs up to the bad event.",
    "Versions (Dec 2026): **8.0 reached EOL in April 2026**. LTS lines are **8.4** and **9.7**. Innovation releases now use calendar versions (**26.7**, **26.10**)."
  ],
  groups: [
    {
      g: "Architecture & versions",
      items: [
        {
          id: "architecture", t: "MySQL server architecture", level: "basic",
          tldr: "A shared SQL layer parses and plans queries, then talks to pluggable storage engines through the handler API.",
          points: [
            "**Connection layer**: accepts TCP (port 3306) or socket connections, does authentication and TLS, and gives each connection its own thread. `thread_cache_size` reuses threads; `max_connections` defaults to 151.",
            "**SQL layer**: the **parser** builds a parse tree, the **resolver** checks names and privileges, the **cost-based optimizer** picks join order and indexes, and the **executor** runs the plan.",
            "The SQL layer also owns the **binary log** (binlog), so replication works the same for any engine.",
            "**Storage engine API** (the handler interface): calls like 'open table', 'read next row by index', 'write row'. InnoDB implements it; so do MyISAM, MEMORY, CSV and others.",
            "Engines are chosen per table (`ENGINE=InnoDB`). Since 8.0 the **data dictionary** itself is stored in InnoDB tables, so DDL is atomic and crash-safe.",
            "The old **query cache** was removed in MySQL 8.0. It scaled badly because any write to a table cleared all cached results for that table."
          ],
          code: {
            title: "Seeing the layers from SQL",
            src: `-- connection layer: who is connected and what are they doing
SHOW PROCESSLIST;
SELECT * FROM performance_schema.threads WHERE TYPE = 'FOREGROUND' LIMIT 5;

-- storage engines available and the default one
SHOW ENGINES;
SELECT @@default_storage_engine;      -- InnoDB

-- optimizer: the plan, and the plan with real timings (8.0.18+)
EXPLAIN FORMAT=TREE SELECT * FROM orders WHERE customer_id = 7;
EXPLAIN ANALYZE    SELECT * FROM orders WHERE customer_id = 7;`
          },
          tips: [
            "With hundreds of short-lived connections, the problem is usually thread churn. Use a **connection pool** in the app or a proxy such as **ProxySQL** or **MySQL Router**.",
            "A thread pool exists in MySQL Enterprise and Percona Server; Community MySQL is thread-per-connection."
          ],
          qa: [
            ["Walk me through what happens when MySQL runs a SELECT.", "The **connection thread** receives the query. The **parser** turns it into a tree, the resolver checks tables, columns and privileges, and the **optimizer** uses statistics to choose indexes and join order. The **executor** then calls the **storage engine API** (for example 'read next row from this index') and InnoDB serves the rows from the buffer pool or disk. Rows are sent back to the client."],
            ["What is a storage engine and why is MySQL designed that way?", "A **storage engine** is the component that actually stores, reads and locks rows. MySQL splits the SQL layer from storage through the **handler API**, so engines can be swapped per table. In practice almost everyone uses **InnoDB**; other engines are for special cases."]
          ],
          hood: {
            impl: "One `mysqld` process; each client gets a thread that walks the query through the SQL layer and calls the engine via the handler interface.",
            diagram: `  client (app, mysql CLI, JDBC driver)
             │  TCP 3306 · TLS · auth
┌────────────▼─────────────────────────────────┐
│ Connection layer: thread per connection,     │
│ thread cache, auth plugins                   │
├──────────────────────────────────────────────┤
│ SQL layer: parser → resolver → optimizer     │
│ → executor     (+ binlog, data dictionary)   │
├──────────────────────────────────────────────┤
│ Storage engine API (handler interface)       │
├───────────────┬──────────────┬───────────────┤
│ InnoDB        │ MyISAM       │ MEMORY, CSV … │
└───────┬───────┴──────────────┴───────────────┘
        ▼
  .ibd tablespaces · redo log · undo · binlog`,
            points: [
              "The binlog is written by the server, not InnoDB. Keeping them consistent needs an internal **two-phase commit** (covered in the redo/undo section).",
              "Each engine reports costs and statistics back to the optimizer, which is why `ANALYZE TABLE` can change plans."
            ]
          }
        },
        {
          id: "engines", t: "InnoDB vs MyISAM (and other engines)", level: "basic",
          tldr: "InnoDB is the default and right choice: ACID, row locks, MVCC and crash recovery. MyISAM is legacy.",
          points: [
            "**InnoDB**: transactions, **row-level locking**, MVCC, foreign keys, crash recovery via redo log, clustered PK.",
            "**MyISAM**: **table-level locks**, no transactions, no foreign keys, can corrupt on crash and needs `REPAIR TABLE`. Data (`.MYD`) and indexes (`.MYI`) are separate files; indexes point to row offsets.",
            "MyISAM stores the exact row count, so `SELECT COUNT(*) FROM t` (no `WHERE`) is instant. InnoDB must count rows because each transaction may see a different count.",
            "**MEMORY**: tables in RAM, lost on restart, table locks. **CSV**, **ARCHIVE**, **BLACKHOLE**, **FEDERATED** are niche.",
            "Since 8.0, InnoDB also handles full-text and spatial indexes, so MyISAM has no real advantage left."
          ],
          table: {
            title: "InnoDB vs MyISAM",
            head: ["Feature", "InnoDB", "MyISAM"],
            rows: [
              ["Transactions / rollback", "Yes (ACID)", "No"],
              ["Locking", "Row-level + MVCC", "Table-level"],
              ["Crash recovery", "Automatic (redo log)", "Manual repair, may lose data"],
              ["Foreign keys", "Yes", "No"],
              ["Primary key storage", "Clustered (rows inside PK B+tree)", "Heap file + separate indexes"],
              ["COUNT(*) without WHERE", "Scans an index", "Instant (stored count)"],
              ["Use today", "Default for everything", "Legacy only"]
            ]
          },
          code: {
            title: "Checking and converting engines",
            src: `-- which tables still use a non-InnoDB engine?
SELECT table_schema, table_name, engine
FROM information_schema.tables
WHERE engine <> 'InnoDB'
  AND table_schema NOT IN ('mysql','information_schema','performance_schema','sys');

-- convert (rebuilds the table; use an online tool on big tables)
ALTER TABLE legacy_logs ENGINE = InnoDB;`
          },
          tips: [
            "For a fast approximate count on InnoDB, read `information_schema.tables.table_rows` (an estimate) or keep a counter table.",
            "Converting a large MyISAM table copies all data; plan for disk space and time."
          ],
          qa: [
            ["Difference between InnoDB and MyISAM?", "**InnoDB** is transactional: ACID, row-level locks, MVCC, foreign keys and automatic crash recovery, with rows stored in the primary key B+tree. **MyISAM** has table-level locks, no transactions or FKs, and can be corrupted by a crash. InnoDB is the default since 5.5 and the right choice for nearly everything."],
            ["Why is COUNT(*) slower on InnoDB than MyISAM?", "Because of **MVCC**: two transactions can legitimately see different row counts, so InnoDB cannot keep one stored number. It scans the smallest available index. MyISAM has no transactions, so it stores an exact count. Use estimates or counter tables when you need speed."]
          ]
        },
        {
          id: "versions", t: "Versions, release model & what's new", level: "basic",
          tldr: "8.0 is end-of-life (April 2026). Run an LTS (8.4 or 9.7); Innovation releases move fast and are supported only until the next one.",
          points: [
            "Since 2023 MySQL has two tracks: **LTS** releases (long support, only fixes) and **Innovation** releases (new features roughly every quarter, short support).",
            "**8.0** (GA April 2018) brought the transactional data dictionary, atomic DDL, **CTEs and window functions**, roles, invisible and descending indexes, histograms, `SKIP LOCKED`/`NOWAIT`, instant `ADD COLUMN`, hash join and `EXPLAIN ANALYZE`. It reached **end of life in April 2026**.",
            "**8.4 LTS** (April 2024): `mysql_native_password` disabled by default, old 'master/slave' syntax removed (`SHOW BINARY LOG STATUS`, `CHANGE REPLICATION SOURCE TO`), and new InnoDB defaults (for example adaptive hash index and change buffering off).",
            "**9.x Innovation** (9.0–9.6): `VECTOR` data type, `mysql_native_password` removed, JavaScript stored programs (Enterprise). **9.7** (April 2026) is the next **LTS**.",
            "From July 2026 versions are **calendar-based** (`YY.M`): **26.7** and **26.10** are Innovation releases.",
            "Default auth plugin since 8.0 is `caching_sha2_password`; default charset is `utf8mb4` with collation `utf8mb4_0900_ai_ci`."
          ],
          table: {
            title: "Release lines (checked Dec 2026)",
            head: ["Version", "Type", "Released", "Status"],
            rows: [
              ["8.0", "LTS-style GA", "Apr 2018", "End of life Apr 2026"],
              ["8.4", "LTS", "Apr 2024", "Supported (EOL Apr 2032)"],
              ["9.0 – 9.6", "Innovation", "2024 – 2026", "Ended (each lived ~1 quarter)"],
              ["9.7", "LTS", "Apr 2026", "Supported (EOL Apr 2034)"],
              ["26.7, 26.10", "Innovation (calendar versions)", "Jul / Oct 2026", "26.10 current"]
            ]
          },
          code: {
            title: "Modern SQL from 8.0: CTE + window function (portable, runs in SQLite)",
            src: `CREATE TABLE salaries (emp TEXT, dept TEXT, salary INT);
INSERT INTO salaries VALUES
  ('Asha','eng',150),('Ben','eng',130),('Chen','eng',130),
  ('Dia','ops',90),('Eli','ops',110),('Fay','sales',95);
WITH ranked AS (
  SELECT emp, dept, salary,
         DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS rnk
  FROM salaries
)
SELECT dept, emp, salary, rnk FROM ranked WHERE rnk <= 2 ORDER BY dept, rnk, emp;`,
            out: `dept   emp   salary  rnk
-----  ----  ------  ---
eng    Asha  150     1  
eng    Ben   130     2  
eng    Chen  130     2  
ops    Eli   110     1  
ops    Dia   90      2  
sales  Fay   95      1`
          },
          tips: [
            "Upgrading from 8.0? Go to **8.4 LTS** first; older apps using `mysql_native_password` need their users moved to `caching_sha2_password`.",
            "Don't run Innovation releases in production unless you can upgrade every quarter."
          ],
          qa: [
            ["What is the difference between MySQL LTS and Innovation releases?", "**LTS** releases get years of bug and security fixes and no behaviour changes, so they suit production. **Innovation** releases add features about every three months and are supported only until the next one. 8.4 and 9.7 are LTS; 9.0–9.6 and 26.x are Innovation."],
            ["What were the biggest changes in MySQL 8.0?", "A transactional **data dictionary** (atomic DDL), **CTEs and window functions**, roles, invisible and descending indexes, **histograms**, `SKIP LOCKED`/`NOWAIT`, instant `ADD COLUMN`, hash joins, `EXPLAIN ANALYZE`, `utf8mb4` by default and `caching_sha2_password` auth. The query cache was removed."],
            ["Your company still runs MySQL 8.0. What do you recommend?", "8.0 is **end of life since April 2026**, so it no longer gets security fixes. Plan an upgrade to **8.4 LTS** (or straight to 9.7 LTS after testing). Run the upgrade checker in MySQL Shell, fix auth plugins and removed syntax, test on a replica, then promote it."]
          ]
        }
      ]
    },
    {
      g: "InnoDB internals",
      items: [
        {
          id: "clustered-index", t: "Clustered index & secondary indexes", level: "mid",
          tldr: "An InnoDB table is a B+tree ordered by primary key; every secondary index leaf stores the PK to find the row.",
          points: [
            "The **clustered index** is the table: leaf pages hold whole rows, sorted by PK. A PK lookup or PK range scan is very fast.",
            "If you define no PK, InnoDB uses the first `NOT NULL UNIQUE` index; otherwise it adds a hidden 6-byte `DB_ROW_ID`. Since 8.0.30 `sql_generate_invisible_primary_key` can add an invisible `my_row_id` column instead.",
            "A **secondary index** leaf stores (indexed columns + **PK value**). Reading other columns means a second search in the clustered index (a 'bookmark lookup').",
            "A **covering index** contains every column the query needs, so the second lookup is skipped. `EXPLAIN` shows `Using index`.",
            "Because the PK is copied into every secondary index, a **wide PK** (long strings, composite keys) makes all indexes bigger.",
            "Pages are **16 KB** by default (`innodb_page_size`). Rows that don't fit put long `TEXT`/`BLOB`/`JSON` values in overflow pages."
          ],
          code: {
            title: "Covering index vs bookmark lookup",
            src: `CREATE TABLE users (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(255) NOT NULL,
  name       VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY uk_email (email)
) ENGINE = InnoDB;

-- uses uk_email, then looks up the row by id to get name and created_at
SELECT name, created_at FROM users WHERE email = 'bob@x.io';

-- covered: uk_email leaf already has (email, id)  →  Extra: Using index
SELECT id FROM users WHERE email = 'bob@x.io';`
          },
          tips: [
            "You don't need to add the PK to a secondary index; it is already there. An index on `(status)` effectively behaves like `(status, id)`.",
            "Updating a PK value moves the row and updates every secondary index. Treat PKs as immutable."
          ],
          qa: [
            ["What is a clustered index in InnoDB?", "The **clustered index** is the primary key B+tree, and its leaf pages hold the full rows. So the table is physically ordered by PK and there is only one clustered index per table. PK lookups and range scans by PK need just one tree search."],
            ["Why do InnoDB secondary indexes store the primary key instead of a row pointer?", "Rows move when pages split or merge. If secondary indexes stored physical addresses, every move would update all of them. Storing the **PK value** keeps secondary indexes stable. The cost is a second lookup and that a big PK makes every index bigger."],
            ["What is a covering index and how do you spot it?", "An index that contains **all the columns a query reads**, so InnoDB answers from the index without touching the clustered index. `EXPLAIN` shows `Using index` in `Extra`. Remember the PK is implicitly part of every secondary index."],
            ["What happens if a table has no primary key?", "InnoDB picks the first **NOT NULL UNIQUE** index as the clustered key. If none exists it adds a hidden 6-byte row id that you can't use in queries. That hurts replication (row events can't find rows quickly) and tooling, so always define a PK."]
          ],
          hood: {
            impl: "Both indexes are B+trees of 16 KB pages; only the clustered index leaves hold full rows.",
            diagram: `PRIMARY (clustered, ordered by id)
              ┌───────┬─────────┬───────┐
              │  <100 │ 100–199 │ 200+  │   internal page: key ranges
              └───┬───┴────┬────┴───┬───┘
     ┌────────────┘        │        └──────┐
┌────▼─────────┐  ┌────────▼─────┐  ┌──────▼───────┐
│ id 1–99      │◄►│ id 100–199   │◄►│ id 200–…     │  leaves:
│ full rows    │  │ full rows    │  │ full rows    │  whole row
└──────────────┘  └──────────────┘  └──────────────┘

uk_email (secondary) leaves: ('ann@x.io', 42) ('bob@x.io', 7) …

WHERE email = 'bob@x.io' → uk_email gives id 7 → PRIMARY finds row 7`,
            points: [
              "Leaf pages are linked in both directions, so range scans just walk sideways.",
              "A B+tree of 16 KB pages is usually 3–4 levels deep even for hundreds of millions of rows, and the upper levels stay in the buffer pool."
            ]
          }
        },
        {
          id: "pk-choice", t: "Choosing a primary key: auto-increment vs UUID", level: "mid",
          tldr: "Short, increasing keys append to the right edge of the B+tree; random UUIDs insert everywhere and cause page splits.",
          points: [
            "With `AUTO_INCREMENT`, new rows go to the **last leaf page**. Pages fill up nearly full and the hot page stays in memory.",
            "Random **UUIDv4** keys land in random pages. Full pages must **split** (half the rows move to a new page), pages end up about half full, and inserts need random disk reads once data exceeds the buffer pool.",
            "Storing a UUID as `CHAR(36)` takes 36+ bytes and is copied into every secondary index. Use `BINARY(16)` with `UUID_TO_BIN()`.",
            "`UUID_TO_BIN(uuid, 1)` swaps the time parts of a **version-1** UUID so values become roughly increasing. **UUIDv7** (time-ordered) gives the same benefit and can be generated in the app.",
            "Auto-increment drawbacks: IDs are guessable, and they need coordination across shards. Common fixes: expose a separate public ID, or use time-ordered IDs (UUIDv7, Snowflake-style).",
            "`innodb_autoinc_lock_mode = 2` (default since 8.0) allows concurrent inserts; IDs can have **gaps** after rollbacks or failed inserts. Never rely on IDs being gap-free."
          ],
          table: {
            title: "PK options",
            head: ["Key type", "Size", "Insert pattern", "Notes"],
            rows: [
              ["INT / BIGINT AUTO_INCREMENT", "4 / 8 bytes", "Append to the right", "Best locality; guessable; single-writer counter"],
              ["UUIDv4 as CHAR(36)", "36+ bytes", "Random", "Worst: page splits and fat secondary indexes"],
              ["UUIDv4 as BINARY(16)", "16 bytes", "Random", "Smaller, but still random"],
              ["UUIDv1 via UUID_TO_BIN(u, 1) / UUIDv7", "16 bytes", "Mostly increasing", "Globally unique and index friendly"],
              ["Natural / composite key", "Varies", "Depends", "Fine if short and immutable; copied into every index"]
            ]
          },
          code: {
            title: "UUID stored compactly and time-ordered",
            src: `CREATE TABLE orders (
  id          BINARY(16) PRIMARY KEY,
  customer_id BIGINT NOT NULL,
  total_cents BIGINT NOT NULL,
  KEY idx_customer (customer_id)
);

INSERT INTO orders VALUES (UUID_TO_BIN(UUID(), 1), 42, 1999);   -- swap_flag = 1

SELECT BIN_TO_UUID(id, 1) AS id, total_cents FROM orders;        -- same flag to read`
          },
          tips: [
            "`UUID()` in MySQL returns a version-1 UUID. The swap flag only helps for v1, not for random v4 values made by the app.",
            "If the app already uses UUIDv4, a common fix is an `AUTO_INCREMENT` PK plus a `UNIQUE` UUID column for external use."
          ],
          qa: [
            ["Why is a random UUID a bad primary key in InnoDB?", "The table is clustered by PK, so random keys insert into **random leaf pages**. That causes frequent **page splits**, half-empty pages and random I/O once the table is bigger than the buffer pool. It is also 16–36 bytes copied into every secondary index. Insert speed can drop sharply as the table grows."],
            ["How would you use UUIDs and still get good insert performance?", "Use a **time-ordered** UUID (UUIDv7, or `UUID_TO_BIN(UUID(), 1)` for MySQL's v1 UUIDs) stored as **BINARY(16)**. New keys are then roughly increasing, so inserts go to the right edge like auto-increment. Or keep a BIGINT PK internally and a UUID column for the outside world."],
            ["Can AUTO_INCREMENT values have gaps? Why?", "Yes. Values are handed out before the insert finishes, and they are **not returned** on rollback, failed inserts or `INSERT IGNORE` duplicates. Bulk inserts may also reserve ranges. IDs are unique and increasing, not consecutive."]
          ]
        },
        {
          id: "buffer-pool", t: "Buffer pool, change buffer & adaptive hash index", level: "mid",
          tldr: "The buffer pool caches pages in RAM; the change buffer delays secondary index updates; the AHI adds hash lookups over hot B+tree pages.",
          points: [
            "The **buffer pool** caches data and index pages. Reads hit RAM when possible; writes change pages in RAM (making them **dirty**) and background **page cleaners** flush them later.",
            "It uses an LRU with a **midpoint**: new pages enter the 'old' sublist (about 3/8, `innodb_old_blocks_pct = 37`) and move to 'young' only if read again. This stops one big table scan from evicting the hot set.",
            "Size with `innodb_buffer_pool_size` (resizable online). On a dedicated DB host, 50–75% of RAM is typical; `innodb_dedicated_server = ON` sizes it automatically.",
            "The **change buffer** records changes to **non-unique secondary index** pages that aren't in memory and merges them later, saving random reads. Unique indexes can't use it because they must check for duplicates right away.",
            "The **adaptive hash index (AHI)** builds an in-memory hash over frequently searched B+tree pages, so some lookups skip the tree walk. It can become a contention point on write-heavy loads.",
            "In **8.4 LTS** both `innodb_adaptive_hash_index` and `innodb_change_buffering` default to **off**; on 8.0 they were on."
          ],
          table: {
            title: "In-memory InnoDB structures",
            head: ["Structure", "What it holds", "Main setting"],
            rows: [
              ["Buffer pool", "Data and index pages (16 KB)", "innodb_buffer_pool_size"],
              ["Change buffer", "Pending changes to non-unique secondary index pages", "innodb_change_buffering"],
              ["Adaptive hash index", "Hash over hot index pages", "innodb_adaptive_hash_index"],
              ["Log buffer", "Redo records before they are written to disk", "innodb_log_buffer_size"]
            ]
          },
          code: {
            title: "Is the buffer pool big enough?",
            src: `SHOW VARIABLES LIKE 'innodb_buffer_pool_size';

-- reads = misses that went to disk; read_requests = logical reads
SHOW GLOBAL STATUS
WHERE Variable_name IN ('Innodb_buffer_pool_reads', 'Innodb_buffer_pool_read_requests',
                        'Innodb_buffer_pool_pages_dirty', 'Innodb_buffer_pool_pages_free');

-- resize online (rounded to chunk size × instances)
SET GLOBAL innodb_buffer_pool_size = 24 * 1024 * 1024 * 1024;`
          },
          tips: [
            "A hit ratio near 99% is normal for OLTP. A falling ratio plus high disk reads means the working set no longer fits.",
            "Don't give the buffer pool so much RAM that the OS starts swapping. Leave room for per-connection buffers and the OS."
          ],
          qa: [
            ["What is the InnoDB buffer pool and how do you size it?", "The **buffer pool** is InnoDB's page cache for data and indexes, and dirty pages are flushed in the background. On a dedicated server set `innodb_buffer_pool_size` to about **50–75% of RAM**, then watch the miss rate (`Innodb_buffer_pool_reads` vs `read_requests`). Ideally the hot working set fits in memory."],
            ["Why doesn't a full table scan wipe out the buffer pool?", "InnoDB uses a **midpoint-insertion LRU**. Newly read pages go into the old sublist and only move to the young part if they are accessed again after a short delay (`innodb_old_blocks_time`). A one-off scan stays in the old part and gets evicted first."],
            ["What is the change buffer and why can't unique indexes use it?", "The **change buffer** stores inserts, updates and deletes for **secondary index pages that aren't in memory** and merges them when the page is read later, so writes avoid random I/O. A **unique** index must check for duplicates at write time, which needs the page anyway, so buffering would not help."]
          ]
        },
        {
          id: "redo-undo", t: "Redo log, undo log, doublewrite & crash recovery", level: "adv",
          tldr: "Redo makes commits durable without flushing data pages; undo enables rollback and MVCC; doublewrite protects against torn pages.",
          points: [
            "**Redo log** (write-ahead log): every page change is first recorded as a redo record. At commit, the redo is flushed to disk; dirty pages can be written much later. After a crash, InnoDB **replays** redo to redo committed changes.",
            "Since 8.0.30 its size is set by `innodb_redo_log_capacity` (files live in `#innodb_redo`). Too small a redo log forces aggressive flushing (checkpoint pressure) under heavy writes.",
            "**Undo log**: before changing a row, InnoDB writes the old version to undo. It is used to **roll back** and to build older row versions for **MVCC**. A purge thread deletes undo that no read view needs.",
            "**Doublewrite buffer**: a 16 KB page write can be cut in half by a crash (**torn page**). InnoDB first writes pages to the doublewrite area, then to the tablespace, so a torn page can be restored. Separate files since 8.0.20.",
            "`innodb_flush_log_at_trx_commit`: **1** = write and fsync at each commit (full ACID, default); **2** = write at commit, fsync about once per second (may lose ~1 s if the OS crashes); **0** = write and fsync about once per second.",
            "With binlog on, MySQL uses an internal **two-phase commit**: redo prepare → binlog write and fsync → redo commit. On recovery, a prepared transaction is committed only if it is in the binlog, so replicas and the source agree."
          ],
          table: {
            title: "Logs compared",
            head: ["Log", "Owner", "Purpose", "Format"],
            rows: [
              ["Redo log", "InnoDB", "Crash recovery (durability)", "Physical changes to pages"],
              ["Undo log", "InnoDB", "Rollback + MVCC old versions", "Logical 'old row' records"],
              ["Binary log", "Server", "Replication + point-in-time recovery", "Row / statement events"],
              ["Doublewrite", "InnoDB", "Repair torn pages", "Copies of whole pages"]
            ]
          },
          code: {
            title: "Durability settings",
            src: `-- safest (default): no committed transaction lost on crash or power loss
SET PERSIST innodb_flush_log_at_trx_commit = 1;
SET PERSIST sync_binlog = 1;

-- redo log size (8.0.30+), resizable online
SET GLOBAL innodb_redo_log_capacity = 8 * 1024 * 1024 * 1024;

-- undo / purge health: a growing value means old versions pile up
SELECT name, count FROM information_schema.innodb_metrics
WHERE name = 'trx_rseg_history_len';`
          },
          tips: [
            "'1 and 1' (`innodb_flush_log_at_trx_commit=1`, `sync_binlog=1`) is the safe default. Relaxing them trades durability for speed; only do it knowingly (for example on a rebuildable replica).",
            "A long-running transaction blocks undo purge, so the **history list length** grows and queries slow down."
          ],
          qa: [
            ["Difference between the redo log and the undo log?", "The **redo log** records new changes so committed work can be **replayed after a crash** (durability). The **undo log** records old values so a transaction can be **rolled back** and other transactions can read older versions (**MVCC**). Redo goes forward, undo goes backward."],
            ["How does InnoDB recover after a crash?", "It reads the **redo log** from the last checkpoint and reapplies changes to pages, using the **doublewrite** copies to fix torn pages first. Then it rolls back transactions that never committed, using **undo**. Prepared transactions are committed or rolled back depending on whether they reached the binlog."],
            ["What is the doublewrite buffer and why is it needed if we have redo?", "Redo records describe changes to a page, so they need a **consistent page** to apply to. If a crash tears a 16 KB page write, redo cannot fix it. InnoDB writes each page to the **doublewrite** area first; on recovery it restores torn pages from there, then applies redo."],
            ["Why does MySQL need two-phase commit between InnoDB and the binlog?", "They are two separate logs. Without coordination a crash could leave a transaction committed in InnoDB but missing from the binlog, so **replicas diverge** and PITR is wrong. With internal XA, InnoDB prepares, the binlog is written, then InnoDB commits; recovery uses the binlog as the source of truth."]
          ],
          hood: {
            impl: "Changes hit RAM pages plus small sequential log writes; random page writes happen later in the background.",
            diagram: `UPDATE t SET x = 2 WHERE id = 5; COMMIT;

┌──────────────────── Buffer pool (RAM) ─────────────────────┐
│ 1. page with id=5 loaded   2. old x → undo log             │
│ 3. page changed (dirty)    4. redo record → log buffer     │
└───────┬───────────────────────────────────────────┬────────┘
        │ at COMMIT (2PC)                           │ later, page
        ▼                                           ▼ cleaners
 redo PREPARE → binlog fsync → redo COMMIT    doublewrite file
 (sequential appends, fsync)                        │
                                                    ▼
                                              tablespace .ibd`,
            points: [
              "Commit cost is a couple of sequential fsyncs; **group commit** batches many transactions into one fsync.",
              "The **checkpoint** marks how far redo is no longer needed because the pages are flushed. Redo space can be reused only after the checkpoint passes it."
            ]
          }
        }
      ]
    },
    {
      g: "Transactions, MVCC & locking",
      items: [
        {
          id: "mvcc", t: "MVCC & read views", level: "adv",
          tldr: "Readers get a consistent snapshot by walking undo chains back to the version their read view can see; readers don't block writers.",
          points: [
            "Each clustered index row has hidden columns: **DB_TRX_ID** (last transaction that changed it) and **DB_ROLL_PTR** (pointer to the previous version in undo).",
            "A **read view** is a snapshot of which transactions were active. It stores the lowest active trx id, the next trx id to be assigned, the list of active ids and its own id.",
            "Visibility rule: a version is visible if its trx id is **below** every active id, or is your own; it is invisible if it is **at or above** the next id, or in the active list. If invisible, follow `DB_ROLL_PTR` to an older version.",
            "**REPEATABLE READ** creates the read view at the **first consistent read** in the transaction and reuses it. **READ COMMITTED** creates a new read view for **each statement**.",
            "Plain `SELECT` is a **consistent (snapshot) read** with no locks. `SELECT … FOR UPDATE/FOR SHARE`, `UPDATE` and `DELETE` are **locking (current) reads** that see the latest committed version.",
            "Old versions stay in undo until no read view needs them. A transaction left open for hours keeps all that history alive."
          ],
          code: {
            title: "Snapshot read vs current read under REPEATABLE READ",
            src: `-- session A                                  -- session B
START TRANSACTION;
SELECT qty FROM stock WHERE id = 1;  -- 10
                                              UPDATE stock SET qty = 5 WHERE id = 1;  -- autocommit
SELECT qty FROM stock WHERE id = 1;  -- still 10 (same read view)
SELECT qty FROM stock WHERE id = 1 FOR UPDATE;  -- 5 (current read)
UPDATE stock SET qty = qty - 1 WHERE id = 1;    -- based on 5 → 4
SELECT qty FROM stock WHERE id = 1;  -- 4 (own change is visible)
COMMIT;

-- START TRANSACTION WITH CONSISTENT SNAPSHOT creates the read view immediately`
          },
          tips: [
            "Mixing snapshot reads and writes in RR can surprise you: you read 10, but `UPDATE … SET qty = qty - 1` works on the latest 5. Use `SELECT … FOR UPDATE` when you read-then-write.",
            "Watch `information_schema.innodb_trx` for old transactions (`trx_started`) that block purge."
          ],
          qa: [
            ["How does MVCC work in InnoDB?", "Every row stores the **trx id** that last changed it and a **roll pointer** to its previous version in the undo log. A reader has a **read view** listing which transactions were active. If the current version isn't visible, InnoDB follows the roll pointer back through undo until it finds a visible version. So readers never block writers and writers don't block readers."],
            ["How do REPEATABLE READ and READ COMMITTED differ in terms of read views?", "In **RR** the read view is created at the first consistent read and reused for the whole transaction, so repeated SELECTs return the same data. In **RC** each statement gets a **fresh read view**, so it sees everything committed before that statement started."],
            ["Why can a long-running transaction slow down the whole database?", "Its read view may still need old row versions, so **purge can't delete undo** records. The history list grows, undo tablespaces grow, and other readers walk longer version chains. Find it in `information_schema.innodb_trx` and fix the app (or kill it)."]
          ],
          hood: {
            impl: "Visibility is checked per row version by comparing its DB_TRX_ID with the reader's read view.",
            diagram: `clustered index row        undo log chain (older versions)
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│ x=30  trx_id=120 │─────►│ x=20  trx_id=95  │─────►│ x=10  trx_id=60  │
└──────────────────┘ roll └──────────────────┘ roll └──────────────────┘
                      ptr                       ptr
Read view of trx 100:  min_active=90  next_trx_id=110  active=[90, 97]
  v120: 120 ≥ next_trx_id          → invisible, follow roll ptr
  v95 : < 110, not in active list  → visible  → reader sees x = 20`,
            points: [
              "In InnoDB source the fields are `m_up_limit_id` (lowest active), `m_low_limit_id` (next id) and `m_ids` (active list); the names are famously back to front.",
              "Secondary index entries have no version info, so a snapshot read through a secondary index may still need to visit the clustered row to check visibility."
            ]
          }
        },
        {
          id: "isolation", t: "Transactions & isolation levels", level: "mid",
          tldr: "MySQL's default is REPEATABLE READ; it prevents phantoms for snapshot reads via MVCC and for locking reads via next-key locks.",
          points: [
            "**autocommit** is on by default: each statement is its own transaction unless you `START TRANSACTION`.",
            "Four levels: `READ UNCOMMITTED`, `READ COMMITTED`, `REPEATABLE READ` (**MySQL default**) and `SERIALIZABLE`. PostgreSQL and SQL Server default to READ COMMITTED.",
            "**SERIALIZABLE** in InnoDB turns plain SELECTs into `FOR SHARE` reads (when autocommit is off), so it locks a lot.",
            "Many high-traffic setups use **READ COMMITTED**: fewer gap locks, fewer deadlocks, and each statement sees fresh data. It needs ROW binlog format.",
            "DDL statements (`CREATE`, `ALTER`, `DROP`) cause an **implicit commit**. MySQL DDL is atomic per statement but cannot be rolled back inside a transaction.",
            "Set per session: `SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;` or globally with `transaction_isolation`."
          ],
          table: {
            title: "Anomalies by isolation level (InnoDB)",
            head: ["Level", "Dirty read", "Non-repeatable read", "Phantom", "Notes"],
            rows: [
              ["READ UNCOMMITTED", "Possible", "Possible", "Possible", "Almost never used"],
              ["READ COMMITTED", "No", "Possible", "Possible", "New snapshot per statement; few gap locks"],
              ["REPEATABLE READ (default)", "No", "No", "No for snapshot reads; locking reads use next-key locks", "Write skew still possible"],
              ["SERIALIZABLE", "No", "No", "No", "Plain SELECT takes shared locks"]
            ]
          },
          code: {
            title: "Atomic transfer: commit and rollback (portable, runs in SQLite)",
            src: `CREATE TABLE accounts (id INT PRIMARY KEY, owner TEXT, balance INT);
INSERT INTO accounts VALUES (1,'alice',100),(2,'bob',50);
BEGIN;
UPDATE accounts SET balance = balance - 30 WHERE id = 1;
UPDATE accounts SET balance = balance + 30 WHERE id = 2;
COMMIT;
BEGIN;
UPDATE accounts SET balance = balance - 500 WHERE id = 1;
ROLLBACK;
SELECT id, owner, balance FROM accounts ORDER BY id;`,
            out: `id  owner  balance
--  -----  -------
1   alice  70     
2   bob    80`
          },
          tips: [
            "RR in MySQL is not true serializability: two transactions can each read a snapshot and write different rows (**write skew**). Use `FOR UPDATE` on the rows you check, or a constraint.",
            "Keep transactions short; never wait for user input or a remote HTTP call inside one."
          ],
          qa: [
            ["What is MySQL's default isolation level and why does it matter?", "**REPEATABLE READ**, unlike PostgreSQL/Oracle/SQL Server which use READ COMMITTED. A transaction sees one snapshot for all plain SELECTs, and locking reads take **next-key locks**, which prevent phantoms but can increase lock waits and deadlocks. Apps ported from other databases may behave differently."],
            ["Does REPEATABLE READ in MySQL prevent phantom reads?", "For **snapshot reads**, yes: MVCC keeps returning the same rows. For **locking reads** and updates, InnoDB uses **next-key locks** on the scanned range so no one can insert into it. But mixing them can still show a 'phantom': an UPDATE can affect a row your snapshot SELECT didn't see."],
            ["Why might you switch to READ COMMITTED?", "Fewer **gap locks** mean fewer lock waits and deadlocks on insert-heavy tables, and each statement sees fresh data, which is what most apps expect. The trade-off is non-repeatable reads within a transaction. It requires `binlog_format=ROW`."],
            ["Can you roll back an ALTER TABLE in MySQL?", "No. DDL causes an **implicit commit** before and after it. Since 8.0 each DDL statement is **atomic** (fully applied or not at all after a crash), but you can't group DDL in a transaction like in PostgreSQL."]
          ]
        },
        {
          id: "locking", t: "Row locks, gap/next-key locks & deadlocks", level: "adv",
          tldr: "InnoDB locks index records; in REPEATABLE READ locking scans also lock the gaps, and deadlocks are detected and one transaction is rolled back.",
          points: [
            "**Record lock**: locks one index record. **Gap lock**: locks the space between records so nothing can be inserted. **Next-key lock** = record + the gap before it (the RR default for locking scans).",
            "An equality search on a **unique index** that finds a row locks only that record. Range scans and non-unique lookups lock the scanned records and their gaps.",
            "Locks are on **index entries**. If an `UPDATE … WHERE` has no usable index, InnoDB scans and locks **every row** it reads, which behaves like a table lock.",
            "**Insert intention** locks let inserts into the same gap at different positions proceed together, but they wait for an existing gap lock. Gap locks don't conflict with each other.",
            "8.0 adds `FOR SHARE`, plus `NOWAIT` (fail at once) and `SKIP LOCKED` (skip locked rows, great for job queues).",
            "**Deadlocks**: InnoDB detects cycles and rolls back the transaction with less work (error **1213**). `innodb_lock_wait_timeout` (default 50 s) covers plain waits (error 1205)."
          ],
          code: [
            {
              title: "Gap lock blocking an insert (REPEATABLE READ)",
              src: `-- orders has a non-unique index on customer_id; existing values 10, 20, 30
-- session A
START TRANSACTION;
SELECT * FROM orders WHERE customer_id BETWEEN 15 AND 25 FOR UPDATE;
-- locks record 20 plus the gaps (10,20] and (20,30]

-- session B
INSERT INTO orders (customer_id) VALUES (18);   -- waits: gap is locked
INSERT INTO orders (customer_id) VALUES (35);   -- ok: outside the locked range

-- job queue: each worker takes different rows, no waiting
SELECT id FROM jobs WHERE status = 'ready'
ORDER BY id LIMIT 10
FOR UPDATE SKIP LOCKED;`
            },
            {
              title: "Investigating locks and deadlocks",
              src: `-- who is waiting for whom right now
SELECT * FROM sys.innodb_lock_waits\\G
SELECT engine_transaction_id, object_name, index_name, lock_type, lock_mode, lock_data
FROM performance_schema.data_locks;

-- last deadlock: both transactions, the locks held and wanted, the victim
SHOW ENGINE INNODB STATUS\\G      -- see section 'LATEST DETECTED DEADLOCK'

-- log every deadlock to the error log, not just the latest
SET PERSIST innodb_print_all_deadlocks = ON;`
            }
          ],
          table: {
            title: "Lock types",
            head: ["Lock", "Covers", "Typical source"],
            rows: [
              ["Record lock", "One index record", "Unique equality match with FOR UPDATE / UPDATE"],
              ["Gap lock", "Space between two records", "Range or non-unique scan in RR"],
              ["Next-key lock", "Record + gap before it", "Default for locking scans in RR"],
              ["Insert intention", "A point inside a gap", "INSERT"],
              ["Table IS / IX", "Intention on table", "Taken before row locks; conflict only with table locks"]
            ]
          },
          tips: [
            "Prevent deadlocks: touch rows in a **consistent order**, keep transactions short, index your WHERE columns, and consider READ COMMITTED.",
            "Deadlocks can't be eliminated completely. The app must **catch error 1213 and retry** the whole transaction.",
            "`SHOW ENGINE INNODB STATUS` only keeps the most recent deadlock; turn on `innodb_print_all_deadlocks` in production."
          ],
          qa: [
            ["What are gap locks and next-key locks?", "A **gap lock** locks the space between index records so no one can insert there. A **next-key lock** is a record lock plus a gap lock on the gap before it. InnoDB uses next-key locks for locking reads and updates in **REPEATABLE READ** to stop phantom rows appearing in a range you've scanned."],
            ["An UPDATE locked far more rows than expected. Why?", "InnoDB locks the **index records it scans**, not just the rows that match. If the WHERE column has **no index**, it scans and locks the whole table. Range conditions add gap locks too. Fix it with a proper index, a narrower condition, or READ COMMITTED."],
            ["How do you debug a deadlock in MySQL?", "Run `SHOW ENGINE INNODB STATUS` and read **LATEST DETECTED DEADLOCK**: it shows both transactions, their statements, the locks held and waited for, and the victim. Turn on `innodb_print_all_deadlocks` to keep history. Then fix the **access order**, add indexes so fewer rows are locked, shorten transactions, and add retry logic."],
            ["How would you build a job queue on MySQL without workers blocking each other?", "Use `SELECT … FOR UPDATE SKIP LOCKED` with a LIMIT inside a short transaction. Each worker locks a **different batch** and skips rows other workers hold, then marks them as taken and commits. Keep an index on the status/priority columns."],
            ["Difference between error 1205 and 1213?", "**1205** is a lock wait timeout: you waited longer than `innodb_lock_wait_timeout` and only the statement is rolled back by default. **1213** is a **deadlock**: InnoDB found a cycle and rolled back your **whole transaction**. Both should be retried, but 1213 needs the full transaction replayed."]
          ]
        }
      ]
    },
    {
      g: "Schema, queries & indexes",
      items: [
        {
          id: "data-types", t: "Data types & character sets", level: "basic",
          tldr: "Choose the smallest correct type, use DECIMAL for money, DATETIME or TIMESTAMP on purpose, and utf8mb4 always.",
          points: [
            "**CHAR(n)** is fixed length (padded, trailing spaces removed on read); good for fixed codes. **VARCHAR(n)** stores actual length plus a 1–2 byte length prefix.",
            "`n` counts **characters**. With `utf8mb4` a character can take 4 bytes, so `VARCHAR(255)` may need up to 1020 bytes. That matters for the 3072-byte index key limit.",
            "**TIMESTAMP**: 4 bytes, stored in UTC and converted using the session `time_zone`, range 1970 to **2038-01-19**. **DATETIME**: 5 bytes, stored as given (no time zone), range 1000–9999.",
            "**utf8** in MySQL means `utf8mb3` (max 3 bytes, no emoji, deprecated). Use **utf8mb4**; the 8.0 default collation `utf8mb4_0900_ai_ci` is accent- and case-insensitive.",
            "Money: **DECIMAL(p,s)** or integer cents, never `FLOAT`/`DOUBLE`. `BOOL` is just `TINYINT(1)`. Integer display widths like `INT(11)` are deprecated and mean nothing.",
            "`TEXT`/`BLOB` may be stored off-page and force on-disk temp tables in some queries; index them only with a prefix or full-text index."
          ],
          table: {
            title: "Common choices",
            head: ["Need", "Use", "Avoid / note"],
            rows: [
              ["Short variable string", "VARCHAR(n)", "CHAR for variable data wastes space"],
              ["Fixed code (country, hash)", "CHAR(2), BINARY(32)", "VARCHAR adds a length byte"],
              ["Point in time across zones", "TIMESTAMP or DATETIME in UTC", "TIMESTAMP stops at 2038"],
              ["Calendar time / far future", "DATETIME", "No automatic time zone conversion"],
              ["Money", "DECIMAL(12,2) or BIGINT cents", "FLOAT / DOUBLE rounding errors"],
              ["Text in any language + emoji", "utf8mb4", "utf8 (= utf8mb3)"],
              ["UUID", "BINARY(16)", "CHAR(36)"]
            ]
          },
          code: {
            title: "Sensible table definition",
            src: `CREATE TABLE payments (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  country      CHAR(2)        NOT NULL,
  reference    VARCHAR(64)    NOT NULL,
  amount       DECIMAL(12,2)  NOT NULL,
  status       ENUM('pending','paid','failed') NOT NULL DEFAULT 'pending',
  note         VARCHAR(500)   NULL,
  created_at   DATETIME(3)    NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at   TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP
                              ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_reference (reference)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`
          },
          tips: [
            "With a case-insensitive collation, `'Bob' = 'bob'` is true and a UNIQUE key treats them as duplicates. Use a `_bin` or `_as_cs` collation when case matters.",
            "Converting a column from utf8mb3 to utf8mb4 can push indexed `VARCHAR` columns past key size limits; check before migrating.",
            "Turn on strict SQL mode (default since 5.7) so bad data errors out instead of being silently truncated."
          ],
          qa: [
            ["Difference between CHAR and VARCHAR?", "**CHAR(n)** always uses n characters, padded with spaces (trailing spaces are removed when read). **VARCHAR(n)** stores only the actual characters plus a 1–2 byte length. Use CHAR for truly fixed-length values (country codes), VARCHAR for everything else."],
            ["DATETIME vs TIMESTAMP — which would you use?", "**TIMESTAMP** is stored in UTC and converted to the session time zone, uses 4 bytes and ends in **2038**. **DATETIME** stores the value exactly as given, uses 5 bytes and goes up to 9999. Many teams store **UTC in DATETIME** and handle zones in the app, which avoids both the 2038 limit and surprises from session time zones."],
            ["What is the difference between utf8 and utf8mb4 in MySQL?", "MySQL's **utf8** is really **utf8mb3**: at most 3 bytes per character, so it can't store emoji or some CJK characters. **utf8mb4** is real UTF-8 with up to 4 bytes. It's the default since 8.0 and what you should use."]
          ]
        },
        {
          id: "json", t: "JSON support", level: "mid",
          tldr: "MySQL has a native binary JSON type with path operators, JSON_TABLE, and indexing through generated columns, functional or multi-valued indexes.",
          points: [
            "The **JSON** type validates documents on insert and stores them in a binary format, so reading a key doesn't need to re-parse the whole text.",
            "`col->'$.path'` is `JSON_EXTRACT` (returns JSON, strings keep quotes). `col->>'$.path'` also unquotes (`JSON_UNQUOTE(JSON_EXTRACT(...))`).",
            "You can't index a JSON column directly. Index a **generated column** or a **functional index** on an expression such as `CAST(doc->>'$.type' AS CHAR(20))`.",
            "**Multi-valued indexes** (8.0.17+) index every element of an array: `CAST(doc->'$.tags' AS CHAR(20) ARRAY)`, used by `MEMBER OF`, `JSON_CONTAINS` and `JSON_OVERLAPS`.",
            "`JSON_TABLE` turns a JSON array into rows you can join. `JSON_ARRAYAGG` / `JSON_OBJECTAGG` build JSON from rows.",
            "`JSON_SET`, `JSON_REPLACE` and `JSON_REMOVE` can update in place (partial update), which also keeps ROW binlog events small with `binlog_row_value_options=PARTIAL_JSON`."
          ],
          code: [
            {
              title: "Querying JSON (portable: ->> also works in SQLite 3.38+)",
              src: `CREATE TABLE events (id INTEGER PRIMARY KEY, payload TEXT);
INSERT INTO events (payload) VALUES
  ('{"type":"click","user":{"id":1,"plan":"pro"},"tags":["a","b"]}'),
  ('{"type":"view","user":{"id":2,"plan":"free"},"tags":[]}'),
  ('{"type":"click","user":{"id":3,"plan":"free"},"tags":["c"]}');
SELECT id,
       payload ->> '$.type'      AS type,
       payload ->> '$.user.plan' AS plan,
       json_array_length(payload, '$.tags') AS n_tags
FROM events
WHERE payload ->> '$.type' = 'click';`,
              out: `id  type   plan  n_tags
--  -----  ----  ------
1   click  pro   2     
3   click  free  1`
            },
            {
              title: "Indexing JSON in MySQL",
              src: `CREATE TABLE events (
  id      BIGINT AUTO_INCREMENT PRIMARY KEY,
  payload JSON NOT NULL,
  -- option 1: stored/virtual generated column + normal index
  ev_type VARCHAR(20) AS (payload->>'$.type') VIRTUAL,
  KEY idx_type (ev_type),
  -- option 2: multi-valued index over an array
  KEY idx_tags ((CAST(payload->'$.tags' AS CHAR(20) ARRAY)))
);

SELECT id FROM events WHERE ev_type = 'click';                  -- idx_type
SELECT id FROM events WHERE 'b' MEMBER OF (payload->'$.tags');   -- idx_tags

-- explode an array into rows
SELECT e.id, t.tag
FROM events e,
     JSON_TABLE(e.payload, '$.tags[*]' COLUMNS (tag VARCHAR(20) PATH '$')) AS t;`
            }
          ],
          tips: [
            "JSON is great for sparse or flexible attributes. If you filter, join or enforce rules on a field all the time, make it a real column.",
            "Comparisons on `->` return JSON values (with quotes for strings); use `->>` when comparing to plain strings."
          ],
          qa: [
            ["How do you index a field inside a JSON column in MySQL?", "Add a **generated column** that extracts the field (`AS (doc->>'$.type')`) and index it, or create a **functional index** on a CAST of the expression. For arrays, use a **multi-valued index** with `CAST(... AS ... ARRAY)` and query with `MEMBER OF` or `JSON_CONTAINS`."],
            ["Difference between -> and ->> in MySQL?", "`->` is shorthand for **JSON_EXTRACT** and returns a JSON value, so strings come back quoted. `->>` also applies **JSON_UNQUOTE**, giving plain text. Use `->>` when comparing to SQL strings or displaying values."],
            ["When would you not use a JSON column?", "When fields are **always present, queried or joined**, need foreign keys or constraints, or are updated often on their own. Real columns are smaller, typed and easier to index. JSON suits optional, varying attributes and raw payloads."]
          ]
        },
        {
          id: "explain", t: "Reading EXPLAIN", level: "mid",
          tldr: "EXPLAIN shows, per table, the access type, chosen index, estimated rows and extra work like filesort or temp tables.",
          points: [
            "Key columns: **type** (access method), **possible_keys**, **key** (index chosen), **key_len** (how many bytes of a composite index are used), **ref**, **rows** (estimate), **filtered** (% left after conditions), **Extra**.",
            "`type` from best to worst: `system`/`const` (one row by PK/unique) → `eq_ref` (one row per join row) → `ref` (non-unique match) → `range` → `index` (full index scan) → `ALL` (full table scan).",
            "`Extra`: **Using index** = covering; **Using where** = filter after reading; **Using index condition** = index condition pushdown; **Using filesort** = extra sort step; **Using temporary** = internal temp table; **Using join buffer (hash join)** = no index for the join.",
            "**EXPLAIN ANALYZE** (8.0.18+) actually runs the query and shows real rows, loops and time per step in tree form. Use it to spot wrong estimates.",
            "Estimates come from index statistics. Refresh with `ANALYZE TABLE`; for non-indexed skewed columns, add **histograms** (`ANALYZE TABLE t UPDATE HISTOGRAM ON col`)."
          ],
          table: {
            title: "EXPLAIN type values",
            head: ["type", "Meaning", "Example"],
            rows: [
              ["const", "At most one row via PK/unique; read once", "WHERE id = 5"],
              ["eq_ref", "One row per row of the previous table", "JOIN on the other table's PK"],
              ["ref", "Several rows matching a non-unique index value", "WHERE customer_id = 7"],
              ["range", "Index range scan", "WHERE created_at > ..., IN (...), BETWEEN"],
              ["index", "Reads the whole index", "Covering query without a usable seek"],
              ["ALL", "Reads the whole table", "No usable index"]
            ]
          },
          code: {
            title: "A typical plan and how to read it",
            src: `EXPLAIN SELECT o.id, o.total_cents
FROM orders o
WHERE o.customer_id = 7 AND o.status = 'paid'
ORDER BY o.created_at DESC
LIMIT 20;

-- Before (index only on customer_id):
--   type=ref  key=idx_customer  rows=5400  Extra: Using where; Using filesort
-- After  ALTER TABLE orders ADD INDEX idx_cust_status_created
--          (customer_id, status, created_at);
--   type=ref  key=idx_cust_status_created  rows=20  Extra: Backward index scan

EXPLAIN ANALYZE SELECT ...;   -- real "actual time=... rows=... loops=..."`
          },
          tips: [
            "`rows` is an estimate per table; multiply across joins for a rough cost. Big differences between estimated and actual rows in EXPLAIN ANALYZE point to stale stats.",
            "`Using filesort` doesn't always mean a disk sort; it means an extra sort step. It matters when many rows are sorted for a small LIMIT."
          ],
          qa: [
            ["Which EXPLAIN columns do you look at first?", "**type** (is it `ALL` or `index`?), **key** (which index, if any), **rows** × **filtered** (how much work), and **Extra** for `Using filesort`, `Using temporary` or `Using index`. Then `key_len` to see how much of a composite index is used."],
            ["What do 'Using filesort' and 'Using temporary' mean?", "**Using filesort**: MySQL must sort the rows itself because no index gives the requested order. **Using temporary**: it builds an internal temp table, usually for GROUP BY, DISTINCT or UNION on non-indexed columns. Both are fixed by an index that matches the WHERE + ORDER BY / GROUP BY columns."],
            ["Difference between EXPLAIN and EXPLAIN ANALYZE?", "**EXPLAIN** shows the planned access path with **estimates**, without running the query. **EXPLAIN ANALYZE** runs it and shows **actual** rows, loops and timings per plan node. Careful: it really executes the query."],
            ["The optimizer picks the wrong index. What do you do?", "First run `ANALYZE TABLE` to refresh stats and check `EXPLAIN ANALYZE` for bad estimates. Add **histograms** for skewed columns, or rewrite the query and index. As a last resort use `FORCE INDEX` or optimizer hints, and document why."]
          ]
        },
        {
          id: "indexing", t: "Index design & query tips", level: "basic",
          tldr: "Build composite indexes for real queries: equality columns first, then range or sort; avoid functions on indexed columns; paginate by key.",
          points: [
            "**Leftmost prefix**: an index on `(a, b, c)` helps `a`, `a,b` and `a,b,c`, but not `b` or `c` alone (8.0's skip scan helps only in limited cases).",
            "Order columns **equality first, then range/sort**. After a range condition (`>`, `BETWEEN`, `LIKE 'x%'`), later columns can't be used to seek.",
            "Wrapping a column in a function (`WHERE DATE(created_at) = ...`, `WHERE LOWER(email) = ...`) or an implicit type cast prevents index use. Rewrite as a range or add a **functional index**.",
            "`LIKE 'abc%'` can use a B+tree index; `LIKE '%abc'` cannot. Use a FULLTEXT index for word search.",
            "Avoid `OFFSET` on deep pages: MySQL reads and throws away all skipped rows. Use **keyset pagination** (`WHERE id > last_id`).",
            "Every index slows writes and uses buffer pool memory. Find unused ones with `sys.schema_unused_indexes` and test removal with **invisible indexes**."
          ],
          code: [
            {
              title: "Leftmost prefix and covering, shown with SQLite's planner",
              src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, status TEXT, created_at TEXT, total INT);
CREATE INDEX idx_cust_status_created ON orders(customer_id, status, created_at);
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_id = 7 AND status = 'paid';
EXPLAIN QUERY PLAN SELECT * FROM orders WHERE status = 'paid';
EXPLAIN QUERY PLAN SELECT customer_id, status, created_at FROM orders WHERE customer_id = 7 ORDER BY status, created_at;`,
              out: `QUERY PLAN
\`--SEARCH orders USING INDEX idx_cust_status_created (customer_id=? AND status=?)
QUERY PLAN
\`--SCAN orders
QUERY PLAN
\`--SEARCH orders USING COVERING INDEX idx_cust_status_created (customer_id=?)`
            },
            {
              title: "Keyset pagination instead of OFFSET (portable)",
              src: `CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 10)
INSERT INTO posts SELECT i, 'post ' || i FROM n;
-- page 1
SELECT id, title FROM posts ORDER BY id LIMIT 3;
-- next page: remember the last id seen (3) instead of OFFSET
SELECT id, title FROM posts WHERE id > 3 ORDER BY id LIMIT 3;`,
              out: `id  title 
--  ------
1   post 1
2   post 2
3   post 3
id  title 
--  ------
4   post 4
5   post 5
6   post 6`
            },
            {
              title: "MySQL-only index features",
              src: `-- sargable rewrite instead of WHERE DATE(created_at) = '2026-12-01'
SELECT * FROM orders
WHERE created_at >= '2026-12-01' AND created_at < '2026-12-02';

-- functional index (8.0.13+)
ALTER TABLE users ADD INDEX idx_email_lower ((LOWER(email)));

-- prefix index on a long string
ALTER TABLE pages ADD INDEX idx_url (url(100));

-- test dropping an index safely: optimizer ignores it, but it is still maintained
ALTER TABLE orders ALTER INDEX idx_old INVISIBLE;

-- descending index for mixed-order sorts (8.0+)
ALTER TABLE orders ADD INDEX idx_c_created (customer_id, created_at DESC);`
            }
          ],
          tips: [
            "Comparing a `VARCHAR` column to a number (`WHERE phone = 5551234`) casts every row and skips the index. Match the types.",
            "Low-selectivity columns (like a boolean) rarely help alone, but can be useful as the first column of a composite index used with other filters."
          ],
          qa: [
            ["What is the leftmost prefix rule?", "A composite B+tree index is sorted by the first column, then the second, and so on. So an index on `(a, b, c)` can seek on **a**, **a+b** or **a+b+c**, but not on b or c alone, just like a phone book sorted by last name then first name."],
            ["How do you decide the column order in a composite index?", "Put columns used with **equality** first, then the **range** or **ORDER BY** column, and consider adding selected columns at the end to make it **covering**. A range condition stops later columns from being used to seek, so it goes last."],
            ["Why is deep OFFSET pagination slow and what is the fix?", "`LIMIT 20 OFFSET 100000` makes MySQL read and discard 100,000 rows first. **Keyset (seek) pagination** remembers the last key and uses `WHERE id > :last ORDER BY id LIMIT 20`, which jumps straight there via the index."],
            ["Why might MySQL ignore an index on a column you filter by?", "Common causes: a **function or cast** on the column, a **type mismatch**, a leading wildcard `LIKE '%x'`, the column isn't the **leftmost** in the index, or the optimizer estimates that a full scan is cheaper because the condition matches a large share of rows."]
          ]
        }
      ]
    },
    {
      g: "Replication, HA & backups",
      items: [
        {
          id: "replication", t: "Replication: binlog formats, async vs semi-sync, GTID", level: "mid",
          tldr: "The source writes changes to the binlog; replicas pull it into a relay log and replay it. GTIDs give every transaction a global ID.",
          points: [
            "**Binlog formats**: **STATEMENT** logs SQL text (small but unsafe for non-deterministic statements like `UUID()`, `NOW()` in some cases or `LIMIT` without ORDER BY); **ROW** logs changed rows (default, safest); **MIXED** uses statement and switches to row when unsafe.",
            "Replica threads: a **receiver (I/O) thread** copies binlog events into the **relay log**; one or more **applier (SQL) threads** replay them. 8.0.27+ uses multi-threaded appliers by default (`replica_parallel_workers = 4`).",
            "**Asynchronous** (default): the source commits without waiting for replicas, so a failover can lose the last transactions.",
            "**Semi-synchronous**: the source waits until at least one replica confirms it has the events in its relay log before returning COMMIT. With `AFTER_SYNC` (default) this is lossless; after a timeout it falls back to async.",
            "**GTID** = `source_uuid:transaction_number`. Replicas track which GTIDs they've executed, so `SOURCE_AUTO_POSITION = 1` lets them reconnect to any new source without file/position math.",
            "The binlog is also what CDC tools like **Debezium** read to stream changes to Kafka."
          ],
          table: {
            title: "Binlog formats",
            head: ["Format", "Logs", "Pros", "Cons"],
            rows: [
              ["STATEMENT", "SQL statements", "Small binlog; readable", "Non-deterministic statements can diverge replicas"],
              ["ROW (default)", "Before/after row images", "Exact and safe; good for CDC", "Large for bulk updates (binlog_row_image=MINIMAL helps)"],
              ["MIXED", "Statement, row when unsafe", "Compromise", "Harder to reason about"]
            ]
          },
          code: {
            title: "Setting up a GTID replica (8.0.23+ syntax)",
            src: `-- my.cnf on both servers
--   server_id = <unique>   gtid_mode = ON   enforce_gtid_consistency = ON
--   log_bin = ON (default)  binlog_format = ROW (default)

-- on the replica
CHANGE REPLICATION SOURCE TO
  SOURCE_HOST = 'db-primary.internal',
  SOURCE_USER = 'repl',
  SOURCE_PASSWORD = '********',
  SOURCE_SSL = 1,
  SOURCE_AUTO_POSITION = 1;
START REPLICA;
SHOW REPLICA STATUS\\G      -- Replica_IO_Running, Replica_SQL_Running, Seconds_Behind_Source

-- on the source (8.4 name for the old SHOW MASTER STATUS)
SHOW BINARY LOG STATUS;`
          },
          tips: [
            "`binlog_format` itself is deprecated (8.0.34+) because ROW is the future; don't build new setups on STATEMENT.",
            "Every table should have a **primary key**; with ROW format, a replica applying changes to a PK-less table may do a full scan per row."
          ],
          qa: [
            ["How does MySQL replication work?", "On commit the source writes the transaction to its **binary log**. Each replica's **receiver thread** pulls events and stores them in a local **relay log**, and **applier threads** replay them. It's pull-based and asynchronous by default, and replicas can be chained."],
            ["Statement vs row vs mixed binlog format?", "**Statement** logs SQL text, which is compact but can produce different results on replicas for non-deterministic statements. **Row** logs the actual changed rows: exact, safe and CDC-friendly, but bigger. **Mixed** logs statements and switches to row for unsafe ones. ROW is the default and recommended."],
            ["Async vs semi-sync replication?", "**Async**: the source commits and replies without waiting, so a crash can lose transactions replicas never got. **Semi-sync**: the source waits for at least one replica to acknowledge receipt before replying, so a committed transaction exists on two machines. It adds a network round trip to each commit and falls back to async on timeout."],
            ["What is a GTID and why use it?", "A **global transaction identifier** (`server_uuid:N`) assigned to each transaction. Replicas remember which GTIDs they've applied, so after a failover they can point at the new source with **auto-positioning** and fetch only what they're missing. It also prevents applying a transaction twice."]
          ],
          hood: {
            impl: "Replication is a pull of binlog events over a normal client connection, then a local replay.",
            diagram: `       SOURCE                                 REPLICA
┌─────────────────────┐              ┌─────────────────────────┐
│ COMMIT → binlog     │  binlog dump │ receiver (I/O) thread   │
│ (ROW events + GTID) │─────────────►│   → relay log           │
└─────────────────────┘    thread    │ applier (SQL) workers   │
          ▲                          │   → replay, own binlog  │
          │  semi-sync ACK           └────────────┬────────────┘
          └───────────────────────────────────────┘
  semi-sync (AFTER_SYNC): binlog fsync → wait for ACK → engine
  commit → reply to client`,
            points: [
              "Multi-threaded appliers use **writeset** dependency tracking: transactions that touched different rows can be applied in parallel while `replica_preserve_commit_order` keeps the commit order.",
              "Replicas usually run with `super_read_only = ON` so nothing writes to them by mistake."
            ]
          }
        },
        {
          id: "ha-cluster", t: "Read replicas, lag & Group Replication / InnoDB Cluster", level: "adv",
          tldr: "Replicas scale reads but lag; Group Replication adds consensus-based automatic failover, packaged as InnoDB Cluster.",
          points: [
            "**Read replicas** take read traffic and backups. Route with the app, **ProxySQL** or **MySQL Router**.",
            "**Replication lag** comes from big transactions, single-threaded apply, slow replica hardware, long DDL, or PK-less tables. `Seconds_Behind_Source` is rough; a heartbeat table (`pt-heartbeat`) is more accurate.",
            "**Read-your-writes**: send a user's reads to the primary for a short time after they write, or wait on the replica with `WAIT_FOR_EXECUTED_GTID_SET(gtid, timeout)`.",
            "**Group Replication**: a group of servers that agree on each transaction through a Paxos-based protocol; conflicts are detected by **certification**. Needs a **majority**, up to 9 members; single-primary mode is the default.",
            "**InnoDB Cluster** = Group Replication + **MySQL Shell** (AdminAPI to create and manage it) + **MySQL Router** (routes clients to the current primary). **ClusterSet** adds a DR cluster in another region; **ReplicaSet** is the async-only version.",
            "Other options: **Orchestrator** for async topologies, Galera / Percona XtraDB Cluster, and managed services (RDS/Aurora, Cloud SQL, Azure)."
          ],
          table: {
            title: "HA approaches",
            head: ["Approach", "Data loss on failover", "Failover", "Write scaling"],
            rows: [
              ["Async replicas", "Possible (recent commits)", "Manual or tool (Orchestrator)", "No"],
              ["Semi-sync replicas", "None if ACKed replica is promoted", "Tool-driven", "No"],
              ["Group Replication / InnoDB Cluster", "None (majority agreed)", "Automatic + Router", "No (multi-primary has conflict rules)"],
              ["Sharding (Vitess)", "Per shard, as above", "Per shard", "Yes"]
            ]
          },
          code: {
            title: "InnoDB Cluster with MySQL Shell (JS mode)",
            lang: "js",
            src: `// mysqlsh --js root@db1:3306
dba.checkInstanceConfiguration('root@db1:3306');
const cluster = dba.createCluster('prod');
cluster.addInstance('root@db2:3306', { recoveryMethod: 'clone' });
cluster.addInstance('root@db3:3306', { recoveryMethod: 'clone' });
cluster.status();
// then: mysqlrouter --bootstrap root@db1:3306 --user=mysqlrouter
// apps connect to Router: 6446 = read/write, 6447 = read-only`
          },
          tips: [
            "Use an **odd number** of Group Replication members (3 or 5) so a majority survives a node or zone loss.",
            "Group Replication has a transaction size limit and dislikes huge transactions; batch large writes."
          ],
          qa: [
            ["Users see stale data right after updating their profile. Why, and how do you fix it?", "Reads go to an **async replica** that hasn't applied the write yet (**replication lag**). Fixes: route that user's reads to the **primary** for a few seconds after a write, use **GTID waiting** (`WAIT_FOR_EXECUTED_GTID_SET`) on the replica, or read critical data from the primary always. Also reduce lag itself."],
            ["What causes replication lag and how do you reduce it?", "Large transactions, **single-threaded apply**, heavy DDL, missing PKs, and weak replica I/O. Fixes: enable **parallel appliers** with writeset tracking, split big batch jobs into chunks, add PKs, use online schema change tools, and give replicas similar hardware."],
            ["What is InnoDB Cluster?", "Oracle's built-in HA solution: **Group Replication** (consensus, automatic failover, no data loss for committed transactions), managed by **MySQL Shell**, with **MySQL Router** sending clients to the current primary or to secondaries. Typically 3 nodes in single-primary mode."],
            ["Group Replication vs semi-sync replication?", "**Semi-sync** waits for one replica's ACK, but failover and fencing are up to external tools. **Group Replication** makes the whole group agree on each transaction (majority), detects conflicts, expels failed members and **elects a new primary automatically**. It costs more latency and has more constraints (InnoDB only, PKs required)."]
          ]
        },
        {
          id: "backups", t: "Backups & point-in-time recovery", level: "mid",
          tldr: "Logical dumps for small data, physical hot backups for large data, and binlogs to roll forward to any moment.",
          points: [
            "**mysqldump** writes SQL. With `--single-transaction` it takes a consistent InnoDB snapshot without locking writes. Restores are single-threaded and slow on big data.",
            "**MySQL Shell dump utilities** (`util.dumpInstance`, `util.loadDump`) are parallel, compressed logical dumps and much faster than mysqldump. `mysqlpump` is gone in 8.4.",
            "**Percona XtraBackup** (open source) and **MySQL Enterprise Backup** copy InnoDB files while the server runs, plus the redo generated meanwhile. A **prepare** step applies redo to make files consistent. Both support incremental backups.",
            "**Point-in-time recovery (PITR)**: restore the last full backup, then replay binlogs with `mysqlbinlog` from the backup's position up to just **before** the bad event.",
            "Keep binlogs long enough (`binlog_expire_logs_seconds`, default 30 days) and copy them off the server. Other tools: the **clone plugin** for fast replica provisioning, and disk snapshots.",
            "A backup you haven't **restored in a test** is not a backup. Automate restore drills and measure recovery time."
          ],
          table: {
            title: "Backup methods",
            head: ["Method", "Type", "Best for", "Restore speed"],
            rows: [
              ["mysqldump --single-transaction", "Logical (SQL)", "Small DBs, single tables, migrations", "Slow (single-threaded)"],
              ["MySQL Shell util.dumpInstance", "Logical, parallel", "Medium DBs, moving to the cloud", "Fast, parallel"],
              ["Percona XtraBackup / MEB", "Physical, hot", "Large production DBs", "Fast (copy files back)"],
              ["Disk / volume snapshot", "Physical", "Cloud volumes (crash-consistent)", "Very fast"],
              ["Binlogs (mysqlbinlog)", "Change log", "PITR on top of a full backup", "Depends on volume"]
            ]
          },
          code: {
            title: "Full backup + PITR",
            lang: "bash",
            src: `# logical, consistent, records binlog position as a comment
mysqldump --single-transaction --routines --triggers --events \\
  --source-data=2 --all-databases > full.sql

# physical hot backup with XtraBackup
xtrabackup --backup  --target-dir=/backups/full
xtrabackup --prepare --target-dir=/backups/full      # apply redo
xtrabackup --copy-back --target-dir=/backups/full    # restore (mysqld stopped)

# PITR: after restoring the full backup, replay binlogs up to just before the bad DROP
mysqlbinlog --start-position=157 --stop-datetime="2026-12-02 10:14:59" \\
  binlog.000041 binlog.000042 | mysql -u root -p`
          },
          tips: [
            "Find the exact bad event with `mysqlbinlog --verbose binlog.000042 | less` and use `--stop-position` for precision.",
            "Take backups from a **replica** to avoid load on the primary, but make sure it isn't lagging or broken."
          ],
          qa: [
            ["Logical vs physical backup?", "A **logical** backup (mysqldump, MySQL Shell dump) exports SQL or data files: portable across versions and engines, but slow to restore. A **physical** backup (XtraBackup, MEB, snapshots) copies the data files: fast to take and restore, but tied to the MySQL version and platform."],
            ["Someone ran DROP TABLE at 10:15. How do you recover?", "Restore the most recent **full backup** to a new server, then use **mysqlbinlog** to replay binlogs from the backup's position up to the event just **before the DROP** (`--stop-position` or `--stop-datetime`). Check the data, then copy the table back or switch over. That's **point-in-time recovery**."],
            ["Why use --single-transaction with mysqldump?", "It starts a transaction with a **consistent snapshot** (REPEATABLE READ) so all InnoDB tables are dumped as of one moment without blocking writes. Without it, you either lock tables or get an inconsistent dump. It doesn't protect non-transactional tables or concurrent DDL."]
          ]
        }
      ]
    },
    {
      g: "Scaling & operations",
      items: [
        {
          id: "scaling", t: "Partitioning & sharding (Vitess)", level: "adv",
          tldr: "Partitioning splits one table inside one server; sharding splits data across servers, usually with a routing layer like Vitess.",
          points: [
            "**Partitioning** types: `RANGE`, `LIST`, `HASH`, `KEY` (plus `RANGE COLUMNS` / `LIST COLUMNS`). Each partition is its own B+tree.",
            "Main wins: **partition pruning** (queries with the partition key read fewer partitions) and dropping old data instantly with `ALTER TABLE … DROP PARTITION` instead of a huge DELETE.",
            "Rules: **every unique key (including the PK) must include the partition column**; partitioned InnoDB tables can't have **foreign keys**. Queries without the partition key scan all partitions.",
            "**Sharding** spreads rows across many MySQL servers by a shard key (tenant id, user id). It scales writes and storage, but cross-shard joins and transactions become hard.",
            "**Vitess** (CNCF graduated; used by YouTube, Slack, PlanetScale): **VTGate** is a MySQL-protocol proxy that routes queries, **VTTablet** runs next to each mysqld, the **VSchema** and **vindexes** map keys to shards, and **VReplication** handles online resharding.",
            "Before sharding: tune queries, add replicas and caching, archive old data, scale up. Shard when write volume or data size truly outgrows one primary."
          ],
          code: {
            title: "Range partitioning by month",
            src: `CREATE TABLE events (
  id         BIGINT NOT NULL AUTO_INCREMENT,
  created_at DATETIME NOT NULL,
  payload    JSON,
  PRIMARY KEY (id, created_at)          -- must include the partition column
)
PARTITION BY RANGE COLUMNS (created_at) (
  PARTITION p2026_10 VALUES LESS THAN ('2026-11-01'),
  PARTITION p2026_11 VALUES LESS THAN ('2026-12-01'),
  PARTITION p2026_12 VALUES LESS THAN ('2027-01-01'),
  PARTITION pmax     VALUES LESS THAN (MAXVALUE)
);

EXPLAIN SELECT COUNT(*) FROM events
WHERE created_at >= '2026-11-01' AND created_at < '2026-12-01';   -- partitions: p2026_11

ALTER TABLE events DROP PARTITION p2026_10;   -- instant retention cleanup`
          },
          table: {
            title: "Partitioning vs sharding",
            head: ["", "Partitioning", "Sharding"],
            rows: [
              ["Where data lives", "One server, one table split internally", "Many servers"],
              ["Scales", "Maintenance and pruning", "Writes, storage, connections"],
              ["App changes", "None (transparent)", "Shard key in queries; proxy like Vitess"],
              ["Cross-part queries", "Allowed (scan more partitions)", "Scatter-gather; cross-shard transactions are hard"],
              ["Typical use", "Time-series retention, big log tables", "Multi-tenant SaaS, huge user bases"]
            ]
          },
          tips: [
            "Partitioning doesn't make point lookups faster than a good index; it helps with pruning and data lifecycle.",
            "Pick a shard key that spreads load evenly and keeps related data together (for example `tenant_id`), so most queries hit one shard."
          ],
          qa: [
            ["Difference between partitioning and sharding?", "**Partitioning** splits one table into parts **inside one MySQL server**; it's transparent to the app and helps pruning and data retention. **Sharding** splits data **across servers**, scaling writes and storage, but the app or a proxy must route by shard key, and cross-shard joins and transactions are hard."],
            ["What are the limitations of MySQL partitioning?", "Every **unique key including the PK** must contain the partition column, **foreign keys** aren't supported, queries that don't filter on the partition key touch every partition, and there's a cap of 8192 partitions. It's not a substitute for good indexes."],
            ["What is Vitess and how does it shard MySQL?", "**Vitess** is a sharding layer for MySQL. Apps talk to **VTGate**, which speaks the MySQL protocol and routes each query using the **VSchema** and **vindexes** (functions that map a key to a shard). Each MySQL has a **VTTablet** sidecar. It supports online resharding through **VReplication**."],
            ["How would you choose a shard key for a multi-tenant SaaS?", "Usually **tenant_id**: almost all queries filter by tenant, so they hit one shard, and a tenant's data stays together for joins and transactions. Watch for very large tenants (hot shards); give them their own shard or use a finer key."]
          ]
        },
        {
          id: "tuning", t: "Performance tuning & slow query log", level: "mid",
          tldr: "Find the worst queries first (slow log, performance_schema), fix them with indexes and rewrites, then tune memory, redo and connections.",
          points: [
            "**Slow query log**: `slow_query_log = ON`, `long_query_time` (default 10 s, often set to 0.5–1 s), optionally `log_queries_not_using_indexes`. Summarise with `pt-query-digest` or `mysqldumpslow`.",
            "**performance_schema** + **sys** schema: `sys.statement_analysis`, `sys.statements_with_full_table_scans`, `sys.schema_unused_indexes` show the heaviest statements without a log file.",
            "Key settings: `innodb_buffer_pool_size` (biggest lever), `innodb_redo_log_capacity`, `innodb_flush_log_at_trx_commit`/`sync_binlog`, `innodb_io_capacity` for your disks, `max_connections`.",
            "Per-connection buffers (`sort_buffer_size`, `join_buffer_size`) are allocated per session; raising them globally can exhaust RAM.",
            "Schema changes on big tables: prefer `ALGORITHM=INSTANT` (add/drop column in 8.0.29+), then `INPLACE, LOCK=NONE`; otherwise use **gh-ost** or **pt-online-schema-change**.",
            "Typical query fixes: add the right composite index, avoid `SELECT *`, remove N+1 queries in the app, batch writes, and use keyset pagination."
          ],
          code: {
            title: "Turning on the slow log and finding top queries",
            src: `SET PERSIST slow_query_log = ON;
SET PERSIST long_query_time = 0.5;
SET PERSIST log_queries_not_using_indexes = ON;
SHOW VARIABLES LIKE 'slow_query_log_file';
-- shell:  pt-query-digest /var/lib/mysql/db1-slow.log | head -100

-- top statements by total latency, no log needed
SELECT query, exec_count, total_latency, rows_examined_avg
FROM sys.statement_analysis
ORDER BY total_latency DESC
LIMIT 10;

-- online schema change
ALTER TABLE orders ADD COLUMN note VARCHAR(200), ALGORITHM=INSTANT;
ALTER TABLE orders ADD INDEX idx_status (status), ALGORITHM=INPLACE, LOCK=NONE;`
          },
          tips: [
            "Look at **rows examined vs rows sent**. Examining 1,000,000 rows to return 10 means a missing or wrong index.",
            "Change one setting at a time and measure. Most wins come from queries and indexes, not config."
          ],
          qa: [
            ["A MySQL-backed API got slow. How do you investigate?", "Check the **slow query log** or `sys.statement_analysis` for the statements with the highest total time, then `EXPLAIN ANALYZE` them. Look for full scans, filesorts, bad estimates and lock waits (`sys.innodb_lock_waits`). Also check buffer pool hit rate, connections, replication lag and disk I/O. Fix the top offenders first, usually with indexes or query rewrites."],
            ["Which server variables would you tune first?", "**innodb_buffer_pool_size** (so the working set fits in RAM), **innodb_redo_log_capacity** (enough for write bursts), the durability pair `innodb_flush_log_at_trx_commit`/`sync_binlog` (keep 1/1 unless you accept loss), `innodb_io_capacity` for SSDs, and `max_connections` together with a pool in the app."],
            ["How do you add a column or index to a 500 GB table without downtime?", "First check if it can be **INSTANT** (adding a column in 8.0.29+) or **INPLACE with LOCK=NONE** (most index adds). For anything else, use **gh-ost** or **pt-online-schema-change**: they build a shadow table, copy rows in chunks, keep it in sync, then swap names. Watch replication lag while it runs."]
          ]
        },
        {
          id: "mysql-vs-postgres", t: "MySQL vs PostgreSQL", level: "basic",
          tldr: "Both are mature open-source RDBMSs; MySQL is simpler with a clustered-PK engine and strong replication tooling, PostgreSQL is richer in SQL and extensions.",
          points: [
            "**Storage**: InnoDB clusters rows by PK and keeps old versions in **undo**. PostgreSQL stores rows in a **heap**, writes new tuple versions in place, and needs **VACUUM** to clean them.",
            "**Defaults**: MySQL uses REPEATABLE READ; PostgreSQL uses READ COMMITTED and has true SERIALIZABLE (SSI).",
            "**Features**: PostgreSQL has transactional DDL, many index types (GIN, GiST, BRIN), `JSONB` with GIN indexes, rich extensions (PostGIS, pgvector). MySQL has simpler ops, strong replication ecosystem (Group Replication, Vitess) and very fast PK lookups.",
            "**Replication**: MySQL replicates logical binlog events; PostgreSQL streams physical WAL (plus logical replication).",
            "**Syntax differences**: `AUTO_INCREMENT` vs `IDENTITY`/sequences, `ON DUPLICATE KEY UPDATE` vs `ON CONFLICT`, backtick vs double-quote identifiers."
          ],
          table: {
            title: "Quick comparison",
            head: ["Area", "MySQL (InnoDB)", "PostgreSQL"],
            rows: [
              ["Row storage", "Clustered by PK", "Heap + separate indexes"],
              ["MVCC old versions", "Undo log, purged automatically", "Dead tuples in table, VACUUM"],
              ["Default isolation", "REPEATABLE READ", "READ COMMITTED"],
              ["DDL in transactions", "Atomic per statement, implicit commit", "Fully transactional"],
              ["JSON", "JSON (binary), generated-column / multi-valued indexes", "JSONB with GIN indexes"],
              ["Index types", "B+tree, FULLTEXT, spatial (R-tree)", "B-tree, hash, GIN, GiST, SP-GiST, BRIN"],
              ["Upsert", "INSERT … ON DUPLICATE KEY UPDATE", "INSERT … ON CONFLICT DO UPDATE"],
              ["Scale-out", "Group Replication, Vitess", "Streaming replicas, Citus"],
              ["Extensibility", "Plugins, limited", "Extensions (PostGIS, pgvector, …)"],
              ["License", "GPLv2 (+ commercial)", "PostgreSQL License (permissive)"]
            ]
          },
          code: {
            title: "Recursive CTE works in both (portable, runs in SQLite)",
            src: `CREATE TABLE employees (id INT PRIMARY KEY, name TEXT, manager_id INT);
INSERT INTO employees VALUES (1,'CEO',NULL),(2,'CTO',1),(3,'Dev Lead',2),(4,'Dev',3),(5,'CFO',1);
WITH RECURSIVE chain AS (
  SELECT id, name, manager_id, 0 AS depth FROM employees WHERE id = 4
  UNION ALL
  SELECT e.id, e.name, e.manager_id, c.depth + 1
  FROM employees e JOIN chain c ON e.id = c.manager_id
)
SELECT depth, name FROM chain ORDER BY depth;`,
            out: `depth  name    
-----  --------
0      Dev     
1      Dev Lead
2      CTO     
3      CEO`
          },
          tips: [
            "MySQL upsert: `INSERT INTO t (id, n) VALUES (1, 1) AS new ON DUPLICATE KEY UPDATE n = t.n + new.n;` (row alias syntax, 8.0.19+; the older `VALUES(n)` form is deprecated).",
            "Don't argue 'which is better'; tie the choice to the workload, team skills and the managed services you have."
          ],
          qa: [
            ["MySQL vs PostgreSQL: how would you choose?", "Both are solid. **PostgreSQL** fits when you need advanced SQL, transactional DDL, rich types and indexes (JSONB/GIN, PostGIS, pgvector) or strict serializability. **MySQL** fits simple high-volume OLTP with fast PK access, mature replication and proven sharding (Vitess), and teams that already know it. Team experience and managed-service support often decide it."],
            ["How does MVCC differ between MySQL and PostgreSQL?", "InnoDB updates rows **in place** and keeps old versions in the **undo log**, which a purge thread cleans up. PostgreSQL writes a **new tuple version** in the table and leaves the old one as a dead tuple that **VACUUM** must remove. So PostgreSQL can suffer table bloat, and MySQL can suffer a large history list from long transactions."],
            ["Why might a query be fast in MySQL but slow in PostgreSQL (or the other way)?", "Different storage: MySQL's **clustered PK** makes PK range scans very cheap, while PostgreSQL may need a heap fetch per row. PostgreSQL has more join and index types and parallel query, so complex analytics are often better there. The optimizers and default isolation differ too, so always compare plans."]
          ]
        }
      ]
    }
  ]
});
