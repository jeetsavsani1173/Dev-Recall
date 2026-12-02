/* Dev Recall — PostgreSQL interview cheat sheet.
   Sources consulted: postgresql.org documentation and release notes (17, 18, 19), PgBouncer docs,
   Patroni docs, pgvector README, and common question lists (GeeksforGeeks, InterviewBit,
   roadmap.sh). Written in our own words. Every snippet with `out` is executed by
   tools/check.mjs (in SQLite, so only portable SQL carries `out`) and must print exactly that output. */
DR.register({
  id: "postgresql",
  module: "databases",
  title: "PostgreSQL",
  sub: "Architecture, MVCC & VACUUM, JSONB, indexes, query tuning, replication and ops",
  lang: "sql",
  intro: "PostgreSQL interviews go past plain SQL. Interviewers want to know **how Postgres works inside**: one process per connection, WAL, MVCC tuple versions and why VACUUM exists. Then they check practical skills: choosing an index type, reading `EXPLAIN ANALYZE`, JSONB, UPSERT, partitioning, replication and backups. Postgres-only snippets are shown without output; the few portable ones are run in SQLite to verify them. Read the 15-minute revision first, then switch to **Quiz** mode.",
  quick: [
    "**Process per connection**: the postmaster forks one backend process for every client. Connections are expensive (MBs each), so use a pooler like **PgBouncer** in transaction mode.",
    "**WAL** (write-ahead log): every change is written to the WAL and flushed before commit returns. Data pages are written later by the checkpointer and background writer. WAL drives crash recovery, replication and PITR.",
    "**MVCC**: an UPDATE writes a new row version. Each tuple has `xmin` (creating transaction) and `xmax` (deleting one). Readers never block writers and writers never block readers.",
    "Old row versions become **dead tuples**. **VACUUM** makes their space reusable, updates the visibility map and **freezes** old XIDs. `VACUUM FULL` rewrites the table under an exclusive lock.",
    "XIDs are 32-bit. If old rows are never frozen, **transaction ID wraparound** forces Postgres to stop accepting writes. Watch `age(datfrozenxid)` and kill long-running transactions.",
    "Default isolation is **Read Committed** (new snapshot per statement). **Repeatable Read** is snapshot isolation with no phantoms. **Serializable** uses SSI and can fail with `40001`, so retry.",
    "**JSONB** is parsed binary (no key order, no duplicates, indexable with GIN). **JSON** keeps the exact text. Default to JSONB.",
    "Index types: **B-tree** (default, equality + range + sort), **Hash** (= only), **GIN** (jsonb, arrays, full-text), **GiST** (geometry, ranges, nearest neighbour), **SP-GiST** (partitioned spaces), **BRIN** (huge, naturally ordered tables).",
    "**Partial** index (`WHERE status = 'pending'`), **expression** index (`lower(email)`), **covering** index (`INCLUDE (total)`) for index-only scans. Build in production with `CREATE INDEX CONCURRENTLY`.",
    "`EXPLAIN ANALYZE` runs the query. Compare **estimated vs actual rows**, multiply time by `loops`, and look for big Seq Scans, disk sorts and misestimates.",
    "Since PG12, simple CTEs are **inlined**. Use `AS MATERIALIZED` to force a fence, `NOT MATERIALIZED` to force inlining.",
    "**UPSERT**: `INSERT ... ON CONFLICT (key) DO UPDATE SET col = EXCLUDED.col` is atomic. `RETURNING` gives back written rows. `MERGE` (PG15+) handles insert/update/delete from a source in one statement.",
    "Use `GENERATED ALWAYS AS IDENTITY` instead of `serial`. Sequences are **not transactional**, so gaps are normal.",
    "**Declarative partitioning** by range, list or hash. The planner prunes partitions, and dropping an old partition is much cheaper than a big DELETE.",
    "**Streaming replication** copies WAL bytes (whole cluster, read-only replicas). **Logical replication** sends row changes per table (cross-version). **Patroni** automates failover.",
    "Backups: `pg_dump` is a logical snapshot of one database. A base backup plus archived WAL gives **point-in-time recovery**. Use pgBackRest, Barman or WAL-G in production."
  ],
  groups: [
    {
      g: "Architecture & Connections",
      items: [
        {
          id: "architecture", t: "Process architecture, shared buffers & WAL", level: "basic",
          tldr: "One OS process per connection, a shared buffer cache, and a write-ahead log that makes commits durable.",
          points: [
            "The **postmaster** (the main `postgres` process) listens on port 5432. For every new client it **forks a backend process** that serves only that connection.",
            "All backends share memory: **shared_buffers** (the page cache, 8 KB pages), WAL buffers and lock tables. Per-backend memory such as `work_mem` is used for each sort or hash step, so it can be allocated many times per query.",
            "**WAL**: a change is first written to the write-ahead log. At commit the WAL is flushed (`fsync`) to disk. Changed data pages (dirty pages) stay in memory and are written later.",
            "The **checkpointer** writes all dirty pages at a checkpoint (by `checkpoint_timeout` or `max_wal_size`). After that, older WAL is not needed for crash recovery. The **background writer** trickles dirty pages out between checkpoints.",
            "Other background processes: **walwriter**, **autovacuum launcher and workers**, **archiver** (copies WAL for PITR), **walsender/walreceiver** (replication), the logical replication launcher, and parallel query workers. PG18 also added I/O worker processes for asynchronous I/O.",
            "Postgres also relies on the **OS page cache**, so data is often cached twice. A common start is about 25% of RAM for `shared_buffers` and `effective_cache_size` set near the total cache available."
          ],
          table: {
            title: "Key processes",
            head: ["Process", "Job", "Interview hook"],
            rows: [
              ["postmaster", "Accepts connections, forks backends, restarts children after a crash", "Parent of everything"],
              ["backend", "Parses, plans and executes queries for one client", "Why connections are costly"],
              ["checkpointer", "Flushes dirty pages at checkpoints", "Too-frequent checkpoints cause I/O spikes"],
              ["background writer", "Writes some dirty pages ahead of time", "Keeps clean buffers available"],
              ["walwriter", "Flushes WAL buffers regularly", "Helps async commits"],
              ["autovacuum", "Vacuums and analyzes tables", "Prevents bloat and wraparound"],
              ["archiver", "Copies finished WAL segments to an archive", "Needed for PITR"],
              ["walsender", "Streams WAL to replicas", "One per replica or slot consumer"]
            ]
          },
          code: {
            title: "Look at the running processes and memory settings",
            src: `-- One row per backend and background process
SELECT pid, backend_type, state, left(query, 40) AS query
FROM pg_stat_activity
ORDER BY backend_type;

SHOW shared_buffers;        -- e.g. 128MB default, often ~25% of RAM
SHOW work_mem;              -- per sort/hash node, per backend
SHOW max_connections;       -- default 100

-- Force a checkpoint (superuser), e.g. before a planned shutdown
CHECKPOINT;`
          },
          tips: [
            "Raising `max_connections` to thousands is a classic mistake. Each backend uses memory and adds lock and snapshot overhead. Add a pooler instead.",
            "A big `work_mem` times many connections times several sort nodes can exhaust RAM. Raise it per session or per role for heavy reports."
          ],
          qa: [
            ["Describe the PostgreSQL process architecture.", "Postgres uses a **process-per-connection** model. The postmaster listens for connections and forks a dedicated backend process for each client. Backends talk to each other through **shared memory**: shared buffers, WAL buffers and the lock table.\nBackground processes do the housekeeping: checkpointer, background writer, walwriter, autovacuum, archiver and the WAL senders for replication."],
            ["What is the WAL and why does it exist?", "The **write-ahead log** is an append-only log of every change. The rule is: log first, data pages later. At commit only the WAL has to be flushed, which is a fast sequential write.\nAfter a crash, Postgres replays the WAL from the last checkpoint to rebuild the pages. The same WAL stream powers streaming replication, logical decoding and point-in-time recovery."],
            ["What does a checkpoint do, and what goes wrong if checkpoints are too frequent?", "A **checkpoint** writes all dirty buffers to disk and records a point from which recovery can start, so older WAL can be recycled.\nIf checkpoints happen too often (small `max_wal_size`), you get I/O spikes. You also get more WAL, because the first change to each page after a checkpoint writes a **full page image**. Check the logs for 'checkpoints are occurring too frequently' and raise `max_wal_size`."],
            ["Why is shared_buffers not set to 80% of RAM like some other databases?", "Postgres uses **buffered I/O** and relies on the OS page cache as a second cache layer. A huge `shared_buffers` duplicates data and leaves less memory for the OS cache and for per-query `work_mem`. About 25% of RAM is the usual starting point, then you tune from measurements."]
          ],
          hood: {
            impl: "A commit is durable once its WAL record is on disk. The data file pages catch up later.",
            diagram: `client ──► postmaster ──fork──► backend (one per connection)
                                   │
              ┌────────────────────▼────────────────────┐
              │ shared memory                           │
              │ ┌───────────────┐   ┌─────────────────┐ │
              │ │ shared_buffers│   │   WAL buffers   │ │
              │ │ (8 KB pages)  │   │                 │ │
              │ └───────┬───────┘   └────────┬────────┘ │
              └─────────┼────────────────────┼──────────┘
        checkpointer /  │                    │  walwriter /
        bgwriter        ▼                    ▼  commit fsync
              ┌──────────────────┐   ┌──────────────────┐
              │ data files (heap,│   │ pg_wal segments  │──► archiver,
              │ indexes)         │   │ (16 MB each)     │    walsender
              └──────────────────┘   └──────────────────┘`,
            points: [
              "Commit = WAL record flushed. With `synchronous_commit = off` the commit returns before the flush, so you may lose the last few transactions on a crash, but the data never becomes corrupt.",
              "Crash recovery starts at the last checkpoint's redo point and replays WAL forward.",
              "`full_page_writes` protects against torn pages: the first change to a page after a checkpoint logs the whole page."
            ]
          }
        },
        {
          id: "pooling", t: "Connection pooling & PgBouncer", level: "mid",
          tldr: "Backends are heavy, so put a pooler in front and share a small set of server connections among many clients.",
          points: [
            "Each connection is a process using several MB, and many idle connections still slow down snapshots. Good throughput usually comes from a **small number of active connections**, often a few per CPU core.",
            "**PgBouncer** is a lightweight proxy. Clients connect to it, and it hands out real server connections from a pool.",
            "**Session mode**: a server connection belongs to the client until it disconnects. Everything works, but it saves little.",
            "**Transaction mode**: a server connection is lent only for one transaction. This gives the biggest win, but session state breaks: `SET`, `LISTEN`, session advisory locks, `WITH HOLD` cursors and SQL-level `PREPARE`.",
            "**Statement mode**: like transaction mode, but multi-statement transactions are not allowed. It is rarely used.",
            "PgBouncer 1.21+ can track **protocol-level prepared statements** in transaction mode when `max_prepared_statements` is set above zero. App-side pools (HikariCP and similar) still help, but they do not share connections across app instances."
          ],
          table: {
            title: "PgBouncer pooling modes",
            head: ["Mode", "Server conn released", "Breaks", "Use when"],
            rows: [
              ["session", "When the client disconnects", "Nothing", "Legacy apps needing session features"],
              ["transaction", "At COMMIT/ROLLBACK", "SET, LISTEN, session advisory locks, SQL PREPARE, WITH HOLD cursors", "Web apps, serverless, many app instances"],
              ["statement", "After each statement", "Multi-statement transactions too", "Autocommit-only workloads"]
            ]
          },
          code: {
            title: "pgbouncer.ini essentials",
            lang: "text",
            src: `[databases]
appdb = host=10.0.0.5 port=5432 dbname=appdb

[pgbouncer]
listen_port = 6432
pool_mode = transaction
max_client_conn = 5000        ; clients PgBouncer accepts
default_pool_size = 20        ; server connections per user/db pair
max_prepared_statements = 200 ; protocol-level prepared statements in transaction mode
auth_type = scram-sha-256`
          },
          tips: [
            "In transaction mode use `SET LOCAL` (it lasts only for the transaction) instead of `SET`, for example for a tenant id used by row-level security.",
            "Put a pooler in front of serverless functions or Kubernetes pods that scale out. Otherwise each pod's own pool multiplies the connection count."
          ],
          qa: [
            ["Why does PostgreSQL need an external connection pooler?", "Because of the **process-per-connection** model. Each connection costs a fork, several MB of memory and overhead in snapshot and lock management. Thousands of mostly idle connections waste RAM and slow down active ones.\nA pooler like PgBouncer lets thousands of clients share a few dozen server connections."],
            ["Compare PgBouncer's session, transaction and statement pooling.", "**Session**: a server connection stays with the client for the whole session. It is safe but saves little.\n**Transaction**: the connection is returned after every transaction. It saves the most, but session state such as `SET`, `LISTEN`, SQL `PREPARE` and session advisory locks does not work.\n**Statement**: the connection is returned after each statement, so multi-statement transactions are forbidden."],
            ["You switched to transaction pooling and see 'prepared statement does not exist' errors. Why, and how do you fix it?", "The driver prepared a statement on one server connection, but the next transaction ran on a different one. Fixes: upgrade to PgBouncer 1.21+ and set **max_prepared_statements** so PgBouncer tracks protocol-level prepares, or turn off server-side prepares in the driver (for example `prepareThreshold=0` in pgJDBC)."]
          ]
        }
      ]
    },
    {
      g: "MVCC, VACUUM & Transactions",
      items: [
        {
          id: "mvcc", t: "MVCC, snapshots & isolation levels", level: "mid",
          tldr: "Every UPDATE writes a new tuple version tagged with transaction IDs, and each transaction sees the versions its snapshot allows.",
          points: [
            "Every row version (**tuple**) has hidden columns: `xmin` (the XID that inserted it), `xmax` (the XID that deleted or locked it, 0 if none) and `ctid` (its physical location).",
            "**INSERT** creates a tuple with `xmin`. **DELETE** sets `xmax`. **UPDATE** does both: it marks the old version with `xmax` and inserts a new version. Old versions stay in the table until VACUUM.",
            "A **snapshot** records which transactions were committed when it was taken. A tuple is visible if its `xmin` committed before the snapshot and its `xmax` did not.",
            "So **readers do not block writers and writers do not block readers**. Two writers on the same row still wait for each other through row locks.",
            "**Read Committed** (default) takes a new snapshot for every statement. **Repeatable Read** takes one snapshot for the whole transaction. **Serializable** adds SSI checks on top of Repeatable Read.",
            "Read Uncommitted behaves like Read Committed in Postgres, so dirty reads never happen. Repeatable Read also prevents phantoms, which is stronger than the SQL standard requires."
          ],
          table: {
            title: "Isolation levels in PostgreSQL",
            head: ["Level", "Snapshot", "Prevents", "Still possible"],
            rows: [
              ["Read Uncommitted", "Same as Read Committed", "Dirty reads", "Non-repeatable reads, phantoms"],
              ["Read Committed (default)", "New per statement", "Dirty reads", "Non-repeatable reads, phantoms, lost updates in read-modify-write"],
              ["Repeatable Read", "One per transaction", "Dirty, non-repeatable reads, phantoms", "Write skew; concurrent update raises 40001"],
              ["Serializable (SSI)", "One per transaction + conflict tracking", "All anomalies incl. write skew", "Serialization failures (40001) to retry"]
            ]
          },
          code: [
            {
              title: "See tuple versions with xmin / xmax / ctid",
              src: `CREATE TABLE acct (id int PRIMARY KEY, balance int);
INSERT INTO acct VALUES (1, 100);
SELECT xmin, xmax, ctid, * FROM acct;   -- e.g. xmin=741 xmax=0 ctid=(0,1)

UPDATE acct SET balance = 90 WHERE id = 1;
SELECT xmin, xmax, ctid, * FROM acct;   -- new version: xmin=742 ctid=(0,2)
-- (0,1) is now a dead tuple until VACUUM removes it

SELECT txid_current();                  -- PG13+: pg_current_xact_id()`
            },
            {
              title: "Repeatable Read and the retry rule",
              src: `BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM acct WHERE id = 1;   -- snapshot taken here
-- another session commits: UPDATE acct SET balance = 50 WHERE id = 1;
SELECT balance FROM acct WHERE id = 1;   -- still the old value
UPDATE acct SET balance = balance - 10 WHERE id = 1;
-- ERROR: could not serialize access due to concurrent update (SQLSTATE 40001)
ROLLBACK;                                -- app must retry the whole transaction`
            }
          ],
          tips: [
            "Read-modify-write in Read Committed can **lose updates**. Use `UPDATE ... SET x = x + 1`, `SELECT ... FOR UPDATE`, or a higher isolation level with retries.",
            "Any code that uses Repeatable Read or Serializable must **retry on SQLSTATE 40001** (and 40P01 for deadlocks)."
          ],
          qa: [
            ["How does MVCC work in PostgreSQL?", "Postgres keeps **multiple versions** of each row in the table itself. Each tuple stores `xmin` (who created it) and `xmax` (who deleted it). An UPDATE marks the old tuple with `xmax` and inserts a new one.\nEach statement or transaction gets a **snapshot**, and visibility rules decide which version it sees. Because readers just pick the right version, they never take locks that block writers."],
            ["What is the default isolation level, and what anomalies can happen in it?", "**Read Committed**. Each statement sees data committed before that statement began. So two reads in one transaction can differ (non-repeatable read, phantom). A read-then-write pattern can also lose a concurrent update. Use atomic updates, `FOR UPDATE` locks, or a stronger level."],
            ["What is write skew and which level prevents it?", "Two transactions read an overlapping set of data, make decisions from it, and write **different rows**. Example: two doctors each see that someone else is on call and both go off call. Neither write conflicts directly, so **Repeatable Read allows it**.\nOnly **Serializable** (SSI) detects the read/write dependency and aborts one transaction with 40001."],
            ["What is a HOT update?", "A **Heap-Only Tuple** update happens when no indexed column changes and the new version fits on the **same page**. Postgres then adds no new index entries. Index lookups follow a chain on the page instead.\nIt cuts index bloat and write load. Leaving free space with a lower `fillfactor` (for example 90) makes HOT updates more likely on frequently updated tables."]
          ],
          hood: {
            impl: "Visibility is decided per tuple by comparing xmin/xmax with the reader's snapshot.",
            diagram: `heap page 0 of table acct
┌──────────────────────────────────────────────────┐
│ ctid (0,1)  xmin=741  xmax=742  balance=100      │ ◄ dead once
│                                     │            │   742 commits
│                                     ▼ t_ctid     │
│ ctid (0,2)  xmin=742  xmax=0      balance=90     │ ◄ live version
└──────────────────────────────────────────────────┘

snapshot of a reader that started before 742 committed:
  xmin 741 committed ✓  xmax 742 in progress → sees balance=100
snapshot of a reader that started after 742 committed:
  (0,1) xmax 742 committed ✗   (0,2) xmin 742 ✓ → sees balance=90`,
            points: [
              "Commit status of each XID is stored in the commit log (`pg_xact`). Hint bits on the tuple cache the answer so later readers skip the lookup.",
              "An old tuple can be removed only when no running snapshot can still see it. That is why one long transaction holds back cleanup for the whole database.",
              "`SELECT ... FOR UPDATE` also writes `xmax` (as a lock marker). That is why row locks create small writes."
            ]
          }
        },
        {
          id: "vacuum", t: "VACUUM, autovacuum, bloat & XID wraparound", level: "adv",
          tldr: "VACUUM recycles dead tuples and freezes old ones. If it falls behind, you get bloat, and in the worst case a wraparound shutdown.",
          points: [
            "**Plain VACUUM** marks dead tuple space as reusable, cleans index entries, updates the **free space map** and the **visibility map**. It runs alongside reads and writes and does not usually shrink the file.",
            "**VACUUM FULL** rewrites the table into a new file and gives space back to the OS, but it holds an **ACCESS EXCLUSIVE** lock. Online options: the `pg_repack` extension, or `REPACK (CONCURRENTLY)` in PG19.",
            "**ANALYZE** refreshes planner statistics. Autovacuum runs both. A table is vacuumed after about `autovacuum_vacuum_threshold` (50) + `autovacuum_vacuum_scale_factor` (0.2) × rows dead tuples, which is too lazy for huge tables, so tune per table.",
            "**Bloat** is dead or empty space that stays in tables and indexes. Causes: autovacuum that is too slow, **long-running or idle-in-transaction sessions**, forgotten replication slots and old prepared transactions. All of these hold back the cleanup horizon.",
            "**XID wraparound**: transaction IDs are 32-bit, and comparisons use a window of about 2 billion. **Freezing** marks old tuples as visible to everyone, so their XIDs can be reused. When a table's age reaches `autovacuum_freeze_max_age` (200 million), an aggressive anti-wraparound vacuum runs, even if autovacuum is turned off.",
            "If freezing still cannot keep up, Postgres warns, and close to the limit it **refuses new XIDs** (no writes) until you vacuum. This is a real production outage pattern.",
            "The **visibility map** marks all-visible pages. Index-only scans and vacuum use it to skip pages. Recent versions sped up vacuum: lower memory use for dead-tuple storage in PG17, and parallel index processing for autovacuum in PG19."
          ],
          table: {
            title: "VACUUM variants",
            head: ["Command", "Lock", "Reclaims to OS?", "Use for"],
            rows: [
              ["VACUUM", "SHARE UPDATE EXCLUSIVE (reads/writes continue)", "Only empty pages at the end", "Routine cleanup (autovacuum does this)"],
              ["VACUUM (FREEZE)", "Same", "No", "Proactive freezing, e.g. after bulk loads"],
              ["VACUUM ANALYZE", "Same", "No", "Cleanup plus fresh planner stats"],
              ["VACUUM FULL", "ACCESS EXCLUSIVE (blocks everything)", "Yes, full rewrite", "Severe bloat in a maintenance window"],
              ["pg_repack / REPACK CONCURRENTLY", "Short exclusive lock at the swap", "Yes", "Online bloat removal"]
            ]
          },
          code: [
            {
              title: "Find tables that need vacuum, and wraparound risk",
              src: `-- Dead tuples and last (auto)vacuum per table
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum, last_autoanalyze
FROM pg_stat_user_tables
ORDER BY n_dead_tup DESC
LIMIT 10;

-- XID age per database (alarm well before ~2 billion)
SELECT datname, age(datfrozenxid) AS xid_age
FROM pg_database ORDER BY xid_age DESC;

-- What is holding back cleanup?
SELECT pid, state, xact_start, left(query, 50)
FROM pg_stat_activity
WHERE xact_start < now() - interval '15 minutes';
SELECT slot_name, active, restart_lsn FROM pg_replication_slots;`
            },
            {
              title: "Tune autovacuum for one hot, large table",
              src: `ALTER TABLE events SET (
  autovacuum_vacuum_scale_factor = 0.01,   -- vacuum after 1% dead, not 20%
  autovacuum_analyze_scale_factor = 0.02,
  autovacuum_vacuum_cost_limit = 2000      -- let it work faster
);

-- Guard rails against sessions that hold snapshots open
ALTER DATABASE appdb SET idle_in_transaction_session_timeout = '5min';`
            }
          ],
          tips: [
            "Never disable autovacuum to 'save I/O'. Make it **more aggressive** on busy tables instead.",
            "DELETE does not shrink a table. For time-based purges use partitions and `DROP`/`DETACH` the old ones.",
            "An inactive replication slot keeps both WAL and the xmin horizon. Monitor slots and set `max_slot_wal_keep_size`."
          ],
          qa: [
            ["Why does PostgreSQL need VACUUM?", "Because of MVCC. UPDATEs and DELETEs leave **dead tuples** in the table. VACUUM removes them once no snapshot can see them, so the space can be reused. It also updates the visibility map (for index-only scans), refreshes the free space map, and **freezes** old tuples to prevent XID wraparound."],
            ["Difference between VACUUM and VACUUM FULL?", "**VACUUM** marks dead space as reusable inside the file and runs alongside normal traffic. **VACUUM FULL** copies live rows into a new file, rebuilds indexes and returns space to the OS, but it locks the table completely for the whole time.\nUse FULL only for severe bloat in a maintenance window, or use pg_repack / REPACK CONCURRENTLY online."],
            ["What is transaction ID wraparound and how do you prevent it?", "XIDs are **32-bit** and compared in a circle, so a row's XID can only be about 2 billion transactions old before it would look like it is 'in the future'. VACUUM prevents this by **freezing** old tuples.\nPrevention: keep autovacuum healthy, avoid long transactions and stale replication slots, and alert on `age(datfrozenxid)` (for example above 1 billion). If you ignore it, Postgres stops assigning XIDs and accepts no writes until a vacuum finishes."],
            ["Autovacuum is running but the table keeps growing. What do you check?", "First, what holds back the **xmin horizon**: long or idle-in-transaction sessions, abandoned replication slots, prepared transactions, or replicas with `hot_standby_feedback`. Dead tuples cannot be removed while something can still see them.\nThen check whether autovacuum is too slow: the scale factor is too high for a big table, the cost limit throttles it, or too few workers. Tune per table and check `n_dead_tup` and `last_autovacuum` again."]
          ],
          hood: {
            impl: "XIDs live on a circle. Freezing takes old tuples out of the comparison so the counter can go around safely.",
            diagram: `            current XID
                 │
      ┌──────────▼──────────┐
      │ ~2^31 in the past   │  ◄ visible as "older"
      │ (must be frozen     │
      │  before they look   │
      │  like the future)   │
      └──────────┬──────────┘
                 │ wraps at 2^32
      ┌──────────▼──────────┐
      │ ~2^31 in the future │
      └─────────────────────┘

age(relfrozenxid) ─► 200M  autovacuum_freeze_max_age: forced vacuum
                 ─► ~2B   warnings, then no new XIDs (writes stop)`,
            points: [
              "Each table records `relfrozenxid`, the oldest unfrozen XID it may contain. Each database records `datfrozenxid`.",
              "A frozen tuple counts as committed in the past for every snapshot, whatever its stored XID.",
              "The visibility map's all-frozen bit lets later aggressive vacuums skip pages that are already frozen."
            ]
          }
        }
      ]
    },
    {
      g: "Data Types & JSON",
      items: [
        {
          id: "data-types", t: "Data types that interviewers ask about", level: "basic",
          tldr: "Pick exact types: numeric for money, timestamptz for time, text for strings, jsonb for documents, uuid or bigint for keys.",
          points: [
            "**numeric** is exact decimal with large precision, but slower. **real/double precision** are IEEE floats: fast, but `0.1 + 0.2` is not exactly `0.3`. Store money as `numeric(12,2)` or as integer cents.",
            "**text vs varchar(n) vs char(n)**: `text` and `varchar` are stored the same way and perform the same. `varchar(n)` only adds a length check. `char(n)` pads with spaces and is almost never what you want.",
            "**timestamptz** stores an absolute instant (in UTC) and converts to the session time zone on display. Plain `timestamp` has no zone. Default to `timestamptz`.",
            "**uuid** is a 16-byte type. `gen_random_uuid()` (v4) is built in since PG13. `uuidv7()` (PG18) gives **time-ordered** UUIDs that index much better than random v4.",
            "**enum** types are ordered and small. Adding a value is easy (`ALTER TYPE ... ADD VALUE`), but removing or renaming is painful. A lookup table or a CHECK constraint is more flexible.",
            "**Arrays** (`int[]`, `text[]`) are good for tags. Query them with `ANY`, `@>` and `&&`, and index them with GIN. **Range types** (`int4range`, `tstzrange`, `daterange`, and multiranges since PG14) model intervals. With a GiST **exclusion constraint** they can block overlapping bookings."
          ],
          table: {
            title: "Common choices",
            head: ["Need", "Use", "Avoid", "Why"],
            rows: [
              ["Money", "`numeric(12,2)` or bigint cents", "`real`, `double`, `money`", "Floats round; `money` depends on locale"],
              ["Strings", "`text` (+ CHECK if needed)", "`char(n)`", "No speed gain; padding surprises"],
              ["Timestamps", "`timestamptz`", "`timestamp` for events", "Time zone bugs"],
              ["Primary keys", "`bigint` identity or `uuid` (v7)", "`int` on big tables, random v4 on hot inserts", "Overflow; index page splits"],
              ["Documents", "`jsonb`", "`json` (unless exact text matters)", "Indexable, faster to query"],
              ["Intervals", "`tstzrange` / `daterange`", "Two columns plus app checks", "Operators + exclusion constraints"]
            ]
          },
          code: [
            {
              title: "Exact vs floating point (portable, runs in SQLite)",
              src: `SELECT 0.1 + 0.2 = 0.3     AS float_equal,
       (0.1 + 0.2) - 0.3   AS float_error,
       (10 + 20) = 30      AS cents_equal;   -- money as integer cents`,
              out: `float_equal  float_error           cents_equal
-----------  --------------------  -----------
0            5.55111512312578e-17  1`
            },
            {
              title: "UUID, enum, array and range (PostgreSQL)",
              src: `CREATE TYPE order_status AS ENUM ('new', 'paid', 'shipped');

CREATE TABLE orders (
  id      uuid PRIMARY KEY DEFAULT uuidv7(),     -- PG18; gen_random_uuid() before
  status  order_status NOT NULL DEFAULT 'new',
  tags    text[] NOT NULL DEFAULT '{}',
  total   numeric(12,2) NOT NULL CHECK (total >= 0),
  created timestamptz NOT NULL DEFAULT now()
);
SELECT * FROM orders WHERE 'gift' = ANY(tags);    -- or tags @> '{gift}'

-- No two bookings of the same room may overlap
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE booking (
  room   int,
  during tstzrange,
  EXCLUDE USING gist (room WITH =, during WITH &&)
);`
            }
          ],
          tips: [
            "`varchar(255)` is a MySQL habit. In Postgres the number has no performance meaning. Use `text` with a CHECK if you need a limit.",
            "`ALTER TYPE ... ADD VALUE` works, but on older versions it could not run inside a transaction block. Check this when migrations wrap everything in a transaction."
          ],
          qa: [
            ["numeric vs double precision: when do you use each?", "**numeric** is exact base-10 arithmetic. Use it for money and anything that must add up exactly. **double precision** is a binary float. It is much faster and fine for measurements and scientific values, but it has rounding error. Never compare floats for equality."],
            ["text vs varchar(n) vs char(n) in Postgres?", "`text` and `varchar` have the **same storage and speed**. `varchar(n)` just enforces a maximum length. `char(n)` pads with spaces up to n, which causes comparison surprises and saves nothing. Most teams use `text` plus a CHECK constraint when a limit matters."],
            ["UUID vs bigint identity as a primary key?", "**bigint identity**: 8 bytes, sequential, compact indexes, but guessable and generated centrally. **UUID**: 16 bytes, can be generated anywhere (useful for distributed systems and merging data), and not guessable. Random v4 values insert into random index pages and cause page splits and cache misses.\nIf you want UUIDs, prefer **time-ordered v7** (`uuidv7()` in PG18)."],
            ["How would you stop double-booking a meeting room in the database?", "Store the slot as a **tstzrange** and add an **exclusion constraint**: `EXCLUDE USING gist (room WITH =, during WITH &&)` (with the btree_gist extension for the `=` on room). The database then rejects any overlapping range for the same room, even under concurrency. App-level checks cannot guarantee that."]
          ]
        },
        {
          id: "identity-sequences", t: "Sequences, serial & identity columns", level: "basic",
          tldr: "Identity columns are the SQL-standard replacement for serial. Both use a sequence, and sequences never roll back.",
          points: [
            "A **sequence** is a special one-row object that hands out numbers with `nextval()`. It is fast because it is **not transactional**: a rolled-back insert still uses up its number, so gaps are normal.",
            "**serial / bigserial** is shorthand: an int column, a sequence owned by it, and `DEFAULT nextval(...)`. It is not a real type, and its permissions and dumps behave a little oddly.",
            "**Identity columns** (PG10+): `GENERATED ALWAYS AS IDENTITY` rejects manual values unless you write `OVERRIDING SYSTEM VALUE`. `GENERATED BY DEFAULT AS IDENTITY` lets you supply values.",
            "Use **bigint** for keys on tables that can grow. Running out of int4 (about 2.1 billion) is a known outage story.",
            "After bulk loading explicit ids, move the sequence with `setval` or `ALTER TABLE ... ALTER COLUMN id RESTART WITH`. Otherwise you get duplicate-key errors later.",
            "Sequences are not replicated by logical replication before PG19, which added sequence replication. Before that, sync them by hand during cutovers."
          ],
          code: {
            src: `CREATE TABLE users (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE
);
INSERT INTO users (email) VALUES ('a@x.io') RETURNING id;   -- 1

-- Manual id is rejected for ALWAYS identity...
INSERT INTO users (id, email) VALUES (100, 'b@x.io');        -- ERROR
-- ...unless you say so explicitly (e.g. data migration)
INSERT INTO users (id, email) OVERRIDING SYSTEM VALUE VALUES (100, 'b@x.io');

-- Fix the sequence after loading explicit ids
SELECT setval(pg_get_serial_sequence('users', 'id'), (SELECT max(id) FROM users));

BEGIN; INSERT INTO users (email) VALUES ('c@x.io'); ROLLBACK;
INSERT INTO users (email) VALUES ('d@x.io') RETURNING id;    -- 102: 101 is a gap`
          },
          tips: [
            "Never use sequence values as 'number of rows' or rely on them having no gaps. For invoice numbers without gaps, use a counter row locked with `SELECT ... FOR UPDATE`.",
            "With ON CONFLICT, the sequence is consumed even when the row is not inserted. Heavy upsert traffic burns through ids quickly."
          ],
          qa: [
            ["serial vs identity column?", "Both are backed by a sequence. **serial** is a Postgres shorthand that creates a sequence and a default. **Identity** is SQL-standard and more tightly bound to the column: `GENERATED ALWAYS` blocks accidental manual ids, and ownership and permissions are handled for you. Prefer identity for new tables."],
            ["Why are there gaps in my ids?", "**nextval is never rolled back.** This is intentional so that concurrent transactions never wait on each other for a number. Rolled-back inserts, failed inserts, ON CONFLICT and the sequence cache after a crash all leave gaps. Ids are unique, not continuous."],
            ["How do you get the id of a row you just inserted?", "Use `INSERT ... RETURNING id`. It is one round trip and safe under concurrency. `currval()` also works within the same session, but RETURNING is cleaner and works for multi-row inserts."]
          ]
        },
        {
          id: "jsonb", t: "JSONB, operators & GIN indexes", level: "mid",
          tldr: "JSONB stores parsed binary JSON that you can query with operators and index with GIN. JSON just keeps the text.",
          points: [
            "**json** stores the input text exactly: whitespace, key order and duplicate keys. It is parsed again on every access. **jsonb** is decomposed binary: keys are sorted and deduplicated (the last one wins), it is a little slower to write and much faster to query.",
            "Access: `->` returns jsonb, `->>` returns text, `#>` / `#>>` follow a path, and subscripting `data['a']['b']` works since PG14.",
            "Tests: `@>` contains, `<@` is contained by, `?` key exists, `?|` any key, `?&` all keys, `@?` / `@@` jsonpath.",
            "Modify: `||` merges, `-` removes a key, `#-` removes a path, `jsonb_set()` sets a path. Every update writes a whole new row version, so huge documents that change often are costly.",
            "**GIN** with the default `jsonb_ops` supports `?`, `?|`, `?&`, `@>`, `@?` and `@@`. `jsonb_path_ops` supports only `@>`, `@?` and `@@`, but it is smaller and faster for containment.",
            "For one hot key, a **B-tree expression index** on `(data->>'email')` beats GIN. PG17 added SQL/JSON `JSON_TABLE()` to turn JSON into rows and columns."
          ],
          table: {
            title: "JSONB operators",
            head: ["Operator", "Meaning", "Example", "GIN (jsonb_ops)?"],
            rows: [
              ["`->` / `->>`", "Get field as jsonb / text", "`data->>'email'`", "No (use expression index)"],
              ["`#>>`", "Get path as text", "`data #>> '{address,city}'`", "No"],
              ["`@>`", "Left contains right", "`data @> '{\"plan\":\"pro\"}'`", "Yes"],
              ["`?`", "Top-level key exists", "`data ? 'coupon'`", "Yes"],
              ["`?|` / `?&`", "Any / all keys exist", "`data ?| array['a','b']`", "Yes"],
              ["`@?` / `@@`", "jsonpath exists / predicate", "`data @? '$.items[*] ? (@.qty > 5)'`", "Yes"],
              ["`||` / `-`", "Merge / remove key", "`data - 'tmp'`", "n/a (modifies)"]
            ]
          },
          code: [
            {
              title: "Query and index JSONB (PostgreSQL)",
              src: `CREATE TABLE events (
  id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  data jsonb NOT NULL
);
INSERT INTO events (data) VALUES
  ('{"type":"signup","user":{"id":7,"plan":"pro"},"tags":["web"]}');

SELECT data->'user'->>'plan'      AS plan,      -- 'pro' (text)
       data #>> '{user,id}'       AS user_id,   -- '7'
       data['tags'][0]            AS first_tag  -- PG14 subscripting
FROM events
WHERE data @> '{"type":"signup"}';              -- containment, GIN-able

CREATE INDEX events_data_gin ON events USING gin (data jsonb_path_ops);
CREATE INDEX events_user_id ON events (((data #>> '{user,id}')::int));

UPDATE events SET data = jsonb_set(data, '{user,plan}', '"team"')
WHERE id = 1;`
            },
            {
              title: "JSON vs JSONB normalisation",
              src: `SELECT '{"b":1, "a":2, "a":3}'::json  AS j,    -- {"b":1, "a":2, "a":3}
       '{"b":1, "a":2, "a":3}'::jsonb AS jb;   -- {"a": 3, "b": 1}`
            }
          ],
          tips: [
            "`WHERE data->>'type' = 'signup'` does **not** use a GIN index. Write it as `data @> '{\"type\":\"signup\"}'` or add an expression index.",
            "If every row has the same keys and you filter or join on them, make them **real columns**. JSONB has no per-key statistics, so the planner guesses."
          ],
          qa: [
            ["JSON vs JSONB?", "**json** keeps the exact text (whitespace, key order, duplicate keys) and is re-parsed on every read. **jsonb** stores a parsed binary form: keys are deduplicated and reordered, and inserts are slightly slower, but it supports containment and existence operators and **GIN indexing**. Use jsonb unless you must keep the original text exactly."],
            ["Which index would you use to speed up queries on a JSONB column?", "It depends on the query. For containment or key-existence searches across many keys, use a **GIN index** (`jsonb_path_ops` if you only need `@>`, because it is smaller). For equality or range on one known field, use a **B-tree expression index** on `(data->>'field')`, which is smaller and supports sorting."],
            ["When should data NOT go into JSONB?", "When fields are fixed and queried often, take part in joins or foreign keys, need constraints, or are updated often in large documents. Columns get statistics, types and constraints, and they are cheaper to update. JSONB fits sparse, variable attributes, payloads and event data."]
          ]
        }
      ]
    },
    {
      g: "Indexes & Query Performance",
      items: [
        {
          id: "index-types", t: "Index types: B-tree, Hash, GIN, GiST, SP-GiST, BRIN", level: "basic",
          tldr: "B-tree for almost everything. GIN for 'contains', GiST for geometry and overlap, BRIN for huge append-only tables.",
          points: [
            "**B-tree** (default): `= < <= > >= BETWEEN IN`, `IS NULL`, `LIKE 'abc%'` (with the C collation or `text_pattern_ops`), and ORDER BY. It is the only type that supports UNIQUE indexes.",
            "**Hash**: equality only. It has been crash-safe (WAL-logged) since PG10 and can be smaller than B-tree for long keys. It is rarely chosen.",
            "**GIN** (Generalized Inverted Index) maps each element to the rows that contain it. Use it for jsonb, arrays, full-text `tsvector` and trigram search. Lookups are fast, writes are slower (it uses a pending list, `fastupdate`).",
            "**GiST** is a balanced tree of bounding predicates. Use it for geometry (PostGIS), range overlap, nearest-neighbour `ORDER BY <->`, and exclusion constraints.",
            "**SP-GiST** is for space-partitioned structures (quadtrees, k-d trees, radix tries): points, IP ranges, text prefixes with uneven distribution.",
            "**BRIN** stores the min/max per block range. It is tiny (KBs for a TB table) and works when the column follows the physical order, such as `created_at` in an append-only log."
          ],
          table: {
            title: "Choosing an index type",
            head: ["Type", "Good for", "Operators", "Size / cost"],
            rows: [
              ["B-tree", "Scalars, sorting, unique keys", "`= < > BETWEEN`, prefix LIKE", "Medium; default choice"],
              ["Hash", "Equality on long values", "`=`", "Small; no ordering or unique"],
              ["GIN", "jsonb, arrays, full-text, trigrams", "`@> ? && @@`, `%` (pg_trgm)", "Large; slow writes, fast reads"],
              ["GiST", "Geometry, ranges, KNN, exclusion", "`&& <-> @> <@`", "Medium; lossy, rechecks rows"],
              ["SP-GiST", "Points, IPs, prefixes", "`<<`, `>>`, `^@`, KNN", "Medium; unbalanced data"],
              ["BRIN", "Huge, physically ordered tables", "`= < >` by block range", "Tiny; needs correlation"]
            ]
          },
          code: {
            src: `CREATE INDEX ON orders (customer_id, created_at DESC);     -- B-tree, multicolumn
CREATE INDEX ON sessions USING hash (token);                 -- equality only
CREATE INDEX ON products USING gin (tags);                    -- tags @> '{sale}'
CREATE INDEX ON stores USING gist (location);                 -- PostGIS / KNN
CREATE INDEX ON ip_log USING spgist (client_ip inet_ops);     -- inet ranges
CREATE INDEX ON metrics USING brin (recorded_at);             -- append-only time series

-- Production: build without blocking writes
CREATE INDEX CONCURRENTLY idx_orders_status ON orders (status);`
          },
          tips: [
            "Multicolumn B-tree: the **leftmost columns** matter most. `(a, b)` serves `a = ?` and `a = ? AND b = ?`. Before PG18 it rarely helped `b = ?` alone; PG18's **skip scan** can now use it when `a` has few distinct values.",
            "`CREATE INDEX CONCURRENTLY` cannot run in a transaction block, and if it fails it leaves an INVALID index that you must drop."
          ],
          qa: [
            ["What index types does PostgreSQL support and when do you use each?", "**B-tree** by default for equality, ranges, sorting and uniqueness. **Hash** for equality-only lookups. **GIN** for 'contains' queries on jsonb, arrays and full-text. **GiST** for geometric data, range overlaps, nearest-neighbour searches and exclusion constraints. **SP-GiST** for space-partitioned data such as points or IP prefixes. **BRIN** for very large tables where values follow the physical order, like timestamps in logs."],
            ["When does BRIN beat B-tree?", "When the table is huge and the column is **strongly correlated** with physical order, for example `created_at` in an append-only table. BRIN stores only min/max per block range, so it is thousands of times smaller and nearly free to maintain. If the data is randomly ordered, every range overlaps the search and BRIN becomes useless."],
            ["Why might Postgres ignore an index you created?", "The planner chose a cheaper plan. Typical reasons: the query returns a **large fraction** of rows, so a seq scan is cheaper; statistics are stale (run ANALYZE); the predicate does not match (a function on the column, implicit cast, `LIKE '%x'`, or a wrong collation for LIKE); the query does not use the leading column of a multicolumn index; or the table is small."]
          ]
        },
        {
          id: "index-variants", t: "Partial, expression & covering indexes", level: "mid",
          tldr: "Index only the rows you query, index the expression you filter on, and INCLUDE extra columns to get index-only scans.",
          points: [
            "**Partial index**: `CREATE INDEX ... WHERE status = 'pending'`. It is small and cheap to maintain. The query's WHERE must imply the index predicate.",
            "**Partial unique index** solves soft delete: `UNIQUE (email) WHERE deleted_at IS NULL` lets deleted rows reuse an email.",
            "**Expression index**: `CREATE INDEX ON users (lower(email))`. It is used only when the query uses the **same expression**. The function must be IMMUTABLE.",
            "**Covering index** (PG11+): `CREATE INDEX ON orders (customer_id) INCLUDE (total)`. The extra columns are stored in the leaf pages but are not part of the key, which enables **index-only scans**.",
            "Index-only scans still check the **visibility map**. If many pages are not all-visible (vacuum is behind), Postgres has to visit the heap anyway (`Heap Fetches` in EXPLAIN).",
            "Every index slows down writes, takes space and can prevent HOT updates. Find unused ones with `pg_stat_user_indexes.idx_scan = 0`."
          ],
          code: [
            {
              title: "Partial and expression indexes (portable, runs in SQLite)",
              src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, email TEXT, status TEXT, total NUMERIC);
CREATE INDEX idx_pending ON orders(id) WHERE status = 'pending';
CREATE INDEX idx_email_lower ON orders(lower(email));
EXPLAIN QUERY PLAN SELECT id FROM orders WHERE lower(email) = 'a@x.io';
EXPLAIN QUERY PLAN SELECT id FROM orders WHERE status = 'pending';
EXPLAIN QUERY PLAN SELECT id FROM orders WHERE email = 'a@x.io';`,
              out: `QUERY PLAN
\`--SEARCH orders USING COVERING INDEX idx_email_lower (<expr>=?)
QUERY PLAN
\`--SCAN orders USING COVERING INDEX idx_pending
QUERY PLAN
\`--SCAN orders`
            },
            {
              title: "The same ideas in PostgreSQL",
              src: `-- Soft delete: emails unique among live rows only
CREATE UNIQUE INDEX users_email_live ON users (email) WHERE deleted_at IS NULL;

-- Case-insensitive lookup
CREATE INDEX users_email_lower ON users (lower(email));
SELECT id FROM users WHERE lower(email) = lower($1);   -- uses it
SELECT id FROM users WHERE email ILIKE $1;             -- does not

-- Covering index -> Index Only Scan for this query
CREATE INDEX orders_cust_inc ON orders (customer_id) INCLUDE (total, created_at);
SELECT total, created_at FROM orders WHERE customer_id = 42;

-- Unused indexes since stats reset
SELECT indexrelname, idx_scan, pg_size_pretty(pg_relation_size(indexrelid))
FROM pg_stat_user_indexes WHERE idx_scan = 0;`
            }
          ],
          tips: [
            "A partial index with a parameter (`WHERE status = $1`) may not match under a generic prepared plan. Use the literal or separate queries.",
            "Do not INCLUDE large columns. They bloat the index, and very wide entries can fail to fit."
          ],
          qa: [
            ["What is a partial index and give a real use case.", "An index with a **WHERE clause**, so only matching rows are indexed. Use cases: queue tables (`WHERE status = 'pending'`) where you only search the small active set, or **uniqueness among live rows** for soft deletes (`UNIQUE (email) WHERE deleted_at IS NULL`)."],
            ["What is a covering index and how does INCLUDE differ from adding columns to the key?", "A **covering index** contains every column a query needs, so Postgres can answer from the index alone (**index-only scan**). Columns in INCLUDE are stored only in leaf pages. They do not affect ordering or uniqueness and cannot be searched on, so a UNIQUE (a) INCLUDE (b) index stays unique on `a` alone."],
            ["Your index-only scan shows high 'Heap Fetches'. Why?", "The visibility map does not mark those pages as **all-visible**, so Postgres must check the heap for each row. This usually means VACUUM is behind on a frequently updated table. Vacuum it, or make autovacuum more aggressive for that table."]
          ]
        },
        {
          id: "explain", t: "Reading EXPLAIN ANALYZE", level: "adv",
          tldr: "Read the plan tree from the inside out, compare estimated with actual rows, and find where time and buffers go.",
          points: [
            "`EXPLAIN` shows the plan with **estimates**. `EXPLAIN (ANALYZE, BUFFERS)` **runs** the query and adds actual times, rows, loops and buffer hits/reads. PG18 shows buffers by default with ANALYZE.",
            "`cost=0.43..8.45` is **startup..total** cost in planner units, not milliseconds. `rows` is the estimate, `actual rows` is the truth **per loop**. Multiply time and rows by `loops`.",
            "A large **estimate vs actual gap** (10× or more) is the main clue. It usually leads to a wrong join type or join order. Fix with ANALYZE, a higher statistics target, or `CREATE STATISTICS` for correlated columns.",
            "Scan nodes: **Seq Scan**, **Index Scan**, **Index Only Scan**, **Bitmap Index + Bitmap Heap Scan** (many rows from an index). Join nodes: **Nested Loop** (small outer side + indexed inner), **Hash Join** (large unsorted inputs), **Merge Join** (both sorted).",
            "Red flags: `Rows Removed by Filter` much larger than rows returned (missing index), `Sort Method: external merge  Disk` (raise `work_mem`), `Heap Fetches` on index-only scans, and Nested Loop with a huge number of loops.",
            "Wrap DML in `BEGIN; EXPLAIN ANALYZE ...; ROLLBACK;` because ANALYZE really executes the statement. Use `pg_stat_statements` to find which queries are worth explaining."
          ],
          table: {
            title: "Join strategies",
            head: ["Join", "How it works", "Best when", "Watch for"],
            rows: [
              ["Nested Loop", "For each outer row, probe the inner side", "Small outer side, index on inner", "Huge loop counts from bad estimates"],
              ["Hash Join", "Build a hash table on the smaller side, probe with the other", "Large equi-joins, no useful order", "Hash spills to disk ('Batches' > 1)"],
              ["Merge Join", "Walk two sorted inputs together", "Inputs already sorted (indexes)", "Extra Sort nodes if not sorted"]
            ]
          },
          code: {
            title: "A plan and how to read it",
            src: `EXPLAIN (ANALYZE, BUFFERS)
SELECT c.name, sum(o.total)
FROM customers c JOIN orders o ON o.customer_id = c.id
WHERE o.created_at >= now() - interval '7 days'
GROUP BY c.name;

-- HashAggregate  (cost=2250.10..2262.60 rows=1000 width=40)
--                (actual time=31.2..31.9 rows=812 loops=1)
--   ->  Hash Join  (cost=38.5..2200.1 rows=10000 width=18)
--                  (actual time=0.9..27.4 rows=9874 loops=1)
--         Hash Cond: (o.customer_id = c.id)
--         ->  Seq Scan on orders o  (... rows=10000 ...) (actual ... rows=9874 loops=1)
--               Filter: (created_at >= (now() - '7 days'::interval))
--               Rows Removed by Filter: 490126      <- index on created_at?
--               Buffers: shared hit=1200 read=5400  <- reads from disk
--         ->  Hash  (actual rows=1000 loops=1)
--               ->  Seq Scan on customers c (... rows=1000 ...)
-- Planning Time: 0.4 ms
-- Execution Time: 32.3 ms`
          },
          tips: [
            "`actual time=a..b` is the time to the first row .. the last row, per loop, **including children**. Subtract the child times to find a node's own cost.",
            "Do not tune with `enable_seqscan = off` in production. Use it only to test whether the planner's alternative is really faster."
          ],
          qa: [
            ["How do you read an EXPLAIN ANALYZE plan?", "Read it **bottom-up / inside-out**. Leaves are scans, parents are joins, sorts and aggregates. For each node compare **estimated rows with actual rows**, look at actual time times loops, and see where buffers are read from disk. The node where time jumps, or where estimates are far off, is where you focus."],
            ["Estimated rows = 1, actual rows = 50,000. What happened and what do you do?", "The planner **misestimated**, often because of stale statistics, correlated columns (city and zip code), or functions on columns. With a tiny estimate it picks a Nested Loop that then runs 50,000 times. Run ANALYZE, raise the column statistics target, add `CREATE STATISTICS` (dependencies or ndistinct) for correlated columns, or rewrite the predicate so it can be estimated."],
            ["What is the difference between Index Scan, Index Only Scan and Bitmap Heap Scan?", "**Index Scan** walks the index and fetches each heap row in index order, which is good for few rows. **Index Only Scan** answers from the index alone when all columns are in it and pages are all-visible. **Bitmap scan** first collects matching row locations into a bitmap, sorts them by page, then reads the heap in physical order. That is good for medium result sizes and for combining several indexes with AND/OR."],
            ["A query is fast in psql but slow from the app. Why?", "Common causes: the app uses a **prepared statement with a generic plan** that is bad for skewed values (check `plan_cache_mode`); different parameter types cause implicit casts that disable an index; a different `search_path` or settings; or the time is spent in network and row fetching. Capture the real plan with `auto_explain` or use the same parameters."]
          ],
          hood: {
            impl: "The executor pulls rows from the top node, and each node pulls from its children (the Volcano model).",
            diagram: `                ┌─────────────────────┐
                │ HashAggregate       │ ◄ 3. group and sum
                └──────────┬──────────┘
                           │ pulls rows
                ┌──────────▼──────────┐
                │ Hash Join           │ ◄ 2. probe hash
                └─────┬──────────┬────┘
        outer (probe) │          │ inner (build)
      ┌───────────────▼───┐  ┌───▼───────────────┐
      │ Seq Scan orders   │  │ Hash              │
      │ Filter created_at │  │  └ Seq Scan       │
      │ removed 490k rows │  │    customers      │ ◄ 1. build first
      └───────────────────┘  └───────────────────┘`,
            points: [
              "The planner estimates cost from table statistics (`pg_statistic`: most common values, histograms, ndistinct) and cost settings such as `random_page_cost`.",
              "On SSDs, lowering `random_page_cost` (default 4) towards 1.1 makes index scans look cheaper and more realistic.",
              "Parallel plans show `Gather` nodes and `Workers Launched`. Per-worker rows are averaged across loops."
            ]
          }
        }
      ]
    },
    {
      g: "Powerful SQL Features",
      items: [
        {
          id: "ctes", t: "CTEs, recursion & MATERIALIZED", level: "mid",
          tldr: "WITH names a subquery. Since PG12 simple CTEs are inlined unless you write MATERIALIZED.",
          points: [
            "A **CTE** (`WITH x AS (...)`) makes complex queries readable and lets you reference a result more than once.",
            "**Before PG12** every CTE was materialized and acted as an **optimization fence**: filters from outside were not pushed in. Old advice to 'avoid CTEs for speed' comes from this.",
            "**PG12+**: a CTE that is non-recursive, has no side effects and is referenced **once** is inlined like a subquery. Write `AS MATERIALIZED` to force computing it once (for example an expensive function), or `AS NOT MATERIALIZED` to force inlining.",
            "**Recursive CTEs** (`WITH RECURSIVE`) walk trees and graphs: an anchor query `UNION ALL` a recursive part that joins back to the CTE. PG14 added `SEARCH` and `CYCLE` clauses for ordering and cycle detection.",
            "**Data-modifying CTEs** (`WITH moved AS (DELETE ... RETURNING *) INSERT INTO archive SELECT * FROM moved`) run several writes in one statement and one snapshot."
          ],
          code: [
            {
              title: "Recursive org chart (portable, runs in SQLite)",
              src: `CREATE TABLE employees (id INTEGER PRIMARY KEY, name TEXT, manager_id INTEGER);
INSERT INTO employees VALUES (1,'Asha',NULL),(2,'Ben',1),(3,'Chen',1),(4,'Dev',2),(5,'Eva',4);
WITH RECURSIVE chain AS (
  SELECT id, name, 0 AS depth FROM employees WHERE manager_id IS NULL
  UNION ALL
  SELECT e.id, e.name, c.depth + 1
  FROM employees e JOIN chain c ON e.manager_id = c.id
)
SELECT name, depth FROM chain ORDER BY depth, name;`,
              out: `name  depth
----  -----
Asha  0    
Ben   1    
Chen  1    
Dev   2    
Eva   3`
            },
            {
              title: "MATERIALIZED and writable CTEs (PostgreSQL)",
              src: `-- Force one evaluation of an expensive CTE that is used twice
WITH stats AS MATERIALIZED (
  SELECT customer_id, sum(total) AS spend FROM orders GROUP BY customer_id
)
SELECT * FROM stats WHERE spend > (SELECT avg(spend) FROM stats);

-- Move old rows to an archive in one atomic statement
WITH moved AS (
  DELETE FROM orders WHERE created_at < now() - interval '2 years'
  RETURNING *
)
INSERT INTO orders_archive SELECT * FROM moved;`
            }
          ],
          tips: [
            "Use `UNION` instead of `UNION ALL` in a recursive CTE, or the `CYCLE` clause, to stop infinite loops on graphs with cycles.",
            "All sub-statements in a writable CTE see the **same snapshot**. They do not see each other's changes except through RETURNING."
          ],
          qa: [
            ["Are CTEs an optimization fence in PostgreSQL?", "They **used to be**, before PG12. Since PG12, a CTE that is non-recursive, side-effect free and referenced once is inlined into the main query, so filters can be pushed down. CTEs referenced multiple times are still materialized by default. You control this with `MATERIALIZED` / `NOT MATERIALIZED`."],
            ["How does a recursive CTE execute?", "It runs the **anchor** part once to get the starting rows. Then it repeatedly runs the recursive part against only the rows produced in the previous step (the working table) until a step returns no rows. All the steps are combined with UNION ALL (or UNION to remove duplicates)."],
            ["CTE vs subquery vs temp table?", "**CTE**: readability, reuse within one statement, recursion. **Subquery**: the same plan as an inlined CTE. **Temp table**: when you need the result across several statements, want to index it, or want real statistics on it. Temp tables are per session, so they do not work across transaction-pooled connections."]
          ]
        },
        {
          id: "window-functions", t: "Window functions", level: "basic",
          tldr: "Window functions compute over related rows (ranking, running totals, previous row) without collapsing them like GROUP BY.",
          points: [
            "Syntax: `fn() OVER (PARTITION BY ... ORDER BY ... frame)`. **PARTITION BY** splits rows into groups and **ORDER BY** orders rows within each group.",
            "**ROW_NUMBER** gives unique numbers, **RANK** leaves gaps after ties (1,1,3), **DENSE_RANK** does not (1,1,2). NTILE(n) splits rows into buckets.",
            "**LAG / LEAD** read the previous or next row (period-over-period changes). FIRST_VALUE, LAST_VALUE and NTH_VALUE read positions in the frame.",
            "Aggregates over a window: `SUM(x) OVER (ORDER BY d)` is a **running total**. With ORDER BY, the default frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, so ties are summed together. Use `ROWS` for a strict row-by-row frame.",
            "Window functions run **after** WHERE, GROUP BY and HAVING. To filter on them (top-N per group), wrap them in a subquery or CTE. PG supports a named `WINDOW w AS (...)` clause."
          ],
          code: {
            title: "Ranking functions side by side (portable, runs in SQLite)",
            src: `CREATE TABLE sales (region TEXT, rep TEXT, amount INTEGER);
INSERT INTO sales VALUES ('east','Ana',500),('east','Bo',700),('east','Cy',700),('west','Di',300),('west','Ed',900);
SELECT region, rep, amount,
       ROW_NUMBER() OVER w AS rn,
       RANK()       OVER w AS rnk,
       DENSE_RANK() OVER w AS drnk,
       SUM(amount)  OVER (PARTITION BY region) AS region_total
FROM sales
WINDOW w AS (PARTITION BY region ORDER BY amount DESC)
ORDER BY region, rn;`,
            out: `region  rep  amount  rn  rnk  drnk  region_total
------  ---  ------  --  ---  ----  ------------
east    Bo   700     1   1    1     1900        
east    Cy   700     2   1    1     1900        
east    Ana  500     3   3    2     1900        
west    Ed   900     1   1    1     1200        
west    Di   300     2   2    2     1200`
          },
          tips: [
            "`LAST_VALUE` with the default frame returns the **current row**. Add `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.",
            "Top-1 per group in Postgres can also be written as `SELECT DISTINCT ON (region) ... ORDER BY region, amount DESC`."
          ],
          qa: [
            ["Difference between ROW_NUMBER, RANK and DENSE_RANK?", "All three number rows in window order. **ROW_NUMBER** is always unique (ties broken arbitrarily). **RANK** gives ties the same number and then skips (1,1,3). **DENSE_RANK** gives ties the same number without gaps (1,1,2)."],
            ["How do you get the top 3 earners per department?", "Rank inside a subquery, then filter: `SELECT * FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) r FROM emp) t WHERE r <= 3`. You cannot use a window function in WHERE directly, because windows are computed after WHERE."],
            ["GROUP BY vs window function?", "**GROUP BY** collapses each group into one row. A **window function** keeps every row and adds a computed value from its group or frame, for example each order next to its customer's total."]
          ]
        },
        {
          id: "upsert-merge", t: "UPSERT (ON CONFLICT), RETURNING & MERGE", level: "basic",
          tldr: "ON CONFLICT is the atomic, race-free upsert. RETURNING hands back written rows. MERGE syncs a target from a source.",
          points: [
            "`INSERT ... ON CONFLICT (cols) DO NOTHING | DO UPDATE SET ...` needs a **unique index or constraint** as the arbiter. `EXCLUDED` is the row that was proposed for insert.",
            "It is **atomic under concurrency**: two sessions upserting the same key never both insert, and you never get a unique violation. Add `WHERE` to `DO UPDATE` to update conditionally.",
            "One statement cannot update the same row twice: duplicate keys in one VALUES list raise 'ON CONFLICT DO UPDATE command cannot affect row a second time'. Deduplicate the input first.",
            "**RETURNING** works with INSERT, UPDATE, DELETE and MERGE and saves a round trip. PG18 added `OLD` and `NEW` in RETURNING, so you can return values before and after the change.",
            "**MERGE** (PG15+): `MERGE INTO target USING source ON ... WHEN MATCHED THEN UPDATE/DELETE WHEN NOT MATCHED THEN INSERT`. PG17 added `RETURNING` and `WHEN NOT MATCHED BY SOURCE`.",
            "MERGE is **not** a concurrency-safe upsert. Concurrent inserts can still cause unique violations. Use ON CONFLICT for high-concurrency upserts and MERGE for batch sync jobs."
          ],
          table: {
            title: "ON CONFLICT vs MERGE",
            head: ["", "INSERT ... ON CONFLICT", "MERGE"],
            rows: [
              ["Since", "PG 9.5", "PG 15"],
              ["Actions", "Insert, or update / do nothing", "Insert, update, delete, do nothing"],
              ["Needs unique index", "Yes (arbiter)", "No (any join condition)"],
              ["Concurrent safety", "Race-free, no unique errors", "Can raise unique violations"],
              ["Typical use", "OLTP upserts, idempotent writes", "ETL / sync from a staging table"]
            ]
          },
          code: [
            {
              title: "Upsert + RETURNING (portable, runs in SQLite)",
              src: `CREATE TABLE inventory (sku TEXT PRIMARY KEY, qty INTEGER NOT NULL, updated TEXT);
INSERT INTO inventory VALUES ('A1', 5, 'mon');
INSERT INTO inventory (sku, qty, updated) VALUES ('A1', 3, 'tue'), ('B2', 7, 'tue')
ON CONFLICT (sku) DO UPDATE SET qty = inventory.qty + excluded.qty, updated = excluded.updated
RETURNING sku, qty, updated;
INSERT INTO inventory VALUES ('B2', 1, 'wed') ON CONFLICT (sku) DO NOTHING;
SELECT * FROM inventory ORDER BY sku;`,
              out: `sku  qty  updated
---  ---  -------
A1   8    tue    
B2   7    tue    
sku  qty  updated
---  ---  -------
A1   8    tue    
B2   7    tue`
            },
            {
              title: "MERGE and RETURNING OLD/NEW (PostgreSQL)",
              src: `MERGE INTO inventory t
USING staging s ON t.sku = s.sku
WHEN MATCHED AND s.qty = 0 THEN DELETE
WHEN MATCHED THEN UPDATE SET qty = s.qty
WHEN NOT MATCHED THEN INSERT (sku, qty) VALUES (s.sku, s.qty)
WHEN NOT MATCHED BY SOURCE THEN DELETE            -- PG17+
RETURNING merge_action(), t.sku;                   -- PG17+

-- PG18: see the value before and after in one statement
UPDATE inventory SET qty = qty - 1 WHERE sku = 'A1'
RETURNING old.qty AS before, new.qty AS after;`
            }
          ],
          tips: [
            "`DO NOTHING ... RETURNING` returns **no row** for the conflicting key. If you need the existing id, follow with a SELECT, or use a no-op `DO UPDATE SET col = EXCLUDED.col` (which costs a write).",
            "ON CONFLICT on a partial unique index needs the matching `WHERE` in the conflict target: `ON CONFLICT (email) WHERE deleted_at IS NULL`."
          ],
          qa: [
            ["How do you do an upsert in PostgreSQL?", "`INSERT ... ON CONFLICT (key) DO UPDATE SET col = EXCLUDED.col`. It relies on a **unique index**. If the insert would violate it, Postgres updates the existing row instead, **atomically** and without race conditions. Use `DO NOTHING` to just skip duplicates, for example for idempotent event ingestion."],
            ["Why not just SELECT, then INSERT or UPDATE?", "It is a **race**: two transactions both see 'no row' and both insert, so one fails with a unique violation (or you get duplicates without a constraint). ON CONFLICT handles this with a speculative insert that is checked against the index."],
            ["MERGE vs ON CONFLICT?", "**ON CONFLICT** is for upserting rows keyed by a unique constraint and is concurrency-safe. **MERGE** is more general: any join condition, multiple WHEN branches, and DELETE. But under concurrent inserts it can still hit unique violations. Use ON CONFLICT for OLTP and MERGE for batch synchronisation."]
          ]
        },
        {
          id: "listen-notify", t: "LISTEN / NOTIFY", level: "mid",
          tldr: "A lightweight pub/sub built into Postgres. Notifications are sent on commit, but they are not stored if nobody is listening.",
          points: [
            "`LISTEN channel` subscribes the **session**. `NOTIFY channel, 'payload'` or `pg_notify(channel, payload)` publishes to every listener in the same database.",
            "Notifications are delivered **only when the sending transaction commits**, and they are dropped on rollback. Identical notifications in the same transaction can be merged into one.",
            "The payload must be shorter than 8000 bytes by default. Send an id and let the listener read the row.",
            "**Not durable**: listeners that are disconnected miss messages. Use it as a wake-up signal next to a table (outbox or job queue), not as the queue itself.",
            "Each listener needs its own **long-lived session**. LISTEN does not work through transaction-mode PgBouncer. Many busy notifiers can also cause contention at commit time.",
            "Typical uses: cache invalidation, waking job workers, pushing changes to WebSocket servers. For durable change streams use logical decoding (for example Debezium)."
          ],
          code: {
            src: `-- Session A (worker)
LISTEN jobs;

-- Session B (producer): job row and signal commit together
BEGIN;
INSERT INTO job_queue (kind, payload) VALUES ('email', '{"to":"a@x.io"}') RETURNING id;
SELECT pg_notify('jobs', '42');        -- payload = job id
COMMIT;                                 -- notification sent now

-- Worker wakes up, then claims work safely
SELECT id FROM job_queue
WHERE status = 'ready'
ORDER BY id
FOR UPDATE SKIP LOCKED
LIMIT 1;`
          },
          tips: [
            "`FOR UPDATE SKIP LOCKED` lets many workers take different jobs from a queue table without blocking each other. It pairs well with NOTIFY.",
            "Fire NOTIFY from a trigger to signal changes without touching app code, but keep the payload small."
          ],
          qa: [
            ["How does LISTEN/NOTIFY work and what are its guarantees?", "Sessions LISTEN on a channel name. NOTIFY sends a message to all current listeners **when the transaction commits**, in commit order. There is **no persistence**: if no one is listening or a listener is offline, the message is lost. So treat it as a signal and keep the source of truth in a table."],
            ["How would you build a job queue on PostgreSQL?", "Use a jobs table with a status column. Workers claim jobs with `SELECT ... FOR UPDATE SKIP LOCKED LIMIT n`, then update the status in the same transaction. Use `pg_notify` to wake idle workers instead of polling quickly. Add a partial index on ready jobs and purge or partition finished ones. This is the design used by tools like Graphile Worker and pg-boss."],
            ["Why does LISTEN break behind PgBouncer?", "LISTEN is **session state**. In transaction pooling, the server connection that ran LISTEN goes back to the pool after the transaction, and notifications arrive on a connection the client no longer owns. Listeners need a direct connection or a session-mode pool."]
          ]
        }
      ]
    },
    {
      g: "Scale, Security & Operations",
      items: [
        {
          id: "rls", t: "Row-level security (RLS)", level: "adv",
          tldr: "Policies attach a hidden WHERE clause to every query on a table, enforced by the database for each role.",
          points: [
            "Turn it on with `ALTER TABLE t ENABLE ROW LEVEL SECURITY`. With **no policy** the default is **deny all** for normal roles.",
            "`CREATE POLICY name ON t [FOR SELECT|INSERT|UPDATE|DELETE|ALL] [TO role] USING (expr) WITH CHECK (expr)`. **USING** filters rows you can see, update or delete. **WITH CHECK** validates new or changed rows.",
            "Several **permissive** policies are combined with OR. **Restrictive** policies (`AS RESTRICTIVE`) are combined with AND on top.",
            "**Superusers, roles with BYPASSRLS, and the table owner** skip RLS. Use `FORCE ROW LEVEL SECURITY` to apply it to the owner too, and connect as a non-owner app role.",
            "Multi-tenant pattern: `USING (tenant_id = current_setting('app.tenant_id')::uuid)`, with `SET LOCAL app.tenant_id = ...` at the start of each transaction (safe with transaction pooling).",
            "Performance: the policy expression is added to every query. Index `tenant_id` and keep policy functions simple and STABLE."
          ],
          code: {
            src: `CREATE TABLE documents (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  title     text NOT NULL
);
CREATE INDEX ON documents (tenant_id);

ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents FORCE ROW LEVEL SECURITY;      -- owner too

CREATE POLICY tenant_isolation ON documents
  USING (tenant_id = current_setting('app.tenant_id')::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id')::uuid);

-- Per request, inside the transaction
BEGIN;
SET LOCAL app.tenant_id = '6f1c...';
SELECT * FROM documents;                -- only this tenant's rows
INSERT INTO documents (tenant_id, title)
VALUES ('another-tenant-id', 'x');      -- fails WITH CHECK
COMMIT;`
          },
          tips: [
            "Testing RLS while connected as the table owner or a superuser shows **all rows** and hides bugs. Test as the real app role.",
            "Use `SET LOCAL`, not `SET`. With pooled connections, a session-level setting can leak to the next request and expose another tenant's data."
          ],
          qa: [
            ["What is row-level security and when would you use it?", "**RLS** lets you define policies that the database adds to every query on a table, so each role or tenant only sees and changes allowed rows. It is a **defence-in-depth** layer for multi-tenant SaaS: even if the app forgets a `WHERE tenant_id = ?`, the database still enforces isolation. Supabase-style APIs use it as their main authorization layer."],
            ["Difference between USING and WITH CHECK?", "**USING** decides which existing rows are visible to SELECT, UPDATE and DELETE. **WITH CHECK** decides which new row values are allowed for INSERT and UPDATE. Without WITH CHECK, a policy's USING expression is used for both, but being explicit makes it clear that users cannot move a row into another tenant."],
            ["RLS is enabled but the app still sees every row. Why?", "The app probably connects as the **table owner**, a superuser, or a role with **BYPASSRLS**, all of which skip policies. Fix: use a separate non-owner app role, or `ALTER TABLE ... FORCE ROW LEVEL SECURITY`. Also check for a permissive policy like `USING (true)`, since permissive policies are OR-ed."]
          ]
        },
        {
          id: "partitioning", t: "Table partitioning", level: "adv",
          tldr: "Split one logical table into child tables by range, list or hash so queries prune partitions and old data can be dropped instantly.",
          points: [
            "**Declarative partitioning** (PG10+): `CREATE TABLE t (...) PARTITION BY RANGE | LIST | HASH (key)`, then `CREATE TABLE t_2026_12 PARTITION OF t FOR VALUES FROM (...) TO (...)`.",
            "**Range** for time series, **list** for discrete values (region, tenant tier), **hash** to spread rows evenly when there is no natural range. A **DEFAULT** partition catches rows that fit nowhere else.",
            "**Partition pruning** skips partitions that cannot match, at plan time and at execution time (for parameters). It only works if the query filters on the partition key.",
            "Primary keys and unique constraints **must include the partition key**, because there are no global indexes. An index created on the parent is created on every partition.",
            "Retention becomes `DETACH PARTITION ... CONCURRENTLY` (PG14+) and `DROP TABLE`. That is instant compared with a huge DELETE that bloats the table and needs vacuum.",
            "Do not over-partition. Thousands of tiny partitions slow planning and use memory. Tools like `pg_partman` create future partitions automatically. For sharding across machines, look at Citus."
          ],
          table: {
            title: "Partitioning strategies",
            head: ["Strategy", "Key example", "Good for", "Pitfall"],
            rows: [
              ["RANGE", "`created_at` by month", "Time series, retention", "Must create future partitions ahead of time"],
              ["LIST", "`country IN ('IN','US')`", "Known discrete groups", "Skewed group sizes"],
              ["HASH", "`hash(user_id) % 16`", "Even spread, parallel maintenance", "No pruning on ranges; hard to change modulus"]
            ]
          },
          code: {
            src: `CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  created_at timestamptz NOT NULL,
  payload    jsonb,
  PRIMARY KEY (id, created_at)                 -- must include the key
) PARTITION BY RANGE (created_at);

CREATE TABLE events_2026_11 PARTITION OF events
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
CREATE TABLE events_default PARTITION OF events DEFAULT;

CREATE INDEX ON events (created_at);            -- cascades to partitions

EXPLAIN SELECT count(*) FROM events
WHERE created_at >= '2026-12-01';               -- scans only events_2026_12 (+ default)

ALTER TABLE events DETACH PARTITION events_2026_11 CONCURRENTLY;
DROP TABLE events_2026_11;                      -- instant retention`
          },
          tips: [
            "Partitioning is not automatically faster. Point lookups by primary key without the partition key can get **slower**, because every partition must be checked.",
            "Keep the default partition small. Adding a new partition has to scan the default partition for rows that belong in it."
          ],
          qa: [
            ["When would you partition a table?", "When a table is very large and access is **clearly segmented by the key** (most queries hit recent data), or when you need cheap **retention** by dropping old data. It also helps maintenance: vacuum and index builds work per partition. It is not a fix for missing indexes, and it adds complexity."],
            ["What is partition pruning?", "The planner or executor **skips partitions** whose bounds cannot match the WHERE clause. It happens at plan time for constants and at run time for parameters and join values. It requires a filter on the partition key. EXPLAIN shows only the surviving partitions, or 'Subplans Removed'."],
            ["Why must the primary key include the partition key?", "Postgres has **no global indexes**. Each partition has its own index, so uniqueness can only be guaranteed inside one partition. If the key includes the partition column, equal keys must land in the same partition, so local uniqueness implies global uniqueness."],
            ["Partitioning vs sharding?", "**Partitioning** splits a table inside **one server**. **Sharding** spreads data across **several servers** for write scale and storage. Postgres needs extensions (Citus) or app-level routing for sharding. Partitioning is often the first step before sharding."]
          ]
        },
        {
          id: "replication-ha", t: "Replication & high availability", level: "adv",
          tldr: "Physical streaming copies the WAL to read-only replicas. Logical sends table changes. Patroni turns replicas into automatic failover.",
          points: [
            "**Streaming (physical) replication**: standbys receive WAL bytes from the primary's walsender and replay them. The copy is identical at block level, covers the whole cluster, needs the same major version, and replicas are read-only **hot standbys**.",
            "**Asynchronous** by default: commits do not wait for the replica, so a failover can lose the last few transactions. **Synchronous**: list standbys in `synchronous_standby_names` (for example `ANY 1 (s1, s2)`) and commits wait according to `synchronous_commit`.",
            "`synchronous_commit` levels: `off`, `local`, `remote_write` (in the standby's OS), `on` (flushed on the standby), `remote_apply` (replayed, visible to reads on the standby).",
            "**Logical replication**: `CREATE PUBLICATION` / `CREATE SUBSCRIPTION`. Row changes per table, across major versions, into writable targets. It needs `wal_level = logical`. It does **not** copy DDL. Sequences are replicated only since PG19.",
            "**Replication slots** make the primary keep WAL until a consumer has it. An abandoned slot fills the disk, so set `max_slot_wal_keep_size` and monitor.",
            "**Patroni** runs next to each node, stores the leader lock in a DCS (etcd, Consul, ZooKeeper or Kubernetes), promotes a replica when the leader lock expires, and fences the old primary (often with `pg_rewind` to rejoin). Clients find the leader through HAProxy, a virtual IP, or multi-host connection strings."
          ],
          table: {
            title: "Physical vs logical replication",
            head: ["Aspect", "Streaming (physical)", "Logical"],
            rows: [
              ["Unit", "WAL blocks, whole cluster", "Row changes, chosen tables"],
              ["Versions", "Same major version", "Across major versions"],
              ["Target", "Read-only hot standby", "Writable, can have other tables and indexes"],
              ["DDL / sequences", "Everything included", "No DDL; sequences only since PG19"],
              ["Use for", "HA, read replicas, DR", "Zero-downtime upgrades, partial sync, CDC"]
            ]
          },
          code: {
            src: `-- Primary: who is replicating and how far behind?
SELECT application_name, state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS replay_lag_bytes,
       replay_lag
FROM pg_stat_replication;

-- Synchronous: wait for any one of two standbys
ALTER SYSTEM SET synchronous_standby_names = 'ANY 1 (replica1, replica2)';
SELECT pg_reload_conf();

-- Logical replication for a zero-downtime major upgrade
-- on the old primary (wal_level = logical):
CREATE PUBLICATION app_pub FOR ALL TABLES;
-- on the new-version server (schema already loaded):
CREATE SUBSCRIPTION app_sub
  CONNECTION 'host=old-primary dbname=appdb user=repl'
  PUBLICATION app_pub;`
          },
          tips: [
            "With one synchronous standby and no fallback, if that standby goes down, **all commits hang**. Use `ANY 1 (a, b)` with two candidates, or let Patroni manage synchronous mode.",
            "Long queries on a hot standby can be cancelled by WAL replay conflicts. `hot_standby_feedback = on` avoids this, but it holds back vacuum on the primary."
          ],
          qa: [
            ["Streaming vs logical replication?", "**Streaming** ships the WAL itself. It produces an exact physical copy of the whole cluster, used for HA and read replicas, and it needs the same major version. **Logical** decodes WAL into row-level changes for chosen tables. It works across versions and into writable databases, so it is used for upgrades, consolidation and CDC, but it does not copy DDL."],
            ["Synchronous vs asynchronous replication trade-off?", "**Async**: commits are fast, but the replica lags, so failover can lose recently committed transactions (RPO > 0). **Sync**: a commit waits until a standby confirms, so no data loss (RPO = 0) at the cost of latency and availability risk if standbys disappear. `remote_apply` also gives read-your-writes on the standby."],
            ["How does automatic failover work with Patroni?", "Each node runs a Patroni agent. The primary keeps renewing a **leader key with a TTL** in a consensus store (etcd, Consul, ZooKeeper or Kubernetes). If it stops renewing, replicas race for the key. The healthiest, least-lagged one wins and is promoted, and the others follow it. The old primary demotes itself when it loses the key, which prevents split brain. A proxy or service routes clients to the current leader."],
            ["Can you read from replicas? What are the pitfalls?", "Yes. Hot standbys serve read-only queries. Pitfalls: **replication lag** (stale reads, read-your-writes problems), query cancellations because of replay conflicts, and `hot_standby_feedback` causing bloat on the primary. Route only lag-tolerant reads to replicas, use `remote_apply`, or use PG19's `WAIT` command for read-your-writes."]
          ],
          hood: {
            impl: "Replicas replay the primary's WAL stream. Patroni uses a distributed lock to decide who the primary is.",
            diagram: `              ┌───────────────────────────────────────┐
              │  DCS: etcd / Consul / K8s             │
              │  leader key (TTL) = node1             │
              └───────▲───────────▲────────────────▲──┘
                      │           │                │ watch / renew
 ┌────────────────────┴──┐  ┌─────┴──────────┐  ┌──┴─────────────┐
 │ node1  PRIMARY        │  │ node2 REPLICA  │  │ node3 REPLICA  │
 │ patroni + postgres    │  │ patroni + pg   │  │ patroni + pg   │
 │ walsender ════════════╪═►│ walreceiver    │  │ walreceiver    │
 │           ════════════╪══╪════════════════╪═►│                │
 └───────────────────────┘  └────────────────┘  └────────────────┘
          ▲
   HAProxy / VIP routes writes to whoever holds the leader key`,
            points: [
              "WAL is identified by **LSN** (log sequence number). Lag is the LSN distance between primary and replica.",
              "On failover the promoted replica starts a new **timeline**. `pg_rewind` lets the old primary rewind and follow the new one without a full re-clone.",
              "Logical replication uses the same WAL, decoded by a logical slot and an output plugin (`pgoutput`)."
            ]
          }
        },
        {
          id: "backups", t: "Backups: pg_dump vs base backups & PITR", level: "mid",
          tldr: "pg_dump gives a portable logical copy. A base backup plus archived WAL lets you restore to any second.",
          points: [
            "**pg_dump** exports one database as SQL or an archive, from a consistent snapshot, without blocking writes. It is portable across versions and platforms. `pg_dumpall` adds roles and tablespaces (globals).",
            "Formats: plain SQL (`psql` to restore), custom `-Fc` and directory `-Fd` (use `pg_restore`, selective restore, parallel `-j`). Restore time grows with data size because indexes are rebuilt.",
            "**Physical backup**: `pg_basebackup` (or pgBackRest, Barman, WAL-G) copies the data directory while the server runs. Together with **continuous WAL archiving** (`archive_mode`, `archive_command` / `archive_library`) this gives **PITR**.",
            "**PITR restore**: restore the base backup, set `restore_command` and a target (`recovery_target_time`, `_lsn` or `_xid`), create `recovery.signal`, start the server. It replays WAL up to that moment, for example just before a bad `DELETE`.",
            "PG17 added **incremental backups**: `pg_basebackup --incremental` (with `summarize_wal = on`), then merge the chain with `pg_combinebackup`.",
            "A replica is **not a backup**: a DROP TABLE replicates within milliseconds. Test restores regularly, because an untested backup is just a hope."
          ],
          table: {
            title: "Logical vs physical backups",
            head: ["Aspect", "pg_dump (logical)", "Base backup + WAL (physical)"],
            rows: [
              ["Scope", "One database (or chosen tables)", "Whole cluster"],
              ["Granularity", "Snapshot at dump time", "Any point in time (PITR)"],
              ["Cross-version", "Yes", "No, same major version"],
              ["Speed on large DBs", "Slow dump and very slow restore", "Fast; restore is a file copy + replay"],
              ["Typical use", "Migrations, dev copies, small DBs", "Production DR, RPO of seconds"]
            ]
          },
          code: {
            lang: "bash",
            src: `# Logical: custom format, then parallel restore
pg_dump -Fc -d appdb -f appdb.dump
pg_restore -j 4 -d appdb_restored appdb.dump
pg_dumpall --globals-only > globals.sql

# Physical base backup with WAL streamed alongside
pg_basebackup -D /backups/base -Ft -z -X stream -P

# postgresql.conf for WAL archiving (PITR)
#   archive_mode = on
#   archive_command = 'cp %p /archive/%f'
# Restore: copy base backup, then in postgresql.conf
#   restore_command = 'cp /archive/%f %p'
#   recovery_target_time = '2026-12-02 10:14:00+05:30'
touch "$PGDATA/recovery.signal" && pg_ctl start`
          },
          tips: [
            "Define **RPO** (how much data you can lose) and **RTO** (how long recovery may take) first, then pick tools. pg_dump alone rarely meets a tight RTO for large databases.",
            "Watch the archiver (`pg_stat_archiver.failed_count`). If archiving fails, WAL piles up in `pg_wal` until the disk is full."
          ],
          qa: [
            ["pg_dump vs pg_basebackup?", "**pg_dump** is a **logical** export of one database: portable across versions, selective, good for migrations and small databases, but slow to restore. **pg_basebackup** is a **physical** copy of the whole cluster's files. It restores quickly and, with WAL archiving, supports point-in-time recovery, but it only works with the same major version."],
            ["Someone ran DELETE without WHERE at 10:15. How do you recover?", "With **PITR**: restore the latest base backup taken before 10:15 to a new server, set `recovery_target_time` to 10:14:59 and replay archived WAL. Then either promote it or copy the lost rows back into production. A delayed replica (`recovery_min_apply_delay`) can make this faster. A normal replica already has the DELETE."],
            ["Is a streaming replica enough as a backup?", "No. Replication copies **mistakes** too: a dropped table or bad update reaches the replica in milliseconds. Replicas protect against hardware failure, while backups with history (PITR) protect against human and application errors. You need both."]
          ]
        },
        {
          id: "search-extensions", t: "Full-text search & extensions", level: "mid",
          tldr: "Built-in full-text search with tsvector and GIN, plus extensions such as pg_stat_statements, pgvector and PostGIS.",
          points: [
            "**Full-text search**: `to_tsvector('english', text)` stems words and removes stop words. A query is a `tsquery` (`to_tsquery`, `plainto_tsquery`, `websearch_to_tsquery` for Google-like input). Match with `@@`, rank with `ts_rank`, highlight with `ts_headline`.",
            "Store a **generated tsvector column** and add a **GIN** index. Use `setweight` to rank title matches above body matches. `LIKE '%term%'` cannot use a B-tree; use FTS or `pg_trgm`.",
            "**Extensions** add types, functions and index methods: `CREATE EXTENSION name`. Some must be listed in `shared_preload_libraries` first (pg_stat_statements, auto_explain via LOAD or preload, pg_cron).",
            "**pg_stat_statements**: normalized query stats (calls, total and mean time, rows, buffers). It is the first tool for finding which queries to optimize.",
            "**pgvector**: a `vector(n)` type with distance operators `<->` (L2), `<=>` (cosine), `<#>` (negative inner product), and approximate **HNSW** and **IVFFlat** indexes. It brings semantic and RAG search next to your relational data.",
            "**PostGIS**: `geometry`/`geography` types, `ST_DWithin`, `ST_Intersects`, GiST indexes. Others: `pg_trgm` (fuzzy / ILIKE), `postgres_fdw` (query remote Postgres), `pgcrypto`, `pg_partman`, `pg_cron`, TimescaleDB, Citus."
          ],
          table: {
            title: "Extensions worth knowing",
            head: ["Extension", "Adds", "Interview use"],
            rows: [
              ["pg_stat_statements", "Per-query execution statistics", "Find the slowest / most expensive queries"],
              ["pgvector", "vector type, HNSW / IVFFlat indexes", "Embeddings, semantic search, RAG"],
              ["PostGIS", "Spatial types and functions", "Nearby stores, geofencing"],
              ["pg_trgm", "Trigram similarity + GIN/GiST ops", "Fuzzy search, fast `ILIKE '%x%'`"],
              ["postgres_fdw", "Foreign tables on remote Postgres", "Cross-database queries, migrations"],
              ["TimescaleDB / Citus", "Time-series hypertables / distributed tables", "Scaling beyond one table or node"]
            ]
          },
          code: [
            {
              title: "Full-text search with a generated column",
              src: `ALTER TABLE articles ADD COLUMN search tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(body,  '')), 'B')
  ) STORED;
CREATE INDEX articles_search_gin ON articles USING gin (search);

SELECT id, title, ts_rank(search, q) AS rank
FROM articles, websearch_to_tsquery('english', 'postgres -mysql "query plan"') q
WHERE search @@ q
ORDER BY rank DESC
LIMIT 10;`
            },
            {
              title: "pg_stat_statements and pgvector",
              src: `-- postgresql.conf: shared_preload_libraries = 'pg_stat_statements'
CREATE EXTENSION pg_stat_statements;
SELECT left(query, 60) AS query, calls,
       round(total_exec_time) AS total_ms, round(mean_exec_time, 2) AS mean_ms
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 5;

CREATE EXTENSION vector;
CREATE TABLE docs (id bigserial PRIMARY KEY, body text, embedding vector(1536));
CREATE INDEX ON docs USING hnsw (embedding vector_cosine_ops);
SELECT id, body FROM docs
ORDER BY embedding <=> $1          -- cosine distance to the query embedding
LIMIT 5;`
            }
          ],
          tips: [
            "The STORED generated column keeps the tsvector up to date with no trigger. Note: PG18 made **virtual** the default for generated columns, so write `STORED` when you need to index it.",
            "HNSW indexes give **approximate** results. Tune `hnsw.ef_search` for recall vs speed, and remember that filters in WHERE can reduce the number of results returned."
          ],
          qa: [
            ["How does full-text search work in Postgres?", "Text is parsed into a **tsvector** of normalized lexemes (stemmed, stop words removed). The user query becomes a **tsquery**. The `@@` operator matches them, and a **GIN** index on the tsvector makes it fast. `ts_rank` orders the results. For typos and partial words, add `pg_trgm`. For very advanced relevance tuning, an external engine like Elasticsearch may still win."],
            ["How do you find the slowest queries in production?", "Enable **pg_stat_statements** and sort by `total_exec_time` (overall load) and `mean_exec_time` (individually slow queries). Then run `EXPLAIN (ANALYZE, BUFFERS)` on the top ones. Add `log_min_duration_statement` or `auto_explain` to capture slow plans as they happen."],
            ["Would you use pgvector or a dedicated vector database?", "**pgvector** is great when vectors live next to relational data: one system, transactions, joins and filters with SQL, and HNSW for good recall. A dedicated vector DB can make sense at very large scale (hundreds of millions of vectors) or when you need features such as advanced hybrid search. Many teams start with pgvector."],
            ["Why can't `LIKE '%term%'` use a normal index, and how do you fix it?", "A B-tree is ordered by prefix, so a pattern with a **leading wildcard** has no starting point and needs a full scan. Fix: `CREATE EXTENSION pg_trgm` and a GIN index with `gin_trgm_ops`, which indexes 3-character pieces and supports `LIKE`/`ILIKE` with any wildcards. For word search, use full-text search."]
          ]
        },
        {
          id: "pg-vs-mysql", t: "PostgreSQL vs MySQL & what's new (17, 18, 19)", level: "basic",
          tldr: "Postgres is strict, feature-rich and extensible; MySQL is simpler and widely hosted. Know the trade-offs and the headline features of recent releases.",
          points: [
            "Postgres strengths: strict SQL standard support, rich types (jsonb, arrays, ranges), many index types, transactional DDL, CTEs, window functions, partial indexes, RLS, and a huge **extension** ecosystem.",
            "MySQL (InnoDB) strengths: simple to run, very common in hosting, mature replication tooling, clustered primary key storage that makes PK range scans fast, and thread-per-connection that handles more connections without a pooler.",
            "**PG17 (Sept 2024)**: `JSON_TABLE` and SQL/JSON functions, `MERGE ... RETURNING` and `WHEN NOT MATCHED BY SOURCE`, incremental backups with `pg_combinebackup`, a lower-memory VACUUM, and `COPY ... ON_ERROR ignore`.",
            "**PG18 (Sept 2025)**: asynchronous I/O subsystem, `uuidv7()`, **virtual generated columns** (now the default), `OLD`/`NEW` in RETURNING, B-tree **skip scan**, temporal constraints (`WITHOUT OVERLAPS`), OAuth authentication, data checksums on by default, `pg_upgrade` keeps planner statistics, and MD5 passwords deprecated.",
            "**PG19 (Nov 2026)**: the `REPACK` command (with CONCURRENTLY) to remove bloat, logical replication of sequences, a `WAIT` command for read-your-writes on standbys, parallel index vacuuming in autovacuum with prioritization, and the `pg_plan_advice` extension for steering plans.",
            "Major releases come once a year and each is supported for **5 years**. Minor releases (for example 18.x) contain only fixes and need just a restart."
          ],
          table: {
            title: "PostgreSQL vs MySQL (InnoDB)",
            head: ["Aspect", "PostgreSQL", "MySQL / InnoDB"],
            rows: [
              ["Connections", "Process per connection; needs a pooler at scale", "Thread per connection"],
              ["MVCC", "New version in the heap; VACUUM cleans", "In-place update + undo log; purge cleans"],
              ["Table storage", "Heap; all indexes point to tuples", "Clustered by primary key; secondary indexes store the PK"],
              ["Default isolation", "Read Committed", "Repeatable Read"],
              ["DDL in transactions", "Yes, rollback-able", "No, implicit commit"],
              ["JSON", "jsonb with GIN indexes", "JSON type; index via generated columns / multi-valued indexes"],
              ["Index types", "B-tree, Hash, GIN, GiST, SP-GiST, BRIN", "B-tree, full-text, spatial (R-tree)"],
              ["Upsert", "ON CONFLICT, MERGE", "INSERT ... ON DUPLICATE KEY UPDATE"],
              ["Extensibility", "Extensions, custom types, many procedural languages", "Plugins, more limited"]
            ]
          },
          code: {
            title: "Transactional DDL: a migration that rolls back cleanly",
            src: `BEGIN;
ALTER TABLE users ADD COLUMN phone text;
CREATE INDEX users_phone_idx ON users (phone);
UPDATE users SET phone = legacy_phone;
-- something fails or looks wrong...
ROLLBACK;   -- column, index and data change all disappear together`
          },
          tips: [
            "Do not claim 'Postgres is always faster'. Good answers talk about **workload fit**: complex queries and data integrity point to Postgres, simple high-volume key lookups on familiar infrastructure can point to MySQL.",
            "On big tables, take care with DDL that rewrites the table or takes an ACCESS EXCLUSIVE lock for a long time. Set `lock_timeout` in migrations so a blocked ALTER does not queue up all traffic behind it."
          ],
          qa: [
            ["PostgreSQL vs MySQL: how would you choose?", "Pick **Postgres** for complex queries and analytics, strict integrity, rich types (jsonb, arrays, ranges, geo), extensions such as PostGIS and pgvector, and transactional DDL. Pick **MySQL** when the team and tooling are already MySQL, for simple high-volume OLTP, or for managed-hosting convenience. Both are mature. Workload, team skills and operations usually decide."],
            ["What are the notable features in recent PostgreSQL releases?", "**17**: JSON_TABLE, MERGE RETURNING, incremental base backups, a more efficient VACUUM. **18**: asynchronous I/O, `uuidv7()`, virtual generated columns, OLD/NEW in RETURNING, B-tree skip scan, temporal primary and foreign keys, OAuth. **19**: the REPACK command for online bloat removal, logical replication of sequences, a WAIT command for read-your-writes on replicas, and parallel autovacuum of indexes."],
            ["What does 'transactional DDL' mean and why does it matter?", "DDL statements such as CREATE, ALTER and DROP take part in transactions. A migration with several steps either applies **completely or not at all**, so a failure halfway does not leave the schema half-changed. MySQL commits implicitly on most DDL. (Exception in Postgres: `CREATE INDEX CONCURRENTLY` and a few others cannot run in a transaction block.)"],
            ["How do you upgrade to a new major version?", "Options: **pg_upgrade** (fast, especially with `--link`; minutes of downtime; PG18+ keeps planner statistics), **dump and restore** (simple, slow for big databases), or **logical replication** to a new-version server and then a switchover, for near-zero downtime. Minor versions only need new binaries and a restart."]
          ]
        }
      ]
    }
  ]
});
