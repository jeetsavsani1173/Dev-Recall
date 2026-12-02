/* Dev Recall — Transactions & Isolation interview cheat sheet.
   Sources consulted: PostgreSQL docs (Concurrency Control: transaction isolation, explicit
   locking, SSI, WAL), MySQL 8.x reference manual (InnoDB locking, transaction isolation
   levels, consistent reads, deadlocks), Microsoft SQL Server docs (SET TRANSACTION ISOLATION
   LEVEL, row versioning, lock escalation), Oracle Database Concepts (data concurrency and
   consistency), SQLite docs (BEGIN/COMMIT, SAVEPOINT), Berenson et al. "A Critique of ANSI SQL
   Isolation Levels", microservices.io (saga, transactional outbox) and common interview lists
   (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "transactions",
  module: "databases",
  title: "Transactions & Isolation",
  sub: "ACID, anomalies, isolation levels, MVCC, locking, deadlocks and distributed transactions",
  lang: "sql",
  intro: "Transaction questions separate people who have only written CRUD from people who have debugged production data bugs. Interviewers check that you can **name each anomaly**, say **which isolation level stops it** in Postgres vs MySQL, explain **MVCC and locking** underneath, and pick a safe pattern for money, stock and seat booking. SQLite snippets are runnable; concurrency anomalies are shown as two-session timelines because they need two real connections. Read the 15-minute list, then quiz yourself on the scenarios.",
  quick: [
    "A **transaction** is a group of statements that succeed or fail as one unit: `BEGIN` … `COMMIT` keeps all, `ROLLBACK` undoes all.",
    "**ACID**: Atomicity (all or nothing, via undo/rollback), Consistency (constraints hold), Isolation (concurrent txs do not see each other's mess), Durability (committed = survives a crash, via the WAL/redo log + fsync).",
    "**Write-ahead logging**: the log record must hit disk before the data page does, and `COMMIT` waits for the log flush. Crash recovery replays (redo) committed work and undoes uncommitted work.",
    "Most drivers and DBs run in **autocommit** by default: each statement is its own transaction until you `BEGIN`. MySQL and Oracle DDL causes an **implicit commit**; Postgres DDL is transactional.",
    "`SAVEPOINT s` / `ROLLBACK TO s` / `RELEASE s` undo part of a transaction without aborting it. Nothing is durable until the outer `COMMIT`.",
    "Anomalies: **dirty read** (see uncommitted), **non-repeatable read** (row changed between reads), **phantom** (new rows match a re-run query), **lost update**, **read skew**, **write skew**.",
    "ANSI levels: Read Uncommitted < **Read Committed** < **Repeatable Read** < **Serializable**. Each level forbids more anomalies; only Serializable forbids all of them.",
    "Defaults: **Postgres, SQL Server, Oracle = Read Committed**; **MySQL InnoDB = Repeatable Read**. Postgres treats Read Uncommitted as Read Committed; Oracle offers only Read Committed and Serializable.",
    "**Snapshot isolation** (Postgres RR, Oracle 'Serializable', SQL Server SNAPSHOT) reads one consistent snapshot and stops lost updates with first-updater-wins, but still allows **write skew**.",
    "**SSI** (Postgres SERIALIZABLE) is snapshot isolation plus tracking of read/write dependencies; it aborts a tx with SQLSTATE `40001` when a cycle could form. Apps **must retry**.",
    "**MVCC**: writers create new row versions; readers pick the version visible to their snapshot. Readers never block writers and writers never block readers. Old versions are cleaned by VACUUM (Postgres) or purge (InnoDB).",
    "Locks: **S** (shared) is compatible with S; **X** (exclusive) conflicts with everything. **Intention locks** (IS/IX) on the table say 'I hold row locks below'. InnoDB adds **gap** and **next-key** locks to stop phantoms.",
    "`SELECT … FOR UPDATE` locks the rows you read; `NOWAIT` errors instead of waiting; `SKIP LOCKED` skips locked rows (job queues).",
    "**Optimistic** = no lock, check a `version` column on update and retry on conflict. **Pessimistic** = lock first (`FOR UPDATE`). Use optimistic when conflicts are rare.",
    "**Deadlock** = cycle of lock waits. DBs detect it and kill one victim. Prevent by locking rows in a **consistent order**, keeping txs short, and retrying the victim.",
    "Across services avoid **2PC** where you can; use a **saga** (local txs + compensations) and the **transactional outbox** to publish events reliably."
  ],
  groups: [
    {
      g: "Transaction basics & ACID",
      items: [
        {
          id: "what-is-transaction", t: "What a transaction is", level: "basic",
          tldr: "A transaction is a unit of work that either fully happens or does not happen at all, and is isolated from other concurrent work.",
          points: [
            "Start with `BEGIN` (or `START TRANSACTION`), end with `COMMIT` to keep the changes or `ROLLBACK` to discard them.",
            "Inside the transaction your own changes are visible to you; other sessions see them only after `COMMIT` (at Read Committed and above).",
            "The classic example is a **bank transfer**: debit one account and credit another. Doing only one half would create or destroy money.",
            "A transaction is also the unit of **locking and visibility**: locks taken inside it are usually held until it ends.",
            "Keep transactions **short**. Never wait for user input, HTTP calls or long computations while a transaction is open."
          ],
          code: {
            title: "Transfer with COMMIT, then an aborted transfer with ROLLBACK",
            src: `CREATE TABLE account (id INTEGER PRIMARY KEY, owner TEXT, balance INTEGER NOT NULL CHECK (balance >= 0));
INSERT INTO account VALUES (1, 'alice', 500), (2, 'bob', 100);

BEGIN;
UPDATE account SET balance = balance - 200 WHERE id = 1;
UPDATE account SET balance = balance + 200 WHERE id = 2;
COMMIT;
SELECT * FROM account;

BEGIN;
UPDATE account SET balance = balance - 300 WHERE id = 1;
-- app notices a problem (e.g. fraud check failed) and aborts
ROLLBACK;
SELECT id, balance FROM account;`,
            out: `id  owner  balance
--  -----  -------
1   alice  300    
2   bob    300    
id  balance
--  -------
1   300    
2   300`
          },
          tips: [
            "Total money stays at 600 in every committed state. That invariant is what the transaction protects.",
            "In application code always pair `BEGIN` with `COMMIT` in the happy path and `ROLLBACK` in a `finally`/`catch`, or use the framework's transaction helper."
          ],
          qa: [
            ["What is a database transaction?", "A **transaction** is a sequence of reads and writes treated as one logical unit. Either all of its changes are committed or none are, and while it runs it is isolated from other transactions according to the isolation level.\nThe standard example is a money transfer: the debit and credit must both happen or neither."],
            ["What happens to an open transaction if the client disconnects?", "The server notices the session ended and **rolls the transaction back**. Uncommitted work is never kept. Locks it held are released at that point."],
            ["Why should transactions be short?", "An open transaction **holds locks** (blocking others) and, in MVCC databases, **pins old row versions** so cleanup cannot remove them. Long transactions cause lock waits, deadlocks, table bloat and replication lag. Do slow work (API calls, user input) outside the transaction."]
          ]
        },
        {
          id: "acid", t: "ACID properties in depth", level: "basic",
          tldr: "Atomicity, Consistency, Isolation and Durability are the four guarantees a transactional database gives you.",
          points: [
            "**Atomicity**: all or nothing. If anything fails or you call `ROLLBACK`, the database undoes every change of the transaction.",
            "**Consistency**: a transaction moves the database from one valid state to another. The DB enforces declared rules (PK, FK, UNIQUE, CHECK, NOT NULL); business rules are the app's job.",
            "**Isolation**: concurrent transactions behave as if they ran alone, to the degree set by the **isolation level**. Full isolation = Serializable.",
            "**Durability**: once `COMMIT` returns, the change survives crashes and power loss, because the log was flushed (fsync) to stable storage.",
            "The 'C' is the odd one out: A, I and D are mechanisms the DB provides; C is the goal the app reaches by using them plus constraints."
          ],
          table: {
            title: "How databases implement each property",
            head: ["Property", "Main mechanism", "What breaks without it"],
            rows: [
              ["Atomicity", "Undo log / old row versions, rollback on error", "Half a transfer is saved after a crash"],
              ["Consistency", "Constraints, triggers, FK checks + correct app logic", "Orphan rows, negative balances"],
              ["Isolation", "Locks (2PL) and/or MVCC snapshots, SSI", "Dirty reads, lost updates, write skew"],
              ["Durability", "WAL/redo log flushed on commit, replicas, backups", "Committed orders disappear after a restart"]
            ]
          },
          tips: [
            "Do not confuse ACID consistency with **CAP consistency**. CAP's C means linearizability across replicas, which is a different idea.",
            "Durability is only as strong as the storage: disabling fsync, or a disk cache that lies about flushes, breaks it."
          ],
          qa: [
            ["Explain ACID.", "**Atomicity**: all of a transaction's changes happen or none do. **Consistency**: it takes the DB from one valid state to another, respecting constraints. **Isolation**: concurrent transactions do not interfere beyond what the isolation level allows. **Durability**: once committed, the change survives crashes.\nUnder the hood: undo logs give atomicity, locks/MVCC give isolation, the write-ahead log gives durability."],
            ["Which ACID property is the application responsible for?", "Mostly **Consistency**. The DB enforces the constraints you declare, but rules like 'total money is conserved' or 'a doctor must remain on call' are only kept if the app's transactions are written correctly and run at a strong enough isolation level."],
            ["Is ACID consistency the same as consistency in CAP?", "No. **ACID consistency** means data satisfies integrity rules. **CAP consistency** means every read sees the latest write across a distributed system (linearizability). A single-node DB can be ACID without saying anything about CAP."]
          ]
        },
        {
          id: "atomicity-durability", t: "How atomicity & durability work: WAL, redo, undo", level: "mid",
          tldr: "Changes are first written to an append-only log that is flushed on commit; after a crash the DB redoes committed work and undoes the rest.",
          points: [
            "**Write-ahead logging (WAL)**: a log record describing a change must reach disk **before** the changed data page does. Postgres calls it the WAL; InnoDB calls it the **redo log**.",
            "On `COMMIT` the DB only has to **fsync the log** (sequential, fast), not the scattered data pages. Pages are written later by checkpoints / background flushing.",
            "**Redo** information replays committed changes that had not reached the data files when the crash happened.",
            "**Undo** information reverses changes of transactions that never committed. InnoDB keeps it in **undo logs** (also used for MVCC). Postgres has no undo log: old versions stay in the table and an aborted txid is simply marked aborted in the commit log (`pg_xact`).",
            "**Group commit** batches several transactions' log flushes into one fsync, which is how busy systems get high commit throughput.",
            "Tuning knobs trade durability for speed: Postgres `synchronous_commit = off`, MySQL `innodb_flush_log_at_trx_commit = 0/2`. A crash can then lose the last moments of commits (but not corrupt data)."
          ],
          table: {
            head: ["", "PostgreSQL", "MySQL InnoDB"],
            rows: [
              ["Log for durability", "WAL (`pg_wal`)", "Redo log"],
              ["How rollback works", "Mark txid aborted; dead versions ignored, later vacuumed", "Apply undo log records"],
              ["Torn-page protection", "`full_page_writes`", "Doublewrite buffer"],
              ["Default commit flush", "`synchronous_commit = on`", "`innodb_flush_log_at_trx_commit = 1`"]
            ]
          },
          tips: [
            "The WAL also feeds **replication** and **point-in-time recovery**: replicas and backups replay the same log.",
            "SQLite has two modes: rollback journal (copy old pages aside, the undo idea) and `PRAGMA journal_mode = WAL` (append new pages, the redo idea)."
          ],
          qa: [
            ["How does a database guarantee durability without writing every data page on commit?", "With **write-ahead logging**. Each change is described in a sequential log, and `COMMIT` returns only after that log is **fsynced**. Data pages can be flushed lazily. After a crash, recovery replays the log from the last checkpoint, so every committed change is restored."],
            ["What is the difference between redo and undo logs?", "**Redo** records how to re-apply a change; it is used to recover committed work that was not yet in the data files. **Undo** records how to reverse a change; it is used to roll back uncommitted work and, in InnoDB and Oracle, to build older row versions for consistent reads."],
            ["What is a checkpoint?", "A **checkpoint** flushes all dirty pages up to a point in the log and records that position. Recovery only needs to replay the log from the last checkpoint, which bounds crash-recovery time and lets old log segments be recycled."],
            ["What does `innodb_flush_log_at_trx_commit = 2` change?", "The redo log is written to the OS on each commit but **fsynced about once per second**. A MySQL crash loses nothing, but an OS crash or power loss can lose up to about a second of commits. The default `1` fsyncs on every commit and is fully durable."]
          ],
          hood: {
            impl: "Commit = append to the log and fsync it; data pages catch up later; recovery = redo from checkpoint, then undo losers.",
            diagram: `  UPDATE ...; COMMIT
          │
          ▼
  ┌───────────────┐  1. change page   ┌───────────────┐
  │  Buffer pool  │─── in memory ────▶│  log buffer   │
  │ (dirty pages) │                   └───────┬───────┘
  └───────┬───────┘                           │ 2. COMMIT:
          │ 3. later: checkpoint /            │    fsync log
          │    background flush               ▼
          ▼                           ┌───────────────┐
  ┌───────────────┐                   │ WAL/redo log  │
  │  Data files   │                   │ (append-only) │
  └───────────────┘                   └───────────────┘

  Crash recovery: start at last checkpoint ──▶ REDO all logged
  changes ──▶ UNDO (or mark aborted) txs with no commit record`,
            points: [
              "Sequential log writes are much cheaper than random page writes, so WAL is both safe and fast.",
              "'Steal / no-force' (ARIES): dirty pages of uncommitted txs may be written early (needs undo), and commit does not force pages (needs redo)."
            ]
          }
        },
        {
          id: "autocommit", t: "Autocommit & implicit transactions", level: "basic",
          tldr: "Without an explicit BEGIN, most databases wrap each statement in its own transaction and commit it immediately.",
          points: [
            "In **autocommit mode** each statement is atomic on its own: a failing multi-row `UPDATE` changes no rows, but two statements are not atomic together.",
            "`BEGIN` / `START TRANSACTION` turns autocommit off until the next `COMMIT` or `ROLLBACK`.",
            "Defaults differ by client: JDBC connections start with `autoCommit = true`; Python DB-API drivers (psycopg, sqlite3 legacy mode) **implicitly open a transaction** and expect you to call `commit()`.",
            "**Implicit commit**: in MySQL and Oracle, DDL such as `CREATE`/`ALTER TABLE` commits the current transaction first. Postgres and SQL Server DDL is transactional, so a failed migration can roll back cleanly.",
            "In Postgres, after any error inside a transaction block the tx is **aborted**: every later statement fails with 'current transaction is aborted' until `ROLLBACK` (or `ROLLBACK TO` a savepoint)."
          ],
          code: {
            title: "Autocommit vs an explicit transaction",
            src: `-- Autocommit: with no BEGIN, each statement is its own transaction.
CREATE TABLE t (x INTEGER);
INSERT INTO t VALUES (1);            -- committed immediately
BEGIN;                               -- autocommit is now off
INSERT INTO t VALUES (2);
ROLLBACK;                            -- only the explicit tx is undone
SELECT x FROM t;`,
            out: `x
-
1`
          },
          tips: [
            "A forgotten `commit()` in a driver that opens transactions implicitly leaves an **idle in transaction** session holding locks and snapshots.",
            "Batching thousands of inserts inside one transaction is far faster than autocommit, because there is one log flush instead of thousands."
          ],
          qa: [
            ["What is autocommit?", "A mode where the database **commits each statement automatically** as its own transaction. It is the default in MySQL, Postgres and SQL Server sessions and in JDBC. To group statements, start an explicit transaction with `BEGIN` or set autocommit off."],
            ["Why are bulk inserts faster inside one transaction?", "In autocommit, every insert is a separate commit and each commit waits for a **log fsync**. Inside one transaction there is a single flush at the end. It also lets the DB batch index maintenance."],
            ["Can you roll back a `CREATE TABLE`?", "Depends on the database. **Postgres and SQL Server** support transactional DDL, so yes. **MySQL and Oracle** issue an **implicit commit** before and after most DDL, so earlier work is committed and the DDL cannot be rolled back with the transaction."]
          ]
        },
        {
          id: "savepoints", t: "Savepoints & partial rollback", level: "basic",
          tldr: "A savepoint is a named mark inside a transaction you can roll back to without abandoning the whole transaction.",
          points: [
            "`SAVEPOINT name` sets a mark; `ROLLBACK TO name` undoes everything after it but keeps the transaction open; `RELEASE name` removes the mark.",
            "Savepoints nest. Rolling back to an outer savepoint also undoes inner savepoints, even released ones.",
            "Nothing is durable until the **outermost COMMIT**. A released savepoint is merged into its parent, not committed.",
            "Use them for optional steps, for 'try insert, on duplicate do something else' inside a larger tx, and to recover from errors in Postgres's aborted-transaction state.",
            "Frameworks use them for **nested transactions**: Spring's `Propagation.NESTED` and Django's nested `atomic()` blocks create savepoints."
          ],
          code: [
            {
              title: "Undo just one optional step",
              src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, item TEXT);

BEGIN;
INSERT INTO orders VALUES (1, 'book');
SAVEPOINT gift_wrap;
INSERT INTO orders VALUES (2, 'wrapping paper');
-- optional step failed: undo only this part
ROLLBACK TO gift_wrap;
RELEASE gift_wrap;
INSERT INTO orders VALUES (3, 'bookmark');
COMMIT;
SELECT * FROM orders;`,
              out: `id  item    
--  --------
1   book    
3   bookmark`
            },
            {
              title: "Released inner savepoints still roll back with the outer one",
              src: `CREATE TABLE log (step TEXT);

BEGIN;
INSERT INTO log VALUES ('outer');
SAVEPOINT a;
  INSERT INTO log VALUES ('in a');
  SAVEPOINT b;
    INSERT INTO log VALUES ('in b');
  RELEASE b;                 -- merges b into a; not durable yet
ROLLBACK TO a;               -- undoes 'in a' AND the released 'in b'
INSERT INTO log VALUES ('after rollback to a');
COMMIT;
SELECT step FROM log;`,
              out: `step               
-------------------
outer              
after rollback to a`
            }
          ],
          tips: [
            "`ROLLBACK TO` does not release locks taken before the savepoint; some DBs keep even the locks taken after it until the transaction ends.",
            "Savepoints are not free: in Postgres each one is a **subtransaction**, and very many of them per transaction can hurt performance."
          ],
          qa: [
            ["What is a savepoint and when would you use one?", "A **savepoint** is a named point inside a transaction. `ROLLBACK TO` it undoes only the work after that point while keeping the transaction alive. Use it for optional sub-steps, for retrying one statement after an error, or to implement nested transactions in a framework."],
            ["Does `RELEASE SAVEPOINT` commit the work?", "No. It just **removes the mark** and merges the work into the enclosing transaction. If the outer transaction later rolls back (or the server crashes), that work is undone too."],
            ["In Postgres, a statement fails inside a transaction. What happens and how do you recover?", "The transaction enters an **aborted state**: every next statement is rejected until the block ends. Either `ROLLBACK` the whole thing, or, if you had set a savepoint before the risky statement, `ROLLBACK TO` that savepoint and continue."]
          ]
        }
      ]
    },
    {
      g: "Anomalies & isolation levels",
      items: [
        {
          id: "read-phenomena", t: "Read phenomena: dirty, non-repeatable, phantom", level: "basic",
          tldr: "The three ANSI anomalies describe what a transaction can wrongly see because of another concurrent transaction.",
          points: [
            "**Dirty read**: T1 reads data that T2 wrote but has not committed. If T2 rolls back, T1 used data that never existed.",
            "**Non-repeatable read**: T1 reads a row twice and gets different values because T2 updated (or deleted) and committed it in between.",
            "**Phantom read**: T1 re-runs a query with a `WHERE` condition and gets a different **set of rows** because T2 inserted or deleted matching rows.",
            "Non-repeatable is about **one existing row changing**; phantom is about **the result set changing** (new or vanished rows matching a predicate).",
            "Stopping phantoms with locks needs **predicate or range locks** (e.g. InnoDB next-key locks), because you cannot lock a row that does not exist yet. MVCC snapshots stop phantoms for plain reads."
          ],
          table: {
            title: "Timelines (each row is a moment in time)",
            head: ["Anomaly", "Session A", "Session B"],
            rows: [
              ["Dirty read", "1. `BEGIN`", "2. `UPDATE acct SET bal = 0 WHERE id = 1` (no commit)"],
              ["", "3. `SELECT bal` → **0** (uncommitted!)", "4. `ROLLBACK` — bal was never 0"],
              ["Non-repeatable read", "1. `SELECT bal FROM acct WHERE id = 1` → 100", ""],
              ["", "", "2. `UPDATE acct SET bal = 50 WHERE id = 1; COMMIT`"],
              ["", "3. same `SELECT` → **50**", ""],
              ["Phantom read", "1. `SELECT count(*) FROM emp WHERE dept = 'IT'` → 3", ""],
              ["", "", "2. `INSERT INTO emp (dept) VALUES ('IT'); COMMIT`"],
              ["", "3. same `SELECT` → **4**", ""]
            ]
          },
          tips: [
            "Read Committed is enough to stop dirty reads, and it is the default almost everywhere except MySQL.",
            "A phantom can also break **writes**: 'check no booking overlaps, then insert' can let two overlapping bookings in."
          ],
          qa: [
            ["What is a dirty read?", "Reading data written by another transaction that has **not committed yet**. If that transaction rolls back, you acted on a value that never officially existed. Only Read Uncommitted allows it, and Postgres does not allow it even there."],
            ["Difference between a non-repeatable read and a phantom read?", "A **non-repeatable read** is when re-reading the **same row** returns different values because someone updated or deleted it and committed. A **phantom** is when re-running a **range/predicate query** returns a different set of rows because someone inserted or deleted rows that match the condition.\nRow locks can stop the first; the second needs range/predicate locks or a snapshot."],
            ["Why can't ordinary row locks prevent phantoms?", "A row lock protects rows that **already exist**. A phantom is a row that did not exist when you read, so there was nothing to lock. You need **predicate locks**, index **range (gap/next-key) locks**, or a snapshot that ignores rows committed after it started."]
          ]
        },
        {
          id: "write-anomalies", t: "Lost update, read skew & write skew", level: "mid",
          tldr: "Beyond the ANSI three, real bugs come from lost updates, read skew and write skew, which some 'strong' levels still allow.",
          points: [
            "**Lost update**: two txs read the same value, both compute a new value from it and write back. The second write overwrites the first. Classic read-modify-write bug (counters, stock, balances).",
            "**Read skew**: T1 reads X, then T2 updates X and Y and commits, then T1 reads Y. T1 sees a mix of old and new state (e.g. a transfer where money looks missing). Snapshot reads prevent it.",
            "**Write skew**: two txs read an overlapping set, each checks a rule, then each updates a **different** row. No row is written twice, so no write conflict, but together they break the rule.",
            "Write skew is the anomaly **snapshot isolation allows**; only true Serializable (SSI, 2PL) or explicit locking (`FOR UPDATE` on the rows you read, or a constraint) stops it.",
            "Fixes for lost update: an **atomic update** (`SET qty = qty - 1`), `SELECT … FOR UPDATE`, optimistic **version check**, or Repeatable Read in Postgres (which aborts the second writer)."
          ],
          table: {
            title: "Write skew timeline: 'at least one doctor must be on call'",
            head: ["Time", "Session A (Alice)", "Session B (Bob)"],
            rows: [
              ["1", "`SELECT count(*) … WHERE on_call` → 2", "`SELECT count(*) … WHERE on_call` → 2"],
              ["2", "2 ≥ 2, so `UPDATE doctor SET on_call = false WHERE name = 'alice'`", "2 ≥ 2, so `UPDATE doctor SET on_call = false WHERE name = 'bob'`"],
              ["3", "`COMMIT` ✓", "`COMMIT` ✓ (snapshot isolation) / aborted with 40001 (SSI)"],
              ["Result", "Nobody on call", "Rule broken without any row conflict"]
            ]
          },
          code: [
            {
              title: "Lost update simulated in one SQLite session",
              src: `-- Simulating two sessions doing read-modify-write on the same row.
CREATE TABLE stock (sku TEXT PRIMARY KEY, qty INTEGER);
INSERT INTO stock VALUES ('pen', 10);
CREATE TABLE app_mem (session TEXT, seen INTEGER);   -- what each app "remembers"

INSERT INTO app_mem SELECT 'A', qty FROM stock WHERE sku = 'pen';   -- A reads 10
INSERT INTO app_mem SELECT 'B', qty FROM stock WHERE sku = 'pen';   -- B reads 10
UPDATE stock SET qty = (SELECT seen - 1 FROM app_mem WHERE session = 'A');  -- A writes 9
UPDATE stock SET qty = (SELECT seen - 1 FROM app_mem WHERE session = 'B');  -- B writes 9
SELECT qty AS after_lost_update FROM stock;           -- 2 sales, only 1 counted

UPDATE stock SET qty = 10;
UPDATE stock SET qty = qty - 1 WHERE sku = 'pen';      -- A: atomic update
UPDATE stock SET qty = qty - 1 WHERE sku = 'pen';      -- B: atomic update
SELECT qty AS after_atomic_updates FROM stock;`,
              out: `after_lost_update
-----------------
9                
after_atomic_updates
--------------------
8`
            },
            {
              title: "Write skew simulated: both read the same snapshot",
              src: `-- Write skew: rule "at least one doctor on call". Both check, both leave.
CREATE TABLE doctor (name TEXT PRIMARY KEY, on_call INTEGER);
INSERT INTO doctor VALUES ('alice', 1), ('bob', 1);

-- Both sessions read from the SAME snapshot (taken before either writes):
CREATE TABLE snapshot AS SELECT count(*) AS on_call FROM doctor WHERE on_call = 1;
SELECT on_call AS seen_by_A_and_B FROM snapshot;

-- Each sees 2 >= 2, so each removes only themselves (different rows: no conflict)
UPDATE doctor SET on_call = 0 WHERE name = 'alice' AND (SELECT on_call FROM snapshot) >= 2;
UPDATE doctor SET on_call = 0 WHERE name = 'bob'   AND (SELECT on_call FROM snapshot) >= 2;
SELECT count(*) AS still_on_call FROM doctor WHERE on_call = 1;`,
              out: `seen_by_A_and_B
---------------
2              
still_on_call
-------------
0`
            }
          ],
          tips: [
            "ORMs make lost updates easy: load entity, change a field in Java/Python, save. Use `@Version`/optimistic locking or an atomic SQL update.",
            "MySQL InnoDB Repeatable Read does **not** detect lost updates: an `UPDATE` reads the latest committed row (a 'current read'), so plain read-then-write still loses updates. Postgres RR raises a serialization error instead."
          ],
          qa: [
            ["What is a lost update and how do you prevent it?", "Two transactions **read the same value, modify it in app code, and write it back**; the later write silently overwrites the earlier one. Prevent it with an **atomic update** (`SET x = x + 1`), a **pessimistic lock** (`SELECT … FOR UPDATE`), **optimistic locking** with a version column, or an isolation level that detects it (Postgres Repeatable Read/Serializable)."],
            ["What is write skew? Give an example.", "**Write skew** happens when two transactions read the same data, each decides based on it, and each writes a **different row**, so together they violate a rule neither would break alone. Example: two on-call doctors both see '2 on call' and both go off call. Snapshot isolation allows it; Serializable (SSI) or `FOR UPDATE` on the rows read prevents it."],
            ["What is read skew?", "**Read skew** is seeing an inconsistent mix of states: you read part of the data before another transaction commits and part after. Example: during a transfer you read account A (before debit) and account B (after credit), so the total looks too high. A **single snapshot for the whole transaction** (Repeatable Read / snapshot isolation) prevents it."],
            ["Does Repeatable Read prevent lost updates?", "Depends on the engine. **Postgres RR** (snapshot isolation) aborts the second updater with a serialization error, so yes. **MySQL InnoDB RR** lets `UPDATE` see the latest committed value and does not abort, so a read-then-write in app code can still lose an update unless you use `FOR UPDATE` or an atomic update."]
          ]
        },
        {
          id: "isolation-levels", t: "The four isolation levels", level: "basic",
          tldr: "Isolation levels trade correctness for concurrency: each higher level forbids more anomalies but costs more blocking or more aborts.",
          points: [
            "**Read Uncommitted**: may see uncommitted data. Rarely useful; sometimes used for rough monitoring queries.",
            "**Read Committed**: each **statement** sees only committed data. Two statements in the same tx can see different data.",
            "**Repeatable Read**: rows you have read will not change under you. In MVCC engines this means one **snapshot for the whole transaction**.",
            "**Serializable**: the result is the same as some **one-at-a-time order** of the transactions. Implemented by strict 2PL with range locks, or by SSI.",
            "Set it per transaction: `SET TRANSACTION ISOLATION LEVEL SERIALIZABLE` (before the first query), or per session/server defaults."
          ],
          table: {
            title: "ANSI levels vs anomalies (✓ = can happen)",
            head: ["Level", "Dirty read", "Non-repeatable", "Phantom", "Lost update", "Write skew"],
            rows: [
              ["Read Uncommitted", "✓", "✓", "✓", "✓", "✓"],
              ["Read Committed", "✗", "✓", "✓", "✓", "✓"],
              ["Repeatable Read", "✗", "✗", "✓ (ANSI) / ✗ in PG", "✗ PG / ✓ InnoDB", "✓"],
              ["Snapshot isolation", "✗", "✗", "✗", "✗", "✓"],
              ["Serializable", "✗", "✗", "✗", "✗", "✗"]
            ]
          },
          code: {
            title: "Setting the level (Postgres / MySQL / SQL Server)",
            lang: "sql",
            src: `-- PostgreSQL
BEGIN ISOLATION LEVEL SERIALIZABLE;
-- or: BEGIN; SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SHOW transaction_isolation;
COMMIT;

-- MySQL: applies to the NEXT transaction in this session
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
START TRANSACTION;
SELECT @@transaction_isolation;
COMMIT;

-- SQL Server: applies to the session until changed
SET TRANSACTION ISOLATION LEVEL SNAPSHOT;
BEGIN TRAN;
-- ...
COMMIT;`
          },
          tips: [
            "The ANSI definitions are ambiguous; real engines differ. Always say which database you mean.",
            "Higher isolation in MVCC engines usually means **more aborts**, not more blocking. Your code needs a retry loop."
          ],
          qa: [
            ["List the isolation levels and what each prevents.", "**Read Uncommitted** prevents nothing (dirty reads possible). **Read Committed** prevents dirty reads. **Repeatable Read** also prevents non-repeatable reads (ANSI still allows phantoms). **Serializable** prevents all anomalies, including phantoms and write skew; the outcome equals some serial order."],
            ["Difference between Read Committed and Repeatable Read in an MVCC database?", "Under **Read Committed** each **statement** takes a fresh snapshot, so a later query sees rows committed since the earlier one. Under **Repeatable Read** the **whole transaction** uses the snapshot taken at its first query, so repeated reads return the same data."],
            ["Why not always use Serializable?", "It costs throughput. With locking it causes more **blocking and deadlocks**; with SSI it causes more **serialization failures** that must be retried, plus tracking overhead. Many workloads are correct at Read Committed with careful atomic updates or explicit locks, so teams raise the level only where needed."]
          ]
        },
        {
          id: "db-defaults", t: "Default levels: Postgres vs MySQL vs SQL Server vs Oracle", level: "mid",
          tldr: "Same level names mean different things in different engines, and the defaults differ.",
          points: [
            "**PostgreSQL**: default Read Committed. Read Uncommitted behaves as Read Committed. Repeatable Read is snapshot isolation (no phantoms). Serializable is **SSI**.",
            "**MySQL InnoDB**: default **Repeatable Read**. Plain `SELECT`s use a snapshot from the first read; locking reads and `UPDATE`/`DELETE` read the **latest** committed row and use next-key locks. Serializable turns plain `SELECT`s into `FOR SHARE` reads when autocommit is off.",
            "**SQL Server**: default Read Committed implemented with **shared locks** (readers block on writers) unless `READ_COMMITTED_SNAPSHOT` is on (on by default in Azure SQL Database). Separate `SNAPSHOT` level needs `ALLOW_SNAPSHOT_ISOLATION`.",
            "**Oracle**: default Read Committed with statement-level read consistency from undo. Its `SERIALIZABLE` is really **snapshot isolation** (fails with ORA-08177); no Read Uncommitted or Repeatable Read.",
            "Many apps moving from MySQL to Postgres silently drop from Repeatable Read to Read Committed. Check assumptions when migrating."
          ],
          table: {
            head: ["Database", "Default", "Readers block writers?", "Serializable implemented as"],
            rows: [
              ["PostgreSQL", "Read Committed", "No (MVCC)", "SSI (optimistic, aborts with 40001)"],
              ["MySQL InnoDB", "Repeatable Read", "No for plain reads (MVCC)", "Locking: plain reads become shared locks"],
              ["SQL Server", "Read Committed (locking)", "Yes, unless RCSI is on", "Locking with key-range locks"],
              ["Oracle", "Read Committed", "No (undo-based MVCC)", "Snapshot isolation (write skew possible)"],
              ["SQLite", "Serializable", "Depends on journal mode", "One writer at a time (database lock)"]
            ]
          },
          tips: [
            "If an interviewer asks 'what is the default isolation level', the safe answer is 'Read Committed in Postgres, SQL Server and Oracle; Repeatable Read in MySQL InnoDB'.",
            "Oracle's 'Serializable' is not serializable in the strict sense, because it allows write skew."
          ],
          qa: [
            ["What is the default isolation level in MySQL and in PostgreSQL?", "**MySQL InnoDB: Repeatable Read. PostgreSQL: Read Committed.** SQL Server and Oracle also default to Read Committed."],
            ["How does MySQL InnoDB's Repeatable Read avoid phantoms?", "Two ways. **Plain `SELECT`s** read from a consistent snapshot, so new rows are invisible. **Locking reads and writes** (`FOR UPDATE`, `UPDATE`, `DELETE`) take **next-key locks** (row + gap before it), which block other sessions from inserting into the scanned range."],
            ["What is RCSI in SQL Server?", "**Read Committed Snapshot Isolation**: a database option that makes Read Committed use **row versions in tempdb** instead of shared locks. Each statement reads the last committed version, so readers no longer block writers. It is different from the `SNAPSHOT` level, which keeps one snapshot for the whole transaction."]
          ]
        },
        {
          id: "snapshot-ssi", t: "Snapshot isolation & Serializable Snapshot Isolation (SSI)", level: "adv",
          tldr: "Snapshot isolation gives each tx a frozen view and blocks concurrent writes to the same row; SSI adds dependency tracking to also catch write skew.",
          points: [
            "**Snapshot isolation (SI)**: all reads see the database as of the transaction's start. Writes conflict only if two txs write the **same row**: **first updater (or committer) wins**, the other aborts.",
            "SI prevents dirty reads, non-repeatable reads, phantoms (for reads), read skew and lost updates. It allows **write skew** because disjoint writes never conflict.",
            "**SSI** (Postgres Serializable since 9.1) runs on SI, but also records **SIREAD locks** (what each tx read). These never block; they only detect **rw-antidependencies**.",
            "If two consecutive rw-dependencies form a 'dangerous structure' (T1 →rw T2 →rw T3), Postgres aborts one tx with `could not serialize access` (SQLSTATE `40001`).",
            "SSI is **optimistic**: no extra blocking, but false positives happen. Keep txs short, mark read-only txs `READ ONLY` (and `DEFERRABLE` for long reports), and **retry on 40001**."
          ],
          table: {
            head: ["", "Snapshot isolation", "SSI", "Strict 2PL serializable"],
            rows: [
              ["Readers block writers", "No", "No", "Yes"],
              ["Write skew", "Allowed", "Prevented (abort)", "Prevented (blocking)"],
              ["Failure mode", "Update conflict abort", "Serialization failure abort", "Waits and deadlocks"],
              ["Examples", "PG Repeatable Read, Oracle Serializable, SQL Server SNAPSHOT", "PG Serializable, CockroachDB", "SQL Server / InnoDB Serializable"]
            ]
          },
          code: {
            title: "Retry loop for serialization failures (Python + psycopg, illustrative)",
            lang: "py",
            src: `import psycopg
from psycopg import errors

def transfer(conn, src, dst, amount, attempts=5):
    for _ in range(attempts):
        try:
            with conn.transaction():
                conn.execute("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
                conn.execute("UPDATE account SET balance = balance - %s WHERE id = %s", (amount, src))
                conn.execute("UPDATE account SET balance = balance + %s WHERE id = %s", (amount, dst))
            return
        except (errors.SerializationFailure, errors.DeadlockDetected):
            continue          # whole transaction rolled back; just run it again
    raise RuntimeError("gave up after retries")`
          },
          tips: [
            "Retry the **whole transaction**, including the reads, not just the failed statement.",
            "With SSI every transaction that touches the shared data must run at Serializable; a Read Committed tx mixed in is not protected."
          ],
          qa: [
            ["What is snapshot isolation?", "Each transaction reads from a **consistent snapshot** taken when it starts and never sees later commits. If two concurrent transactions update the **same row**, one is aborted (first-updater-wins). It is cheap and blocks nothing on reads, but it allows **write skew**."],
            ["Why is snapshot isolation not serializable?", "Because conflicts are only checked on **overlapping writes**. Two transactions can read the same data and write **different rows** based on it (write skew). No serial order would produce that result, yet SI commits both."],
            ["How does PostgreSQL's SSI work?", "It runs snapshot isolation and also tracks what each transaction **read** using non-blocking **SIREAD (predicate) locks**. When a write touches something another concurrent tx read, it records an **rw-antidependency**. If a pattern that could form a cycle appears (two consecutive rw edges), it aborts one transaction with `40001`. Clients must retry."],
            ["What should an application do when it gets SQLSTATE 40001?", "**Roll back and retry the whole transaction** from the start, ideally with a small backoff and a retry limit. The error means the DB could not guarantee a serial order, not that your data is wrong. Logic must be idempotent and must not have side effects (emails, HTTP calls) inside the transaction."]
          ],
          hood: {
            impl: "SSI = SI + a graph of read/write dependencies; a 'pivot' with an incoming and outgoing rw edge triggers an abort.",
            diagram: `  Write skew under SSI (doctors on call)

   T1 (Alice)                         T2 (Bob)
   reads on_call rows ──┐       ┌── reads on_call rows
   writes alice row     │       │   writes bob row
                        ▼       ▼
   ┌──────┐  rw: T1 read what T2 wrote   ┌──────┐
   │  T1  │ ───────────────────────────▶ │  T2  │
   │      │ ◀─────────────────────────── │      │
   └──────┘  rw: T2 read what T1 wrote   └──────┘

   Cycle T1 → T2 → T1  ⇒  no serial order exists
   ⇒ second to commit gets 40001, app retries and now
     sees only 1 doctor on call, so it refuses.`,
            points: [
              "SIREAD locks are kept even after commit, until all overlapping txs finish, because the dependency can complete later.",
              "Postgres may coarsen many row-level SIREAD locks into page or relation locks, which raises false-positive aborts but bounds memory."
            ]
          }
        }
      ]
    },
    {
      g: "Concurrency control: MVCC & locking",
      items: [
        {
          id: "mvcc", t: "MVCC: versions & visibility", level: "mid",
          tldr: "Multi-version concurrency control keeps several versions of a row so each transaction can read the version that matches its snapshot.",
          points: [
            "An `UPDATE` does not overwrite in place; it creates a **new version** and marks the old one as superseded. `DELETE` just marks the version as ended.",
            "**Postgres** stores all versions in the table heap. Each tuple has `xmin` (creating txid) and `xmax` (deleting/locking txid). A **snapshot** = (xmin, xmax, list of in-progress txids).",
            "**InnoDB/Oracle** update in place and keep old versions in the **undo log**. Each row has a hidden `DB_TRX_ID` and roll pointer; a **read view** walks back the undo chain to the visible version.",
            "Visibility rule (simplified): a version is visible if its creator **committed before my snapshot** and its deleter did not.",
            "Payoff: **readers never block writers and writers never block readers**. Writers still block writers on the same row.",
            "Cost: old versions pile up. Postgres needs **VACUUM** (autovacuum) to reclaim dead tuples and to freeze old txids (32-bit txid **wraparound**); InnoDB's **purge** thread trims undo."
          ],
          code: {
            title: "Toy visibility check with xmin/xmax",
            src: `-- Toy MVCC: each row version records who created it (xmin) and who
-- deleted/replaced it (xmax). A snapshot lists which txids it may see.
CREATE TABLE versions (id INTEGER, balance INTEGER, xmin INTEGER, xmax INTEGER);
INSERT INTO versions VALUES
  (1, 100, 10, 20),     -- created by tx 10, replaced by tx 20
  (1, 70,  20, 30),     -- created by tx 20, replaced by tx 30 (still running)
  (1, 50,  30, NULL);   -- created by tx 30, not committed yet
CREATE TABLE committed (txid INTEGER);
INSERT INTO committed VALUES (10), (20);

-- Visible = creator committed AND (no deleter OR deleter not committed)
SELECT id, balance AS visible_balance FROM versions v
WHERE v.xmin IN (SELECT txid FROM committed)
  AND (v.xmax IS NULL OR v.xmax NOT IN (SELECT txid FROM committed));

INSERT INTO committed VALUES (30);      -- tx 30 commits
SELECT id, balance AS visible_balance FROM versions v
WHERE v.xmin IN (SELECT txid FROM committed)
  AND (v.xmax IS NULL OR v.xmax NOT IN (SELECT txid FROM committed));`,
            out: `id  visible_balance
--  ---------------
1   70             
id  visible_balance
--  ---------------
1   50`
          },
          tips: [
            "In Postgres you can see the hidden columns: `SELECT xmin, xmax, * FROM t;`.",
            "Heavy-update tables in Postgres bloat without healthy autovacuum. HOT updates (no indexed column changed, room on the page) reduce index churn."
          ],
          qa: [
            ["What is MVCC and why is it used?", "**Multi-Version Concurrency Control** keeps multiple versions of each row. A reader sees the version that was committed as of its **snapshot**, so it does not need to lock rows and does not wait for writers. It gives high read concurrency and makes Read Committed and snapshot isolation cheap."],
            ["How does Postgres decide if a row version is visible?", "Each tuple has `xmin` and `xmax`. The version is visible if `xmin` **committed and is not in the snapshot's in-progress list** (and is older than the snapshot), and `xmax` is empty, aborted, or not yet committed for this snapshot. Commit status comes from the commit log (`pg_xact`), cached as hint bits on the tuple."],
            ["How does InnoDB's MVCC differ from Postgres's?", "**InnoDB** updates the row **in place** and pushes the old image into the **undo log**; readers reconstruct older versions by following roll pointers. **Postgres** writes a **new tuple** in the heap and leaves the old one for VACUUM. So Postgres pays with table bloat and vacuum; InnoDB pays with undo growth and slower reads of old versions."],
            ["What is transaction ID wraparound in Postgres?", "Postgres txids are **32-bit** and compared circularly. If old tuples are never **frozen** by VACUUM, after about 2 billion transactions they could suddenly look like they are 'in the future' and become invisible. To prevent data loss Postgres forces aggressive vacuums and, at the limit, stops accepting writes."]
          ],
          hood: {
            impl: "Postgres keeps versions in the heap; InnoDB keeps the newest row in place and older images in undo.",
            diagram: `  PostgreSQL heap (all versions are real tuples)
  ┌──────────────────────────────────────────┐
  │ (1, bal=100)  xmin=10  xmax=20  ← dead   │
  │ (1, bal=70 )  xmin=20  xmax=30           │
  │ (1, bal=50 )  xmin=30  xmax=—   ← newest │
  └──────────────────────────────────────────┘
     VACUUM removes versions no snapshot can see

  InnoDB clustered index + undo log
  ┌───────────────────────────┐   roll ptr
  │ (1, bal=50) trx_id=30     │────────────┐
  └───────────────────────────┘            ▼
                    ┌──────────────────────────┐
                    │ undo: bal=70  trx_id=20  │──┐
                    └──────────────────────────┘  ▼
                    ┌──────────────────────────┐
                    │ undo: bal=100 trx_id=10  │
                    └──────────────────────────┘
     read view walks the chain to the first visible version`,
            points: [
              "A Postgres UPDATE writes a whole new tuple, and usually new index entries too (unless it is a HOT update).",
              "A long-running read view in InnoDB stops purge, so the undo history list (`History list length`) keeps growing."
            ]
          }
        },
        {
          id: "locking", t: "Locks: shared/exclusive, row/table, intention locks", level: "mid",
          tldr: "Locks stop conflicting access: shared locks for reading, exclusive locks for writing, at row or table granularity, with intention locks linking the two.",
          points: [
            "**Shared (S)** lock: many holders can read; blocks writers. **Exclusive (X)** lock: one holder; blocks both S and X.",
            "**Row-level** locks give high concurrency; **table-level** locks are cheap to manage but block more. Postgres and InnoDB lock rows; SQL Server can **escalate** many row/page locks to a table lock (around 5,000 locks by one statement on one object).",
            "**Intention locks** (IS, IX) are table-level flags meaning 'I hold or will take S/X locks on some rows'. They let a request for a full table lock check one entry instead of scanning every row lock.",
            "Writes (`UPDATE`/`DELETE`) take row X locks automatically and hold them until the transaction ends. In MVCC engines plain `SELECT` takes **no row locks**.",
            "Postgres also has **table lock modes** for DDL and maintenance: e.g. `ALTER TABLE` takes `ACCESS EXCLUSIVE`, which blocks even reads, and plain queries take `ACCESS SHARE`.",
            "Lock waits can be bounded: Postgres `lock_timeout`, MySQL `innodb_lock_wait_timeout` (default 50 s), SQL Server `SET LOCK_TIMEOUT`."
          ],
          table: {
            title: "Table-level compatibility (InnoDB style; ✓ = compatible)",
            head: ["Held \\ Requested", "IS", "IX", "S", "X"],
            rows: [
              ["IS", "✓", "✓", "✓", "✗"],
              ["IX", "✓", "✓", "✗", "✗"],
              ["S", "✓", "✗", "✓", "✗"],
              ["X", "✗", "✗", "✗", "✗"]
            ]
          },
          tips: [
            "A migration that takes `ACCESS EXCLUSIVE` while waiting behind a long query also blocks every new query queued behind it. Set `lock_timeout` on migrations.",
            "Postgres stores row locks in the tuple header (`xmax`), not in a shared lock table, so it never needs lock escalation."
          ],
          qa: [
            ["Difference between shared and exclusive locks?", "A **shared lock** allows other shared locks, so many transactions can read together, but it blocks writers. An **exclusive lock** allows no other lock on the resource; it is taken for writes. S–S is compatible; S–X and X–X conflict."],
            ["What are intention locks and why do they exist?", "**Intention locks** (IS, IX) are placed on a **table** before taking S or X locks on its **rows**. If someone later wants an exclusive lock on the whole table, the DB only checks the table's intention locks instead of scanning every row lock. IX is compatible with IX, so many writers can still lock different rows."],
            ["What is lock escalation?", "Converting many fine-grained locks (rows/pages) held by one transaction into **one coarse table lock** to save memory. SQL Server does it (about 5,000 locks per statement on an object). It reduces overhead but can suddenly block other users. Postgres and InnoDB do not escalate."]
          ]
        },
        {
          id: "innodb-gap-locks", t: "InnoDB record, gap & next-key locks", level: "adv",
          tldr: "InnoDB locks index records and the gaps between them so that locking reads at Repeatable Read cannot be invaded by phantom inserts.",
          points: [
            "**Record lock**: locks one index record. InnoDB always locks **index entries**; without a usable index it scans and locks every row (and gap) it reads.",
            "**Gap lock**: locks the gap between two index records (or before the first / after the last). It only stops **inserts** into the gap; gap locks do not conflict with each other.",
            "**Next-key lock** = record lock + gap lock before that record. It is InnoDB's default for locking scans at **Repeatable Read**, and it prevents phantoms.",
            "**Insert intention lock**: a special gap lock taken by `INSERT`; many inserts into the same gap at different positions do not block each other, but they wait for a gap/next-key lock.",
            "A unique-index **equality** lookup that finds a row needs only a record lock. Ranges, non-unique indexes, and lookups that find nothing take gap or next-key locks.",
            "At **Read Committed**, gap locking is mostly disabled (kept for FK and duplicate-key checks), which reduces deadlocks but allows phantoms in locking reads."
          ],
          table: {
            title: "Index on `age` with values 10, 20, 30",
            head: ["Statement (RR)", "Locks taken (simplified)", "Blocks INSERT of age"],
            rows: [
              ["`… WHERE age = 20 FOR UPDATE` (non-unique)", "next-key (10, 20] + gap (20, 30)", "11–29"],
              ["`… WHERE id = 5 FOR UPDATE` (PK hit)", "record lock on id 5 only", "nothing extra"],
              ["`… WHERE age BETWEEN 15 AND 25 FOR UPDATE`", "next-key (10, 20] + (20, 30]", "11–30"],
              ["`… WHERE age = 25 FOR UPDATE` (no row)", "gap (20, 30)", "21–29"]
            ]
          },
          code: {
            title: "Classic gap-lock deadlock: 'select then insert if missing' (MySQL, two sessions)",
            src: `-- Both sessions, REPEATABLE READ, no row with id 7 exists yet
-- A: START TRANSACTION;
-- A: SELECT * FROM t WHERE id = 7 FOR UPDATE;   -- empty -> gap lock
-- B: START TRANSACTION;
-- B: SELECT * FROM t WHERE id = 7 FOR UPDATE;   -- empty -> gap lock too (compatible)
-- A: INSERT INTO t (id) VALUES (7);             -- waits: B holds the gap
-- B: INSERT INTO t (id) VALUES (7);             -- waits on A -> DEADLOCK (1213)

-- Safer: let the unique key arbitrate in one statement
INSERT INTO t (id, val) VALUES (7, 'x')
  ON DUPLICATE KEY UPDATE val = VALUES(val);`
          },
          tips: [
            "Inspect current locks with `SELECT * FROM performance_schema.data_locks;` and the last deadlock with `SHOW ENGINE INNODB STATUS`.",
            "Always index the columns used in `UPDATE … WHERE` and `FOR UPDATE`; otherwise InnoDB locks far more rows than you expect."
          ],
          qa: [
            ["What is a gap lock in InnoDB?", "A lock on the **space between index records**. It prevents other transactions from **inserting** into that range, which is how Repeatable Read stops phantoms for locking reads. Gap locks are purely inhibitive: two transactions can hold the same gap lock."],
            ["What is a next-key lock?", "A **record lock on an index entry plus a gap lock on the gap before it**. InnoDB uses next-key locks for locking reads and index scans at Repeatable Read, so neither the matched rows nor new rows in the scanned range can change."],
            ["Why do two 'SELECT … FOR UPDATE then INSERT' transactions deadlock in MySQL?", "When the row is missing, each `FOR UPDATE` takes a **gap lock** on the same gap; gap locks are compatible, so both succeed. Each `INSERT` then needs an **insert intention** lock, which waits for the other's gap lock. That is a cycle. Fix with `INSERT … ON DUPLICATE KEY UPDATE`, a unique key plus catching the error, or Read Committed."]
          ]
        },
        {
          id: "two-phase-locking", t: "Two-phase locking (2PL)", level: "adv",
          tldr: "2PL guarantees serializability by having each transaction acquire all its locks before releasing any.",
          points: [
            "**Growing phase**: the transaction may acquire locks but not release any. **Shrinking phase**: it may release but not acquire.",
            "Any schedule that follows 2PL is **conflict-serializable**: the lock point of each tx gives a valid serial order.",
            "**Strict 2PL** holds all **exclusive** locks until commit/abort; **strong strict (rigorous) 2PL** holds all locks until the end. This avoids cascading aborts and is what real DBs do.",
            "To prevent phantoms 2PL needs **predicate or index-range locks**, not only row locks.",
            "Downsides: readers block writers and vice versa, and **deadlocks** are possible, so a deadlock detector is required.",
            "Do not confuse **2PL** (locking inside one database) with **2PC** (atomic commit across several databases)."
          ],
          tips: [
            "SQL Server Serializable and InnoDB Serializable are essentially strict 2PL with range locks.",
            "MVCC + 2PL for writers is the common hybrid: writes lock, reads use snapshots."
          ],
          qa: [
            ["What is two-phase locking?", "A protocol where every transaction first **acquires** locks (growing phase) and, once it releases any lock, never acquires another (shrinking phase). It guarantees **conflict-serializable** schedules. In practice databases use **strict 2PL**, holding locks until commit."],
            ["Why do databases use strict 2PL instead of basic 2PL?", "With basic 2PL a transaction might release an X lock before commit; another tx could read that data, and if the first then aborts, the second must abort too (**cascading abort**) and the schedule may not be recoverable. Holding locks until commit avoids that."],
            ["Difference between 2PL and 2PC?", "**2PL** is a **concurrency control** protocol inside one database for isolation. **2PC** is an **atomic commitment** protocol across multiple databases/participants so they all commit or all abort. They solve different problems and are often used together."]
          ],
          hood: {
            impl: "Lock count rises to a peak (lock point), then falls; strict 2PL drops everything at commit.",
            diagram: `  locks held
     ▲
     │              lock point
     │          ┌────────┐
     │       ┌──┘        └──┐            basic 2PL
     │    ┌──┘              └──┐
     │ ┌──┘                    └──┐
     └─┴──────────────────────────┴──────▶ time
       growing phase    shrinking phase

     ▲
     │          ┌──────────────────┐
     │       ┌──┘                  │       strict 2PL
     │    ┌──┘                     │
     │ ┌──┘                        │ COMMIT: release all
     └─┴───────────────────────────┴─────▶ time`,
            points: [
              "Ordering transactions by their lock point gives an equivalent serial schedule.",
              "The waiting caused by 2PL is why deadlock detection (a wait-for graph) is built into every lock manager."
            ]
          }
        },
        {
          id: "select-for-update", t: "SELECT FOR UPDATE, NOWAIT & SKIP LOCKED", level: "mid",
          tldr: "Locking reads take row locks at read time so nobody can change the rows before you write; NOWAIT and SKIP LOCKED control what happens on contention.",
          points: [
            "`SELECT … FOR UPDATE` locks the returned rows exclusively until the tx ends. Other `FOR UPDATE`/`UPDATE`/`DELETE` on them wait; plain MVCC reads do not.",
            "`FOR SHARE` (MySQL 8 / Postgres; older MySQL `LOCK IN SHARE MODE`) takes a shared lock: others can read-lock but not modify.",
            "Postgres adds weaker modes: `FOR NO KEY UPDATE` (default for most UPDATEs) and `FOR KEY SHARE` (taken by FK checks), which reduce FK-related blocking.",
            "`NOWAIT`: fail immediately if a row is locked (good for 'someone else is editing this' UX). `SKIP LOCKED`: silently skip locked rows (good for **work queues**). Postgres 9.5+, MySQL 8.0+, Oracle; SQL Server uses `WITH (UPDLOCK, READPAST)`.",
            "Only lock what you need: add a selective `WHERE`, an index, and `LIMIT`. Without an index InnoDB may lock a large range."
          ],
          table: {
            head: ["Clause", "If row is locked", "Typical use"],
            rows: [
              ["`FOR UPDATE`", "Wait (up to lock timeout)", "Read-then-update a balance or seat"],
              ["`FOR UPDATE NOWAIT`", "Error immediately", "Fail fast, show 'record busy'"],
              ["`FOR UPDATE SKIP LOCKED`", "Skip that row", "Many workers pulling jobs from a table"],
              ["`FOR SHARE`", "Wait only for writers", "Make sure a parent row is not deleted meanwhile"]
            ]
          },
          code: [
            {
              title: "Pessimistic transfer (Postgres / MySQL)",
              src: `BEGIN;
-- lock both rows in a fixed order (lowest id first) to avoid deadlocks
SELECT id, balance FROM account WHERE id IN (1, 2) ORDER BY id FOR UPDATE;
-- app checks balance >= 200
UPDATE account SET balance = balance - 200 WHERE id = 1;
UPDATE account SET balance = balance + 200 WHERE id = 2;
COMMIT;`
            },
            {
              title: "Job queue with SKIP LOCKED (Postgres)",
              src: `-- Each worker runs this; workers never grab the same job and never wait.
WITH next_job AS (
  SELECT id FROM jobs
  WHERE status = 'queued'
  ORDER BY created_at
  LIMIT 10
  FOR UPDATE SKIP LOCKED
)
UPDATE jobs j SET status = 'running', started_at = now()
FROM next_job
WHERE j.id = next_job.id
RETURNING j.id, j.payload;`
            }
          ],
          tips: [
            "`SKIP LOCKED` gives an **inconsistent view on purpose**. Never use it where you need to see every row (reports, balances).",
            "`FOR UPDATE` in Postgres Read Committed re-checks the `WHERE` against the newest row version after waiting, so the row may drop out of the result."
          ],
          qa: [
            ["What does `SELECT … FOR UPDATE` do?", "It reads rows and takes an **exclusive row lock** on each one until the transaction ends. Other transactions trying to update, delete or lock those rows **wait**. It turns a read-modify-write into a safe pessimistic pattern and prevents lost updates and write skew on those rows."],
            ["Difference between `NOWAIT` and `SKIP LOCKED`?", "Both avoid waiting. **`NOWAIT`** raises an error as soon as a requested row is locked, so the whole statement fails. **`SKIP LOCKED`** leaves locked rows out of the result and returns the rest. NOWAIT fits 'edit this record' screens; SKIP LOCKED fits job queues with many workers."],
            ["How would you build a reliable job queue on a relational database?", "A `jobs` table with a status column and an index on (status, created_at). Workers run `SELECT … FOR UPDATE SKIP LOCKED LIMIT n` inside a short transaction to **claim** jobs (set status 'running', worker id, lease time), then process them outside that tx and mark done. A reaper re-queues jobs whose lease expired. Processing must be **idempotent** because a job can run twice after a crash."]
          ]
        }
      ]
    },
    {
      g: "Conflicts, deadlocks & long transactions",
      items: [
        {
          id: "optimistic-pessimistic", t: "Optimistic vs pessimistic concurrency", level: "basic",
          tldr: "Pessimistic control locks before acting; optimistic control acts without locks and checks for conflicts at write time.",
          points: [
            "**Pessimistic**: `SELECT … FOR UPDATE` (or a higher isolation level using locks). Safe and simple when conflicts are frequent, but blocks others and can deadlock.",
            "**Optimistic**: add a `version` (or `updated_at`) column; `UPDATE … SET …, version = version + 1 WHERE id = ? AND version = ?`. If 0 rows changed, someone else won: reload and retry or show an error.",
            "Optimistic works across **long user think-time** (edit form open for minutes) because no DB lock is held between read and write.",
            "ORMs support it: JPA/Hibernate `@Version` throws `OptimisticLockException`; Django needs a manual filtered update; EF Core uses concurrency tokens/`rowversion`.",
            "Rule of thumb: **low contention → optimistic**; **high contention or expensive retries → pessimistic**."
          ],
          table: {
            head: ["", "Optimistic", "Pessimistic"],
            rows: [
              ["When the conflict is found", "At write/commit time", "At read time (you wait)"],
              ["Holds DB locks between read and write", "No", "Yes"],
              ["Cost under heavy contention", "Many retries, wasted work", "Waiting, possible deadlocks"],
              ["Good for", "Web forms, rarely edited rows, REST with ETags", "Hot counters, money, seat holds in one request"]
            ]
          },
          code: {
            title: "Optimistic locking with a version column",
            src: `CREATE TABLE product (id INTEGER PRIMARY KEY, price INTEGER, version INTEGER NOT NULL DEFAULT 1);
INSERT INTO product (id, price) VALUES (1, 500);

-- Users A and B both loaded the row at version 1.
UPDATE product SET price = 450, version = version + 1 WHERE id = 1 AND version = 1;
SELECT changes() AS a_updated;
UPDATE product SET price = 480, version = version + 1 WHERE id = 1 AND version = 1;
SELECT changes() AS b_updated;   -- 0: stale version, B must reload and retry
SELECT * FROM product;`,
            out: `a_updated
---------
1        
b_updated
---------
0        
id  price  version
--  -----  -------
1   450    2`
          },
          tips: [
            "HTTP has the same idea: send `ETag` with GET and require `If-Match` on PUT; reply `412 Precondition Failed` on mismatch.",
            "Timestamps make weak version columns (clock resolution, clock skew). Prefer an integer counter."
          ],
          qa: [
            ["Difference between optimistic and pessimistic locking?", "**Pessimistic locking** assumes conflicts will happen and **locks the data up front** (`FOR UPDATE`), so others wait. **Optimistic locking** assumes conflicts are rare, takes **no lock**, and on write checks that the row's **version** is unchanged; if it changed, the update affects 0 rows and the app retries or reports a conflict."],
            ["How do you implement optimistic locking in SQL?", "Add a `version` column. Read it with the row. Update with `WHERE id = :id AND version = :readVersion` and set `version = version + 1`. Check the **affected row count**: 1 means success, 0 means someone else updated it first."],
            ["Two users edit the same product page for five minutes. Which approach?", "**Optimistic.** Holding a DB lock for minutes of user think-time would block everyone and leak locks when users close the tab. Use a version column or ETag, and on conflict show 'this item changed, please review'."]
          ]
        },
        {
          id: "deadlocks", t: "Deadlocks: detection, prevention & lock ordering", level: "mid",
          tldr: "A deadlock is a cycle of transactions each waiting for a lock the next one holds; the DB breaks it by aborting a victim, and you prevent it mostly by lock ordering.",
          points: [
            "Classic case: T1 locks row A then wants B; T2 locks B then wants A. Neither can proceed.",
            "**Detection**: the lock manager builds a **wait-for graph** and looks for cycles. InnoDB checks immediately on each wait (`innodb_deadlock_detect`); Postgres checks after waiting `deadlock_timeout` (default 1 s).",
            "The **victim** is rolled back with an error: Postgres `deadlock detected` (SQLSTATE `40P01`), MySQL error **1213**, SQL Server error **1205**. InnoDB prefers the transaction that changed the fewest rows.",
            "**Prevention**: access rows/tables in a **consistent order** (e.g. by primary key), keep txs short, index your `WHERE` columns so fewer rows are locked, and lock everything you need up front.",
            "**Retry** the victim transaction; deadlocks are normal in busy OLTP systems, but frequent ones point to a design problem.",
            "Lock wait **timeouts** are different: no cycle, just waiting too long (MySQL error 1205 'Lock wait timeout exceeded')."
          ],
          table: {
            title: "Deadlock timeline",
            head: ["Time", "Session A", "Session B"],
            rows: [
              ["1", "`UPDATE account … WHERE id = 1` (locks 1)", ""],
              ["2", "", "`UPDATE account … WHERE id = 2` (locks 2)"],
              ["3", "`UPDATE account … WHERE id = 2` → waits for B", ""],
              ["4", "", "`UPDATE account … WHERE id = 1` → waits for A → cycle"],
              ["5", "continues and commits", "chosen as victim, rolled back"]
            ]
          },
          code: {
            title: "Prevention by ordering: always lock the lower id first (pseudo-SQL)",
            src: `-- transfer(from, to, amount): sort ids before locking
-- first  = LEAST(:from, :to), second = GREATEST(:from, :to)
BEGIN;
SELECT balance FROM account WHERE id = :first  FOR UPDATE;
SELECT balance FROM account WHERE id = :second FOR UPDATE;
UPDATE account SET balance = balance - :amount WHERE id = :from;
UPDATE account SET balance = balance + :amount WHERE id = :to;
COMMIT;`
          },
          tips: [
            "MySQL: `SHOW ENGINE INNODB STATUS` shows the latest deadlock; `innodb_print_all_deadlocks = ON` logs all of them. Postgres logs both queries in the server log.",
            "Foreign keys, unique checks, triggers and gap locks take locks you did not write explicitly. Read the deadlock report before guessing."
          ],
          qa: [
            ["What is a deadlock and how does a database handle it?", "A **deadlock** is a cycle where each transaction waits for a lock held by another, so none can continue. The DB periodically or immediately searches the **wait-for graph** for cycles, picks a **victim**, rolls it back and returns an error, which frees its locks so the others proceed. The application should retry the victim."],
            ["How do you prevent deadlocks?", "Acquire locks in a **consistent global order** (e.g. sort by primary key), keep transactions **short**, touch fewer rows (good indexes, narrow `WHERE`), take the strongest lock you will need first instead of upgrading S→X, and avoid user interaction inside transactions. Then add **retry logic** for the ones that still happen."],
            ["Difference between a deadlock and a lock wait timeout?", "A **deadlock** is a cycle that can never resolve, so the DB kills a victim at once (after detection). A **lock wait timeout** is a plain wait that lasted longer than the configured limit, e.g. behind a slow transaction; there is no cycle and only the waiting statement (or tx) fails."],
            ["Why can two transactions that update the same single row deadlock?", "Typically through a **lock upgrade**: both take a **shared** lock (e.g. `FOR SHARE`, an FK check, or InnoDB Serializable read), then both try to upgrade to **exclusive**. Each waits for the other's S lock to go away. Taking `FOR UPDATE` from the start avoids it."]
          ]
        },
        {
          id: "long-transactions", t: "Long-running transactions: risks & guards", level: "mid",
          tldr: "A long open transaction holds locks and old snapshots, which blocks others, bloats storage and can stall replication and DDL.",
          points: [
            "**Lock contention**: rows or tables it touched stay locked, so other writers queue behind it; a waiting DDL then blocks every new query.",
            "**MVCC bloat**: Postgres VACUUM cannot remove dead tuples newer than the oldest open snapshot; InnoDB cannot purge undo (`History list length` grows), slowing reads.",
            "**Idle in transaction** sessions (app opened a tx then went to do an HTTP call or crashed without closing) are the most common culprit.",
            "**Replication & recovery**: huge transactions produce big log bursts, delay replicas, and take long to roll back on failure or crash recovery.",
            "Guards: Postgres `idle_in_transaction_session_timeout`, `statement_timeout`, `lock_timeout`, `transaction_timeout` (Postgres 17+); MySQL `innodb_lock_wait_timeout`, `max_execution_time` (SELECT only). Monitor `pg_stat_activity` / `information_schema.innodb_trx`.",
            "For big data changes, **batch** them (e.g. 1,000–10,000 rows per transaction) instead of one giant `UPDATE`."
          ],
          code: {
            title: "Finding long or idle transactions (Postgres)",
            src: `SELECT pid, usename, state,
       now() - xact_start AS tx_age,
       left(query, 60)    AS last_query
FROM pg_stat_activity
WHERE xact_start IS NOT NULL
ORDER BY xact_start
LIMIT 5;

-- Guard rails (per role or in postgresql.conf)
ALTER ROLE app SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE app SET statement_timeout = '15s';`
          },
          tips: [
            "Never call external services inside `@Transactional` methods. Fetch first, write in a short tx, publish after commit (or via an outbox).",
            "Long reporting queries belong on a read replica, or in Postgres a `READ ONLY DEFERRABLE` serializable tx."
          ],
          qa: [
            ["What problems does a long-running transaction cause?", "It **holds locks** so others wait or deadlock; it **pins an old snapshot** so MVCC cleanup (VACUUM/purge) cannot run, causing bloat and slower queries; it delays **DDL** and can create lock queues; and it makes **rollback, recovery and replication** slower because there is more log to process."],
            ["What does 'idle in transaction' mean in Postgres and why is it bad?", "The session has an **open transaction but is not running a query**, usually because the app is doing other work or forgot to commit. It holds its locks and snapshot indefinitely. Set `idle_in_transaction_session_timeout` to kill such sessions and fix the code path."],
            ["How would you update 50 million rows safely?", "Do it in **batches** by key range (`WHERE id BETWEEN x AND y`), each in its own short transaction, with a pause between batches to let replicas and vacuum catch up. Make it **restartable** (track the last id) and idempotent. Avoid one giant transaction that locks everything and bloats the log."]
          ]
        }
      ]
    },
    {
      g: "Distributed transactions & real scenarios",
      items: [
        {
          id: "distributed-transactions", t: "Distributed transactions: 2PC, sagas & outbox", level: "adv",
          tldr: "Across several databases or services you either coordinate one atomic commit (2PC) or accept eventual consistency with sagas and reliable messaging.",
          points: [
            "**Two-phase commit (2PC)**: a coordinator asks every participant to **PREPARE** (make the work durable and promise to commit); if all vote yes it sends **COMMIT**, else **ROLLBACK**.",
            "2PC is **blocking**: if the coordinator dies after participants prepared, they hold locks until it recovers ('in-doubt' transactions). It also adds latency and couples availability. Implemented by XA (MySQL `XA START/PREPARE/COMMIT`), Postgres `PREPARE TRANSACTION` / `COMMIT PREPARED`, MSDTC.",
            "**Saga**: a sequence of **local transactions**, each publishing an event or command for the next; on failure, run **compensating transactions** to undo earlier steps (refund, release stock). **Choreography** (events) or **orchestration** (a central coordinator).",
            "Sagas give **no isolation**: other requests can see intermediate states. Countermeasures: semantic locks (status = 'PENDING'), commutative updates, re-reading values, ordering steps so the riskiest is first.",
            "**Dual-write problem**: writing to the DB and publishing to Kafka are two systems; either can fail after the other. **Transactional outbox** fixes it: write the event to an `outbox` table in the **same local transaction**, and a relay (poller or CDC like Debezium) publishes it.",
            "Delivery from an outbox is **at-least-once**, so consumers must be **idempotent** (dedupe by event id, or an `inbox` table)."
          ],
          table: {
            head: ["", "2PC", "Saga"],
            rows: [
              ["Consistency", "Atomic, strong", "Eventual, with compensations"],
              ["Isolation", "Yes (locks held across all)", "None between steps"],
              ["Availability", "Blocked if coordinator/participant is down", "Each service commits independently"],
              ["Latency", "Extra round trips, locks held longer", "Async, but longer end-to-end flow"],
              ["Typical use", "Few DBs in one trust domain, XA brokers", "Microservices (order, payment, shipping)"]
            ]
          },
          code: {
            title: "Transactional outbox: business row and event commit together",
            src: `-- Transactional outbox: business row + event row commit together.
CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER);
CREATE TABLE outbox (id INTEGER PRIMARY KEY, topic TEXT, payload TEXT,
                     published INTEGER DEFAULT 0);

BEGIN;
INSERT INTO orders VALUES (42, 999);
INSERT INTO outbox (topic, payload)
  VALUES ('order.created', json_object('orderId', 42, 'total', 999));
COMMIT;

-- Relay process: read unpublished events, send to broker, then mark them.
SELECT id, topic, payload FROM outbox WHERE published = 0 ORDER BY id;
UPDATE outbox SET published = 1 WHERE id = 1;
SELECT count(*) AS pending FROM outbox WHERE published = 0;`,
            out: `id  topic          payload                   
--  -------------  --------------------------
1   order.created  {"orderId":42,"total":999}
pending
-------
0`
          },
          tips: [
            "Postgres `PREPARE TRANSACTION` is disabled by default (`max_prepared_transactions = 0`), and forgotten prepared transactions hold locks and block VACUUM.",
            "Compensations are business actions, not rollbacks: you cannot 'unsend' an email, so send it after the saga is certain or send a follow-up."
          ],
          qa: [
            ["How does two-phase commit work and what is its weakness?", "Phase 1: the coordinator sends **PREPARE**; each participant writes its changes durably, keeps its locks and votes yes or no. Phase 2: if all voted yes the coordinator logs **COMMIT** and tells everyone to commit; otherwise it tells them to roll back.\nWeakness: it is **blocking**. If the coordinator fails after prepare, participants are **in doubt** and must hold locks until it returns. It also adds latency and ties every service's availability together."],
            ["What is the saga pattern?", "A long business transaction split into **local transactions** in each service, linked by events or an orchestrator. If a step fails, previously completed steps are undone by **compensating transactions** (e.g. cancel order, refund payment). It gives eventual consistency without distributed locks, but no isolation between steps."],
            ["Choreography vs orchestration sagas?", "**Choreography**: each service listens for events and emits the next event; no central brain, loose coupling, but the flow is hard to see and debug as it grows. **Orchestration**: a coordinator service tells each participant what to do and handles failures; the flow is explicit and testable, at the cost of a central component."],
            ["What is the transactional outbox pattern and why is it needed?", "It solves the **dual-write problem**: you cannot atomically update the DB and publish to a message broker. Instead you insert the event into an **outbox table in the same local transaction** as the business change. A separate relay (polling or CDC) reads the outbox and publishes. Events are never lost, but may be sent **more than once**, so consumers must be idempotent."]
          ],
          hood: {
            impl: "2PC: everyone votes in phase 1; the coordinator's logged decision is final in phase 2.",
            diagram: `  Coordinator            Participant A        Participant B
      │                        │                    │
      │──── PREPARE ──────────▶│                    │
      │──── PREPARE ───────────┼───────────────────▶│
      │                        │ write + lock,      │ write + lock,
      │                        │ log PREPARED       │ log PREPARED
      │◀─────────── YES ───────│                    │
      │◀─────────── YES ───────┼────────────────────│
      │                        │                    │
  log COMMIT decision   ← crash here = participants "in doubt"
      │                        │                    │
      │──── COMMIT ───────────▶│                    │
      │──── COMMIT ────────────┼───────────────────▶│
      │◀─────────── ACK ───────│                    │
      │◀─────────── ACK ───────┼────────────────────│`,
            points: [
              "Once a participant voted YES it can no longer decide alone; it must wait for the coordinator's decision.",
              "3PC and consensus-based commit (e.g. Paxos/Raft in Spanner, CockroachDB) reduce the blocking problem."
            ]
          }
        },
        {
          id: "choosing-isolation", t: "Choosing isolation: bank transfer, inventory, seat booking", level: "adv",
          tldr: "Pick the cheapest technique that makes the invariant impossible to break: atomic updates, constraints, row locks, or Serializable with retries.",
          points: [
            "**Bank transfer**: guard the debit in SQL (`… WHERE balance >= :amt`) and check the row count, or lock both rows in id order with `FOR UPDATE`. Read Committed is enough with these. Add an idempotency key so a retried request does not transfer twice.",
            "**Inventory**: never read stock into app memory and write it back. Use `UPDATE stock SET qty = qty - :n WHERE sku = :s AND qty >= :n` and check rows affected; or a `CHECK (qty >= 0)` constraint as a backstop.",
            "**Seat booking**: make the database enforce it with a **UNIQUE (show_id, seat)** constraint. For time ranges (rooms, doctors) use a Postgres **exclusion constraint** or Serializable, because 'check then insert' is a phantom/write-skew trap.",
            "**Invariants across rows** (at least one doctor on call, total budget ≤ limit): use **Serializable** with retry, or lock a shared parent row (`SELECT … FROM shift WHERE id = :s FOR UPDATE`) to serialize the decision.",
            "**Reports and dashboards**: Repeatable Read / snapshot (or a read replica) for a consistent picture without blocking writers.",
            "General rule: start at the default Read Committed, push correctness into **single atomic statements and constraints**, and raise isolation only for the transactions that need it."
          ],
          table: {
            head: ["Scenario", "Main risk", "Recommended approach"],
            rows: [
              ["Bank transfer", "Lost update, overdraft, deadlock", "Guarded atomic UPDATEs or FOR UPDATE in id order; idempotency key"],
              ["Inventory decrement", "Lost update, overselling", "Conditional atomic UPDATE + CHECK (qty >= 0)"],
              ["Seat booking", "Double booking (race on insert)", "UNIQUE constraint; or hold row FOR UPDATE / SKIP LOCKED"],
              ["Room/time-slot booking", "Phantom / write skew on overlap check", "Exclusion constraint (PG) or Serializable + retry"],
              ["On-call / quota rules", "Write skew", "Serializable, or lock a parent row"],
              ["Analytics report", "Read skew across queries", "Repeatable Read / snapshot, read replica"]
            ]
          },
          code: [
            {
              title: "Inventory: conditional atomic decrement",
              src: `-- Inventory: decrement only if stock remains (no read-then-write gap).
CREATE TABLE stock (sku TEXT PRIMARY KEY, qty INTEGER NOT NULL);
INSERT INTO stock VALUES ('ticket', 1);

UPDATE stock SET qty = qty - 1 WHERE sku = 'ticket' AND qty >= 1;
SELECT changes() AS buyer1_ok;
UPDATE stock SET qty = qty - 1 WHERE sku = 'ticket' AND qty >= 1;
SELECT changes() AS buyer2_ok;
SELECT * FROM stock;`,
              out: `buyer1_ok
---------
1        
buyer2_ok
---------
0        
sku     qty
------  ---
ticket  0`
            },
            {
              title: "Seat booking: the UNIQUE constraint picks the winner",
              src: `-- Seat booking: let a UNIQUE constraint decide the winner.
CREATE TABLE booking (
  show_id INTEGER, seat TEXT, user_name TEXT,
  UNIQUE (show_id, seat)
);
INSERT INTO booking VALUES (7, 'A1', 'alice') ON CONFLICT DO NOTHING;
SELECT changes() AS alice_got_it;
INSERT INTO booking VALUES (7, 'A1', 'bob') ON CONFLICT DO NOTHING;
SELECT changes() AS bob_got_it;
SELECT * FROM booking;`,
              out: `alice_got_it
------------
1           
bob_got_it
----------
0         
show_id  seat  user_name
-------  ----  ---------
7        A1    alice`
            },
            {
              title: "Bank transfer: guarded debit, check rows affected",
              src: `CREATE TABLE account (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL);
INSERT INTO account VALUES (1, 100), (2, 0);

-- Transfer 150 only if the money is there: guard in the WHERE clause.
BEGIN;
UPDATE account SET balance = balance - 150 WHERE id = 1 AND balance >= 150;
SELECT changes() AS debited;     -- 0 rows: the app must ROLLBACK
ROLLBACK;

BEGIN;
UPDATE account SET balance = balance - 80 WHERE id = 1 AND balance >= 80;
SELECT changes() AS debited;     -- 1 row: safe to credit and commit
UPDATE account SET balance = balance + 80 WHERE id = 2;
COMMIT;
SELECT * FROM account;`,
              out: `debited
-------
0      
debited
-------
1      
id  balance
--  -------
1   20     
2   80`
            },
            {
              title: "No double-booked rooms with an exclusion constraint (Postgres)",
              lang: "sql",
              src: `CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE room_booking (
  room_id int,
  during  tstzrange,
  EXCLUDE USING gist (room_id WITH =, during WITH &&)
);
-- A second overlapping INSERT for the same room fails with
-- a conflicting key error (SQLSTATE 23P01), even under Read Committed.`
            }
          ],
          tips: [
            "A conditional `UPDATE` is safe at Read Committed because the row lock makes the second updater re-check the `WHERE` against the committed new value.",
            "For a 'hold seat for 10 minutes' flow, store a hold row with an expiry; do not keep a DB transaction open while the user pays."
          ],
          qa: [
            ["How would you implement a bank transfer safely?", "In one short transaction: lock or guard the source row (`UPDATE … SET balance = balance - :amt WHERE id = :src AND balance >= :amt` and check 1 row affected, or `FOR UPDATE` both rows **in id order**), credit the destination, record a ledger entry, commit. Use an **idempotency key** so client retries do not double-transfer, and retry on deadlock/serialization errors. Read Committed is enough with these patterns."],
            ["How do you prevent overselling the last item in stock?", "Make the check and the decrement **one atomic statement**: `UPDATE stock SET qty = qty - 1 WHERE sku = ? AND qty > 0`, then check rows affected. Back it with `CHECK (qty >= 0)`. The row lock makes concurrent buyers serialize on that row, so only one succeeds. Avoid read-in-app-then-write, which loses updates."],
            ["Two users click 'book seat A1' at the same moment. How do you guarantee one wins?", "Let the database arbitrate with a **UNIQUE (show_id, seat)** constraint: the second insert fails (or does nothing with `ON CONFLICT DO NOTHING`), and the app tells that user the seat is gone. If seats are pre-created rows, use `UPDATE seat SET user_id = ? WHERE id = ? AND user_id IS NULL` and check the row count, or `FOR UPDATE NOWAIT`."],
            ["When would you actually choose Serializable?", "When correctness depends on a **rule across multiple rows or a predicate** that no single constraint or row lock can express, such as 'no overlapping shifts', 'sum of allocations ≤ budget' or 'at least one person on call'. In Postgres, SSI makes this practical, as long as the app **retries on 40001** and keeps those transactions short."]
          ]
        }
      ]
    }
  ]
});
