/* Dev Recall — Scaling Databases interview cheat sheet.
   Sources consulted: PostgreSQL 18 docs (high availability, replication settings, partitioning,
   uuidv7), MySQL 8.4 reference manual (replication, semi-synchronous replication, GTIDs),
   PgBouncer docs and changelog, HikariCP "About Pool Sizing", RFC 9562 (UUIDs), Vitess, Citus,
   CockroachDB, YugabyteDB and Google Cloud Spanner documentation, Apache Cassandra docs
   (consistency levels), Abadi's PACELC paper, Gilbert & Lynch's CAP proof, Kleppmann's
   "Designing Data-Intensive Applications", microservices.io (saga, CQRS), and common question
   lists (roadmap.sh, GeeksforGeeks, InterviewBit, system-design-primer on GitHub).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. */
DR.register({
  id: "scaling-databases",
  module: "databases",
  title: "Scaling Databases",
  sub: "Replication, partitioning, sharding, consistency, CAP/PACELC and distributed SQL",
  lang: "text",
  intro: "System design and senior backend interviews almost always reach the question **“and how does the database scale?”**. Interviewers want to see that you scale in the right order (optimise, cache, pool, replicate, then shard), that you know what each step costs (replication lag, hot shards, cross-shard queries, distributed transactions), and that you can use CAP, PACELC and consistency models correctly. Read the 15-minute revision first; the small simulations show the numbers behind each idea. Then switch to **Quiz** mode and answer out loud.",
  quick: [
    "Scale in order: **measure and optimise queries → cache → pool connections → scale up → read replicas → partition → shard**. Every step adds operational cost, so do not skip ahead.",
    "**Vertical scaling** = bigger machine (simple, has a ceiling, one failure domain). **Horizontal scaling** = more machines (no hard ceiling, but you now own distribution problems).",
    "Size a pool with **Little's law**: busy connections ≈ QPS × average query time. A pool far bigger than the database's cores makes things slower, not faster.",
    "**Read replicas** scale reads, not writes. Async replicas lag, so give users **read-your-writes** (route to primary after a write, or wait for the replica to reach the write's LSN/GTID).",
    "Replication: **single-leader** (simple, one write node), **multi-leader** (writes in many regions, conflicts), **leaderless** (quorums, Dynamo-style). Sync = no loss but slower; async = fast but can lose the last writes on failover; semi-sync = at least one replica has it.",
    "**Split brain** = two nodes both accept writes as primary. Prevent it with a majority-based failure detector (etcd/ZooKeeper/Raft) plus **fencing** (epoch tokens, STONITH).",
    "**Partitioning** splits a table inside one database; **sharding** spreads partitions across servers. Vertical partitioning splits columns, horizontal splits rows, **federation** splits by business function.",
    "Sharding strategies: **range** (good scans, hot tail), **hash** (even spread, no range scans), **directory/lookup** (flexible, extra hop), **geo** (data residency, low latency).",
    "A good **shard key** has high cardinality, even load, appears in most queries and keeps related rows together (for example `tenant_id`, `user_id`). It is very hard to change later.",
    "Hash mod N moves almost every key when N changes. **Consistent hashing** with **virtual nodes** moves only about 1/N of keys and keeps load even.",
    "**Hot spots / celebrity problem**: one key gets most traffic. Fix with key salting (split into sub-keys), caching, dedicated shards, or a hybrid fan-out.",
    "Cross-shard queries are **scatter-gather**: push down filters and LIMIT, merge at the coordinator, and rebuild AVG from SUM and COUNT. Avoid cross-shard joins by co-locating or denormalising.",
    "**2PC** gives atomic commits across nodes but blocks if the coordinator dies. **Sagas** use local transactions plus compensations and accept eventual consistency.",
    "Global IDs: **Snowflake** (41-bit ms time + 10-bit worker + 12-bit sequence), **UUIDv7** (RFC 9562, time-ordered, index friendly), ticket servers. Avoid random UUIDv4 as a clustered key.",
    "**CAP**: during a network partition you choose consistency (linearizability) or availability. **PACELC** adds: else (normal operation) you trade latency against consistency.",
    "**Quorums**: with N replicas, R + W > N means every read set overlaps the latest write set. N=3, W=2, R=2 is the classic setting."
  ],
  groups: [
    {
      g: "Foundations: scale the cheap way first",
      items: [
        {
          id: "scale-up-vs-out", t: "Vertical vs horizontal scaling", level: "basic",
          tldr: "Scale up (a bigger box) until it hurts, then scale out (more boxes), because scale-out turns one database into a distributed system.",
          points: [
            "**Vertical scaling (scale up)**: more CPU, RAM, faster NVMe disks and network on the same server. No code changes, and you keep ACID transactions and joins.",
            "Limits of scaling up: a hardware **ceiling**, cost that grows faster than capacity at the top end, a single failure domain, and a restart or failover to resize.",
            "**Horizontal scaling (scale out)**: add servers. For reads this means **replicas**; for writes and data size it means **sharding**.",
            "Scale-out brings distributed problems: replication lag, rebalancing, cross-node queries and transactions, partial failures and more moving parts to operate.",
            "Most databases are bound by one resource first: **CPU** (bad queries), **memory** (working set does not fit in cache), **disk IOPS**, or **connections**. Find which one before choosing a fix.",
            "Stateless app servers scale out easily. The database is hard to scale out because it holds **state** that must stay correct."
          ],
          table: {
            title: "Scale up vs scale out",
            head: ["", "Vertical (scale up)", "Horizontal (scale out)"],
            rows: [
              ["How", "Bigger instance class", "More nodes: replicas or shards"],
              ["App changes", "None", "Read/write routing, shard-aware queries"],
              ["Ceiling", "Largest machine you can buy", "Practically none (with good keys)"],
              ["Transactions & joins", "Unchanged, fully local", "Cross-node ones become hard and slow"],
              ["Availability", "One failure domain (add a standby)", "Failures are partial; better isolation"],
              ["Cost curve", "Gets steep at the top end", "Roughly linear, plus operations cost"],
              ["Best for", "Early and mid stage, most apps", "Write-heavy or huge datasets, global apps"]
            ]
          },
          tips: [
            "Say clearly: **replicas scale reads, shards scale writes and storage**. Mixing these up is a common red flag.",
            "Modern single nodes are very large. Many companies run a big Postgres or MySQL primary plus replicas for years before they need to shard."
          ],
          qa: [
            ["What is the difference between vertical and horizontal scaling of a database?", "**Vertical scaling** means moving to a bigger machine: more CPU, RAM and faster disks. It needs no code changes and keeps transactions and joins local, but it has a ceiling and stays a single failure domain.\n**Horizontal scaling** means adding machines: read replicas for read traffic, or shards for write traffic and data size. It has no hard ceiling, but you take on replication lag, routing, rebalancing and cross-node queries."],
            ["When would you choose to scale up instead of scaling out?", "When the workload still fits one machine, which is most of the time. Scaling up is cheap in engineering time and keeps the system simple.\nI would scale out when the **write rate**, **dataset size** or **failure isolation** need more than one node can give, or when the next bigger instance is no longer cost-effective."],
            ["Why is it harder to scale a database horizontally than an application server?", "App servers are **stateless**, so any request can go to any copy. A database holds **state**: each row must live somewhere, copies must agree, and transactions must stay correct across nodes. That brings replication, consistency, partitioning and failover problems that stateless services do not have."]
          ]
        },
        {
          id: "optimise-first", t: "Query optimisation & caching first", level: "basic",
          tldr: "Most “we need to shard” problems are really missing indexes, N+1 queries or no cache; fix those first because they are 10–100× cheaper.",
          points: [
            "**Measure first**: slow query log (MySQL), `pg_stat_statements` (Postgres), APM traces. Optimise the queries that use the most **total** time, not just the slowest single one.",
            "Read plans with `EXPLAIN` / `EXPLAIN ANALYZE`. Look for full scans on big tables, bad row estimates, sorts spilling to disk and nested loops over large inputs.",
            "Typical fixes: the right **composite index** (equality columns first, then range), covering indexes, removing **N+1** queries, keyset pagination instead of large `OFFSET`, and batching writes.",
            "**Cache** hot, read-heavy data in Redis or Memcached. **Cache-aside** is the default: read cache → on miss read DB → set with TTL; on write update DB then delete the key.",
            "Other cheap wins: **materialized views** or summary tables for heavy aggregates, denormalised columns (counters), moving analytics to a separate replica or warehouse, and archiving cold data.",
            "Protect the DB from **cache stampedes**: request coalescing (single-flight), jittered TTLs, and serving stale values while one worker refreshes."
          ],
          table: {
            title: "The scaling ladder (cheapest first)",
            head: ["Step", "Fixes", "Main cost"],
            rows: [
              ["Indexes & query fixes", "CPU and IO from bad plans", "Some write overhead per index"],
              ["Caching", "Repeated reads", "Staleness and invalidation bugs"],
              ["Connection pooling", "Too many connections", "Session-state limits in poolers"],
              ["Scale up", "General headroom", "Money, a resize window"],
              ["Read replicas", "Read throughput", "Replication lag"],
              ["Partitioning", "Huge tables, retention", "Partition key in queries and keys"],
              ["Federation / sharding", "Write throughput, data size", "Distributed queries, transactions, ops"]
            ]
          },
          code: {
            title: "An index turns a full scan into a seek (SQLite plan)",
            lang: "sql",
            src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INT, status TEXT, total INT);
EXPLAIN QUERY PLAN SELECT id, total FROM orders WHERE user_id = 42 AND status = 'paid';
CREATE INDEX idx_orders_user_status ON orders(user_id, status);
EXPLAIN QUERY PLAN SELECT id, total FROM orders WHERE user_id = 42 AND status = 'paid';`,
            out: `QUERY PLAN
\`--SCAN orders
QUERY PLAN
\`--SEARCH orders USING INDEX idx_orders_user_status (user_id=? AND status=?)`
          },
          tips: [
            "An index on `(status, user_id)` would also work here, but `(user_id, status)` also serves queries that filter on `user_id` alone. Put the most selective, most commonly used equality column first.",
            "A cache does not reduce write load. If writes are the bottleneck, caching only buys time."
          ],
          qa: [
            ["Your database CPU is at 90%. What do you do before adding hardware?", "First find **what** is using it: `pg_stat_statements` or the slow query log, sorted by total time. Then check the plans of the top queries with `EXPLAIN ANALYZE`.\nUsually the fix is a missing or wrong **index**, an **N+1** pattern from the ORM, a large `OFFSET` pagination, or a report running on the primary. After that I would add a **cache** for hot reads. Only then would I scale up or add replicas."],
            ["Explain cache-aside and its main pitfalls.", "In **cache-aside** the app owns the cache: on read, try the cache, on a miss read the DB and store the value with a TTL; on write, update the DB and then **delete** the cache key.\nPitfalls: stale data if invalidation is missed, a race where an old read repopulates the key after a write (short TTLs or versioned keys help), and **stampedes** when a hot key expires (use single-flight or stale-while-revalidate)."],
            ["When does caching not help the database?", "When the load is **write-heavy**, when the data is rarely read twice (low hit ratio), or when every read needs fresh, strongly consistent data. In those cases you need write scaling (batching, queues, sharding) instead."]
          ]
        },
        {
          id: "connection-pooling", t: "Connection pooling", level: "basic",
          tldr: "Reuse a small, fixed set of database connections; the right pool size comes from Little's law, not from “more is better”.",
          points: [
            "Opening a connection costs a TCP and TLS handshake plus authentication. In **PostgreSQL** each connection is also a separate backend **process** with its own memory.",
            "**App-side pools** (HikariCP, SQLAlchemy pool, node-postgres `Pool`) live in each app instance. With 50 pods × 20 connections you already have 1,000 connections.",
            "**Server-side poolers** (PgBouncer, pgcat, Supavisor, RDS Proxy, ProxySQL for MySQL) sit in front of the DB and multiplex many client connections onto a few server ones.",
            "**Little's law**: busy connections = QPS × average time a connection is held. Slow queries and long transactions eat connections much faster than extra traffic does.",
            "More connections than the DB can run in parallel just adds context switching and lock contention. HikariCP's guide suggests starting near `cores × 2 + effective spindles` and then load testing.",
            "Serverless functions (Lambda) create **connection storms**; put a pooler or a data API in front of the database."
          ],
          table: {
            title: "PgBouncer pool modes",
            head: ["Mode", "Server connection returned", "Trade-off"],
            rows: [
              ["session", "When the client disconnects", "Safe for everything, little multiplexing"],
              ["transaction", "At the end of each transaction", "Best ratio; session state (SET, advisory locks, LISTEN, temp tables) is unsafe"],
              ["statement", "After each statement", "Multi-statement transactions are not allowed"]
            ]
          },
          code: [
            {
              title: "Little's law for pool sizing",
              lang: "py",
              src: `# Little's law: busy connections = arrival rate x time each query holds a connection
def busy_connections(qps, avg_ms):
    return qps * avg_ms / 1000

for qps, ms in [(1000, 5), (1000, 50), (20000, 5)]:
    print(f"{qps:>6} qps x {ms:>2} ms -> {busy_connections(qps, ms):5.0f} connections busy")

# A slow query hurts more than extra traffic: 10x latency = 10x connections
cores = 8
print("pool size to start testing from (cores * 2 + 1):", cores * 2 + 1)`,
              out: `  1000 qps x  5 ms ->     5 connections busy
  1000 qps x 50 ms ->    50 connections busy
 20000 qps x  5 ms ->   100 connections busy
pool size to start testing from (cores * 2 + 1): 17`
            },
            {
              title: "pgbouncer.ini (illustrative)",
              src: `[databases]
app = host=10.0.0.5 port=5432 dbname=app

[pgbouncer]
listen_port = 6432
pool_mode = transaction
max_client_conn = 5000        ; clients the bouncer accepts
default_pool_size = 40        ; real server connections per user/db pair
max_prepared_statements = 200 ; protocol-level prepared statements (1.21+)`
            }
          ],
          tips: [
            "Transaction-mode pooling breaks anything that relies on **session state**. Since PgBouncer 1.21, protocol-level named prepared statements work when `max_prepared_statements` is set.",
            "Set timeouts: pool acquire timeout, `statement_timeout` and `idle_in_transaction_session_timeout`, so one stuck request cannot hold a connection forever."
          ],
          qa: [
            ["Why do we need connection pooling?", "Creating a connection is expensive (network round trips, TLS, auth, and in Postgres a new process). **Pooling** keeps a set of open connections and lends them out per request or transaction.\nIt cuts latency and, more importantly, **caps** how many connections hit the database, which protects it from overload."],
            ["How do you choose a pool size?", "Start from **Little's law**: needed connections ≈ peak QPS × average time each connection is held. Then cap it near what the database can actually run in parallel (a small multiple of its cores) and **load test**.\nRemember the total across all app instances: pods × pool size must stay under the server's limit, or you need a server-side pooler."],
            ["What is the difference between session and transaction pooling in PgBouncer?", "In **session mode** a client keeps one server connection until it disconnects, so everything works but there is little sharing. In **transaction mode** the server connection goes back to the pool after each transaction, giving much higher multiplexing.\nThe cost: anything that depends on **session state** (`SET`, advisory locks, `LISTEN/NOTIFY`, temp tables, `WITH HOLD` cursors) can break, because the next transaction may run on a different server connection."]
          ]
        }
      ]
    },
    {
      g: "Replication & high availability",
      items: [
        {
          id: "read-replicas", t: "Read replicas, lag & read-your-writes", level: "basic",
          tldr: "Replicas copy the primary's log to serve reads; with async replication they lag, so you must route reads that need fresh data carefully.",
          points: [
            "The primary handles **all writes**. It streams its change log (Postgres **WAL**, MySQL **binlog**) to replicas, which replay it and serve **read-only** queries.",
            "Use them for read-heavy apps (often 80–95% reads), reports and analytics, backups, and as **failover candidates**.",
            "**Replication lag** is how far a replica is behind, in bytes, transactions or seconds. It grows with heavy write bursts, long queries on the replica, slow networks or big transactions.",
            "**Read-your-writes** options: read from the primary for a short time after a user writes; route to primary for that user's own data; or track the commit **LSN/GTID** and only use a replica that has replayed it.",
            "Other anomalies: **monotonic reads** (a user hits a fresh replica, then a staler one, and sees data go back in time). Fix with sticky routing per user or session.",
            "Monitor lag: `pg_stat_replication` (`replay_lag`) on the Postgres primary, `SHOW REPLICA STATUS` in MySQL. Take lagging replicas out of the read pool automatically."
          ],
          code: {
            title: "Read-your-writes by tracking the commit position (LSN)",
            lang: "js",
            src: `// Read-your-writes with LSN tracking: read from a replica only if it has
// already applied the user's last write; otherwise fall back to the primary.
const primary = { lsn: 0, data: new Map() };
const replica = { applied: 0, data: new Map(), backlog: [] };

function write(session, key, val) {
  primary.lsn++;
  primary.data.set(key, val);
  replica.backlog.push([primary.lsn, key, val]);   // async replication stream
  session.lastLsn = primary.lsn;                    // remember commit position
}
function replicate(n) {
  while (n-- > 0 && replica.backlog.length) {
    const [lsn, k, v] = replica.backlog.shift();
    replica.data.set(k, v);
    replica.applied = lsn;
  }
}
function read(session, key) {
  if (replica.applied >= session.lastLsn) return \`replica: \${replica.data.get(key)}\`;
  return \`primary: \${primary.data.get(key)} (replica at \${replica.applied}, need \${session.lastLsn})\`;
}

const alice = { lastLsn: 0 }, bob = { lastLsn: 0 };
write(alice, 'bio', 'v1');
replicate(1);
write(alice, 'bio', 'v2');               // replica has not seen this yet
console.log(read(alice, 'bio'));          // must see her own write
console.log(read(bob, 'bio'));            // others may read slightly stale data
replicate(1);
console.log(read(alice, 'bio'));`,
            out: `primary: v2 (replica at 1, need 2)
replica: v1
replica: v2`
          },
          tips: [
            "Replicas do **not** help write throughput: every replica must apply every write.",
            "In Postgres, long queries on a hot standby can be cancelled when they conflict with replayed changes; `hot_standby_feedback` avoids that at the cost of bloat on the primary.",
            "Postgres: `pg_current_wal_lsn()` on the primary and `pg_last_wal_replay_lsn()` on a replica. MySQL: `WAIT_FOR_EXECUTED_GTID_SET()` lets a replica wait for a given GTID set."
          ],
          qa: [
            ["What is replication lag and how does it affect users?", "**Replication lag** is the delay between a commit on the primary and the replica applying it. With async replication a user can save a profile, reload, hit a replica and see the **old** value. Lists can also jump backwards between requests if they hit different replicas."],
            ["How do you guarantee read-your-writes with read replicas?", "A few options, from simple to precise:\n1) After a write, send that user's reads to the **primary** for a short window (for example longer than p99 lag).\n2) Always read a user's **own data** from the primary and others' data from replicas.\n3) Store the commit **LSN/GTID** in the session and only read from a replica that has replayed at least that position, otherwise fall back to the primary or wait briefly."],
            ["Can read replicas fix a write bottleneck?", "No. Every replica replays **every** write, so replicas add read capacity only. For write throughput you reduce writes (batching, queues, caching counters), scale up, or **shard**."],
            ["How would you handle a replica that falls far behind?", "Alert on lag, then have the router or proxy **remove** it from the read pool past a threshold. Find the cause: a huge transaction, a long-running query, IO limits or network. Add it back when it catches up, and make sure it is not chosen as the failover target while it is behind."]
          ],
          hood: {
            impl: "Replication is log shipping: the primary writes every change to its durable log first, and replicas fetch and replay the same log in order.",
            diagram: `   writes                                   reads
     │                                        │
┌────▼─────┐   WAL stream (async)   ┌─────────▼─────┐
│ Primary  │ ─────────────────────► │ Replica       │
│ LSN 120  │                        │ replayed 117  │
└──────────┘                        └───────────────┘
 commit = WAL flushed locally       lag = 3 records ≈ N bytes ≈ N ms
 (async: client gets OK before the replica has the change)`,
            points: [
              "Postgres **physical** streaming copies WAL bytes, so replicas are exact copies of the whole cluster. **Logical** replication (publications/subscriptions) sends row changes per table and works across major versions.",
              "MySQL replicas pull the **binlog** into a relay log and apply it, in parallel workers on modern versions. Row-based binlog format is the default.",
              "A **replication slot** makes the primary keep WAL until a replica has consumed it. A dead replica with a slot can fill the primary's disk, so monitor slots."
            ]
          }
        },
        {
          id: "replication-types", t: "Replication types: leaders, sync & async", level: "mid",
          tldr: "Choose how many nodes accept writes (one, many or any) and how long a commit waits for replicas (sync, semi-sync, async).",
          points: [
            "**Single-leader**: one primary takes writes, replicas follow. No write conflicts; the default for Postgres, MySQL, SQL Server and MongoDB replica sets.",
            "**Multi-leader**: several nodes (often one per region) accept writes and replicate to each other. Low local write latency and region failover, but **write conflicts** need resolution (LWW, CRDTs, app merge).",
            "**Leaderless** (Dynamo-style: Cassandra, ScyllaDB, Riak): the client or a coordinator writes to several replicas and reads from several, using **quorums**, read repair and anti-entropy.",
            "**Synchronous**: commit waits until a replica confirms. No data loss on failover, but higher latency, and writes stall if that replica is down.",
            "**Asynchronous**: commit returns after the local flush. Fast, but a failover can lose the last few transactions (RPO > 0).",
            "**Semi-synchronous**: wait for at least one replica to receive (not necessarily apply) the change, then return. MySQL's semi-sync falls back to async after a timeout; Postgres can wait for `FIRST n` or `ANY n` standbys."
          ],
          table: {
            title: "Replication topologies",
            head: ["", "Single-leader", "Multi-leader", "Leaderless"],
            rows: [
              ["Who accepts writes", "One primary", "Several leaders", "Any replica (quorum)"],
              ["Write conflicts", "None", "Yes: must resolve", "Yes: versions, LWW, read repair"],
              ["Write latency (multi-region)", "High for far regions", "Low (local leader)", "Tunable via W"],
              ["Failover", "Promote a replica", "Other leaders keep going", "No failover needed"],
              ["Examples", "Postgres, MySQL, MongoDB", "MySQL Group Replication (multi-primary), BDR, CouchDB", "Cassandra, ScyllaDB, Riak"]
            ]
          },
          code: [
            {
              title: "Choosing sync, quorum or async per transaction in Postgres",
              lang: "sql",
              src: `-- postgresql.conf on the primary: commit waits for any 1 of 2 standbys
-- synchronous_standby_names = 'ANY 1 (replica_a, replica_b)'

-- Per-transaction durability levels (strongest to weakest):
SET synchronous_commit = remote_apply;  -- standby has applied it: readable there
SET synchronous_commit = on;            -- standby has flushed it to disk
SET synchronous_commit = remote_write;  -- standby OS has it in memory
SET synchronous_commit = local;         -- only local flush (async replication)
SET synchronous_commit = off;           -- not even waiting for local flush`
            },
            {
              title: "Multi-leader conflict: last-write-wins vs version vectors",
              lang: "py",
              src: `def compare(a, b):
    keys = set(a) | set(b)
    a_le = all(a.get(k, 0) <= b.get(k, 0) for k in keys)
    b_le = all(b.get(k, 0) <= a.get(k, 0) for k in keys)
    if a_le and b_le:
        return "same version"
    if a_le:
        return "a happened before b -> keep b"
    if b_le:
        return "b happened before a -> keep a"
    return "concurrent -> real conflict, must merge"

# Same row edited in two regions at almost the same time (multi-leader)
us = {"title": "Blue", "ts": 1001, "vv": {"us": 2, "eu": 1}}
eu = {"title": "Green", "ts": 1002, "vv": {"us": 1, "eu": 2}}

winner = max(us, eu, key=lambda w: w["ts"])
loser = us if winner is eu else eu
print("LWW keeps:", winner["title"], "| silently drops:", loser["title"])
print("version vectors:", compare(us["vv"], eu["vv"]))
print("version vectors:", compare({"us": 1, "eu": 1}, {"us": 2, "eu": 1}))`,
              out: `LWW keeps: Green | silently drops: Blue
version vectors: concurrent -> real conflict, must merge
version vectors: a happened before b -> keep b`
            }
          ],
          tips: [
            "**Last-write-wins** silently loses data and depends on clocks. Use it only when losing a concurrent update is acceptable (for example caches or presence).",
            "Avoid multi-leader conflicts by design: route all writes for a given record (a user, a tenant) to one **home region**."
          ],
          qa: [
            ["Compare synchronous, asynchronous and semi-synchronous replication.", "**Synchronous**: the commit is acknowledged only after a replica confirms it, so a failover loses nothing, but every write pays a network round trip and stalls if the replica is unavailable.\n**Asynchronous**: the primary acknowledges after its local flush; fastest, but the newest commits can be lost if the primary dies.\n**Semi-synchronous**: wait for at least one replica to **receive** the change. It is a middle ground; in MySQL it falls back to async after a timeout, which you must know about."],
            ["When would you use multi-leader replication?", "Mainly for **multi-region** apps that need low-latency local writes and want to survive a region outage, and for offline-capable clients that sync later. The price is **conflict resolution**. I would still try to give each record a home region so real conflicts are rare."],
            ["How do leaderless databases like Cassandra stay consistent?", "Writes go to all N replicas and succeed when W acknowledge; reads ask R replicas and return the newest version. With **R + W > N** the sets overlap. Stale replicas are fixed by **read repair**, **hinted handoff** (a node holds writes for a down peer) and background **anti-entropy** with Merkle trees."],
            ["What is the problem with last-write-wins?", "**LWW** picks the write with the highest timestamp and throws the other away. Concurrent updates are silently lost, and clock skew can even let an older write win. **Version vectors** at least detect true concurrency so the app or a **CRDT** can merge."]
          ]
        },
        {
          id: "failover-split-brain", t: "Failover & split brain", level: "adv",
          tldr: "Failover promotes a replica when the primary dies; the hard part is being sure it is really dead and making sure the old one can never write again.",
          points: [
            "Steps: **detect** failure (missed heartbeats), **agree** on it (a majority, not one watcher), **choose** the most up-to-date replica, **fence** the old primary, **promote**, and **repoint** clients and other replicas.",
            "Tools: Patroni (Postgres, uses etcd/Consul/ZooKeeper as the source of truth), MySQL InnoDB Cluster / Group Replication, Orchestrator, and managed services such as RDS Multi-AZ or Aurora.",
            "**Split brain**: a network partition or a long pause makes two nodes believe they are primary. Both accept writes and the data diverges.",
            "Prevent it with a **majority quorum** (an odd number of voters across failure zones) and **fencing**: STONITH (power off the old node), revoking its VIP or credentials, or **fencing tokens** that storage checks.",
            "With async replication a failover loses the unreplicated tail. Know your **RPO** (data you may lose) and **RTO** (time to recover).",
            "When the old primary comes back it must rejoin as a **replica** (for example with `pg_rewind`), never as a second primary."
          ],
          code: {
            title: "Fencing tokens stop a stale leader",
            lang: "js",
            src: `// Storage rejects writes carrying an older fencing token (lease epoch).
class Storage {
  constructor() { this.maxToken = 0; this.value = null; }
  write(token, value, who) {
    if (token < this.maxToken) return \`\${who}: REJECTED (token \${token} < \${this.maxToken})\`;
    this.maxToken = token;
    this.value = value;
    return \`\${who}: ok (token \${token})\`;
  }
}
let epoch = 0;
const grantLeadership = () => ++epoch;    // e.g. from etcd / ZooKeeper

const db = new Storage();
const tokenA = grantLeadership();
console.log(db.write(tokenA, 'a', 'node-A'));
// node-A freezes (long GC pause / partition); its lease expires
const tokenB = grantLeadership();         // node-B is promoted
console.log(db.write(tokenB, 'b', 'node-B'));
// node-A wakes up and still believes it is the leader
console.log(db.write(tokenA, 'c', 'node-A'));
console.log('final value:', db.value);`,
            out: `node-A: ok (token 1)
node-B: ok (token 2)
node-A: REJECTED (token 1 < 2)
final value: b`
          },
          tips: [
            "Timeouts are a trade-off: too short gives false failovers during GC pauses or network blips; too long means more downtime.",
            "Clients must find the new primary: DNS with low TTL, a proxy (HAProxy, PgBouncer, RDS endpoints) or a driver that understands multiple hosts.",
            "Test failover regularly (game days). An untested failover plan usually fails when it is needed."
          ],
          qa: [
            ["What is split brain and how do you prevent it?", "**Split brain** is when two nodes both act as the primary, usually after a network partition, and both accept writes, so the data diverges and is hard to merge.\nPrevent it with **majority-based leader election** (Raft/etcd/ZooKeeper: a node can lead only while it holds a lease granted by a majority), an odd number of voters across zones, and **fencing**: STONITH, revoking network access, or fencing tokens that storage checks so the old leader's writes are rejected."],
            ["Walk me through an automatic failover.", "Health checks miss several heartbeats. A **quorum** of observers agrees the primary is down. The system picks the replica with the highest replayed **LSN/GTID**, **fences** the old primary, promotes the replica, repoints the other replicas, and updates discovery (DNS, proxy or the leader key in etcd). Clients reconnect and retry. Later the old primary is rebuilt as a replica."],
            ["How much data can you lose in a failover?", "With **async** replication you lose whatever had not reached the promoted replica, so RPO is roughly the lag at failure time. With **sync** or semi-sync to the promoted replica, committed data is not lost (RPO ≈ 0), as long as you promote a replica that actually acknowledged the commits."]
          ],
          hood: {
            impl: "Leadership is a lease held in a consensus store; only a majority can grant it, so a partitioned minority can never elect its own leader.",
            diagram: `        network partition
                ┊
 ┌────────────┐ ┊ ┌────────────┐   ┌────────────┐
 │ node A     │ ┊ │ node B     │   │ etcd (3)   │
 │ old leader │ ┊ │ promoted   │◄──│ majority   │
 │ token = 1  │ ┊ │ token = 2  │   │ side       │
 └─────┬──────┘ ┊ └─────┬──────┘   └────────────┘
       │ write  ┊       │ write
       ▼        ┊       ▼
 ┌──────────────────────────────┐
 │ storage: accept token >= 2   │  → A is rejected
 └──────────────────────────────┘`,
            points: [
              "Node A cannot renew its lease because it cannot reach a majority of etcd, so a correct agent demotes itself when the lease runs out.",
              "Because A may be paused and not notice, the **fencing token** is the real safety net: storage refuses writes with an older epoch.",
              "Raft and Paxos based databases (CockroachDB, YugabyteDB, Spanner) build this into every replica group, so failover is automatic and loses no committed writes."
            ]
          }
        }
      ]
    },
    {
      g: "Partitioning & sharding",
      items: [
        {
          id: "partitioning", t: "Partitioning: vertical, horizontal & federation", level: "basic",
          tldr: "Split data so each piece is smaller: by columns (vertical), by rows (horizontal) or by business function (federation); sharding is horizontal partitioning across servers.",
          points: [
            "**Vertical partitioning**: move some columns to another table, for example large `bio`/`settings` blobs out of a hot `users` table. Rows get smaller and more fit in memory.",
            "**Horizontal partitioning**: split rows by a key (date, tenant, region) into partitions with the same schema. In one database this is **table partitioning**; across servers it is **sharding**.",
            "Postgres declarative partitioning supports `RANGE`, `LIST` and `HASH`. The planner **prunes** partitions that cannot match the `WHERE` clause.",
            "Huge win for **time-series and retention**: dropping or detaching an old partition is instant, while `DELETE` of millions of rows causes bloat and load.",
            "**Federation (functional partitioning)**: separate databases per domain (users, orders, catalog). Each DB is smaller and can scale on its own, but joins across them move into the app.",
            "Partitioning alone does not add hardware; it improves maintenance, pruning and index sizes. Sharding adds machines."
          ],
          table: {
            title: "Ways to split data",
            head: ["Type", "Splits by", "Example", "Main downside"],
            rows: [
              ["Vertical partitioning", "Columns", "`users` + `user_profiles`", "Extra join for full rows"],
              ["Horizontal partitioning", "Rows, same server", "`events` by month", "Queries must filter on the key to prune"],
              ["Sharding", "Rows, many servers", "Users by hash of `user_id`", "Cross-shard queries and transactions"],
              ["Federation", "Business function", "Users DB, Orders DB, Catalog DB", "No joins or transactions across DBs"]
            ]
          },
          code: {
            title: "Range partitioning by month in PostgreSQL",
            lang: "sql",
            src: `CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id  bigint      NOT NULL,
  created_at timestamptz NOT NULL,
  payload    jsonb,
  PRIMARY KEY (id, created_at)      -- unique keys must include the partition key
) PARTITION BY RANGE (created_at);

CREATE TABLE events_2026_11 PARTITION OF events
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');
CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- Partition pruning: the plan only scans events_2026_12
EXPLAIN SELECT count(*) FROM events WHERE created_at >= '2026-12-01';

-- Retention: detach and drop instead of a huge DELETE
ALTER TABLE events DETACH PARTITION events_2026_11;
DROP TABLE events_2026_11;`
          },
          tips: [
            "Queries that do not filter on the partition key scan **every** partition. Pick the key from the main access pattern.",
            "Too many tiny partitions hurt planning time. Create future partitions ahead of time (pg_partman or a scheduled job)."
          ],
          qa: [
            ["What is the difference between partitioning and sharding?", "**Partitioning** splits a table into pieces, usually inside one database server; the database still manages it as one logical table. **Sharding** is horizontal partitioning where the pieces live on **different servers**, so it adds capacity but also routing, rebalancing and cross-node query problems."],
            ["Vertical vs horizontal partitioning?", "**Vertical** splits **columns**: rarely used or large columns move to another table so the hot table stays narrow. **Horizontal** splits **rows** by a key, such as month or tenant, into partitions with the same schema."],
            ["What is database federation?", "**Federation** (functional partitioning) gives each business area its own database: users, orders, products. Each database is smaller, gets its own cache and can scale and fail independently. The costs are no cross-database joins or transactions and more app logic, which fits naturally with microservices that own their data."]
          ]
        },
        {
          id: "sharding-strategies", t: "Sharding strategies: range, hash, directory, geo", level: "basic",
          tldr: "Range keeps neighbours together but creates hot tails; hash spreads load but kills range scans; a directory is flexible but adds a lookup; geo puts data near its users.",
          points: [
            "**Range sharding**: each shard owns a key range (ids 0–1M, A–F, a date range). Range scans hit one shard, but sequential keys (time, auto-increment) send all new writes to the **last** shard.",
            "**Hash sharding**: `shard = hash(key) mod N` or a hash ring. Even spread of data and writes, but range queries become scatter-gather. Use a **stable** hash (not a per-process randomised one).",
            "**Directory (lookup) sharding**: a mapping table says which shard holds each key or tenant. You can move single tenants and put big customers on their own shard, but the directory must be fast, cached and highly available.",
            "**Geo sharding**: shard by region or country. Gives low latency and helps with **data residency** laws (for example GDPR), but users who travel or interact across regions need care.",
            "Many real systems combine them: geo first, then hash by `user_id` inside a region; or a directory of tenants pointing at hash-sharded clusters.",
            "Modern systems split into many more **logical shards** than servers (for example 4,096 virtual shards on 16 hosts), so rebalancing moves whole logical shards."
          ],
          table: {
            title: "Strategy comparison",
            head: ["Strategy", "Even load", "Range scans", "Rebalancing", "Typical use"],
            rows: [
              ["Range", "Risky (hot ranges)", "Efficient", "Split hot ranges", "Time series, ordered keys; HBase, Bigtable, CockroachDB"],
              ["Hash", "Good", "Scatter-gather", "Hard with mod N; easy with ring or many vshards", "User data, key-value; Cassandra, DynamoDB"],
              ["Directory", "You control it", "Depends on layout", "Easiest: update the map", "Multi-tenant SaaS"],
              ["Geo", "Follows users", "Within a region", "Moving users across regions", "Residency, low latency"]
            ]
          },
          code: {
            title: "Range vs hash sharding for new users and for range scans",
            lang: "py",
            src: `import hashlib
from collections import Counter

SHARDS = 4

def range_shard(user_id):            # 4 ranges of 250,000 ids each
    return min(user_id // 250_000, SHARDS - 1)

def hash_shard(user_id):             # stable hash, NOT Python's hash()
    digest = hashlib.md5(str(user_id).encode()).hexdigest()
    return int(digest, 16) % SHARDS

newest = range(990_000, 1_000_000)   # new users are the most active
print("range:", sorted(Counter(range_shard(u) for u in newest).items()))
print("hash: ", sorted(Counter(hash_shard(u) for u in newest).items()))

scan = range(100_000, 100_050)       # WHERE id BETWEEN 100000 AND 100049
print("shards touched by range scan -> range:", len({range_shard(u) for u in scan}),
      "| hash:", len({hash_shard(u) for u in scan}))`,
            out: `range: [(3, 10000)]
hash:  [(0, 2457), (1, 2538), (2, 2502), (3, 2503)]
shards touched by range scan -> range: 1 | hash: 4`
          },
          tips: [
            "Python's built-in `hash()` for strings is randomised per process, and Java's `hashCode` can differ between types. Use a stable hash (MurmurHash, xxHash, MD5) for routing.",
            "With range sharding, avoid monotonic keys as the leading key part, or prefix them with a hash or bucket."
          ],
          qa: [
            ["Compare range-based and hash-based sharding.", "**Range sharding** keeps nearby keys together, so range scans and ordered reads hit one shard, but monotonic keys create a **hot shard** at the end and data can become uneven.\n**Hash sharding** spreads keys evenly and avoids hot ranges, but a range query must go to **all** shards, and adding shards with simple `mod N` moves almost all keys."],
            ["What is directory-based sharding and when would you use it?", "A **lookup service** maps each key (usually a tenant or user) to a shard. It is flexible: you can move one tenant, isolate a huge customer, or mix shard sizes.\nThe cost is an extra lookup on each request (cache it), and the directory becomes a critical component that must be highly available and consistent. It is common in **multi-tenant SaaS**."],
            ["Why shard by geography?", "To keep data **close to users** for low latency, and to satisfy **data residency** rules that require data to stay in a country or region. The hard cases are users moving between regions and features that join data from several regions."]
          ]
        },
        {
          id: "shard-key", t: "Choosing a shard key", level: "mid",
          tldr: "The shard key decides data placement, load balance and which queries stay on one shard, and it is very expensive to change later.",
          points: [
            "**High cardinality**: many distinct values, so data can be split into many pieces. `country` or `status` are poor keys.",
            "**Even distribution** of both data and **traffic**. A key can spread rows evenly and still concentrate requests (a celebrity user).",
            "**Query isolation**: the key should appear in most queries' `WHERE` clauses, so they go to one shard. Shard by what you filter by.",
            "**Co-location**: related rows should share the key so joins and transactions stay local. For example shard `orders`, `order_items` and `payments` by `customer_id` or `tenant_id`.",
            "**Not monotonic** for hash-free range sharding: timestamps and auto-increment ids pile new writes onto one shard.",
            "**Stable**: the value of a row's shard key should never change, otherwise the row must move between shards."
          ],
          table: {
            title: "Candidate keys for common apps",
            head: ["App", "Good key", "Why", "Bad key"],
            rows: [
              ["Multi-tenant SaaS", "`tenant_id`", "All tenant queries and joins stay on one shard", "`created_at` (hot tail)"],
              ["Social network", "`user_id` (hashed)", "Profile, posts by author live together", "`country` (low cardinality, skewed)"],
              ["E-commerce orders", "`customer_id`", "Order history is one-shard", "`order_status`"],
              ["Chat / messaging", "`conversation_id`", "Messages of a chat together, ordered", "`message_id` alone (a chat spread out)"],
              ["IoT metrics", "`(device_id, time bucket)`", "Spreads writes, keeps a device's series close", "`timestamp`"]
            ]
          },
          tips: [
            "List your top 5 queries by volume before you pick. The key that serves the most important ones wins; secondary access paths get **global secondary indexes** or a separate read model.",
            "Big tenants break `tenant_id` sharding. Plan for moving a whale tenant to its own shard (a directory helps)."
          ],
          qa: [
            ["How do you choose a shard key?", "I look at the main **access patterns** first. A good key has **high cardinality**, spreads **data and traffic** evenly, appears in almost every hot query so the query goes to one shard, keeps related data **co-located** so joins and transactions stay local, and never changes for a row.\nFor a SaaS product that is usually `tenant_id`; for a consumer app usually a hashed `user_id`."],
            ["What happens if you pick a bad shard key?", "You get **hot shards** (uneven load), lots of **scatter-gather** queries because the key is not in the filters, and cross-shard transactions because related data is spread out. Fixing it means **resharding**: copying all data to a new layout while serving traffic, which is one of the most expensive migrations there is."],
            ["How do you query by an attribute that is not the shard key?", "Options: a **global secondary index** (a separate table sharded by that attribute that maps it to the primary key), a **lookup table**, a **search index** (Elasticsearch/OpenSearch) fed by CDC, or a scatter-gather query if it is rare. Each extra index is eventually consistent unless the database maintains it transactionally."]
          ]
        },
        {
          id: "hot-spots", t: "Hot spots & the celebrity problem", level: "adv",
          tldr: "Even with a good key, one key can get a huge share of traffic; split the hot key, cache it, or handle it with a different path.",
          points: [
            "A **hot spot** is a shard with much more load than the others. Causes: skewed keys (celebrities, viral posts, big tenants), monotonic keys, or time-of-day patterns.",
            "**Key salting / splitting**: write to `key#0` … `key#k-1` at random and sum or merge on read. Writes spread out; reads get k times more expensive.",
            "**Sharded counters**: keep N counter rows for a like count and add them up (or aggregate them asynchronously). Writes never contend on one row.",
            "**Caching and coalescing**: hot reads come from a cache or CDN; many identical requests are collapsed into one DB read.",
            "**Isolation**: move a whale tenant or celebrity to a **dedicated shard**, or split a hot range (range-based systems like CockroachDB and Bigtable split and move hot ranges automatically).",
            "**Celebrity feeds**: fan-out-on-write to millions of followers is too expensive, so use **fan-out-on-read** for celebrities and fan-out-on-write for normal users (hybrid)."
          ],
          code: {
            title: "Salting a hot key spreads its writes",
            lang: "py",
            src: `import hashlib, random
from collections import Counter

random.seed(1)
SHARDS = 8

def shard(key):
    return int(hashlib.md5(key.encode()).hexdigest(), 16) % SHARDS

# 9,000 "like" writes hit one celebrity post, 1,000 hit normal posts
events = ["post:celeb"] * 9000 + [f"post:{i}" for i in range(1000)]

def salted(key):
    if key == "post:celeb":                       # only known hot keys get a suffix
        return f"{key}#{random.randrange(SHARDS)}"
    return key

plain = Counter(shard(k) for k in events)
spread = Counter(shard(salted(k)) for k in events)
print(f"busiest shard, plain : {max(plain.values()) / len(events):.0%} of writes")
print(f"busiest shard, salted: {max(spread.values()) / len(events):.0%} of writes")

# the price: reading the total must fan out to every sub-key and sum
subkeys = [f"post:celeb#{i}" for i in range(SHARDS)]
print("sub-keys to read:", len(subkeys), "| shards touched:", len({shard(k) for k in subkeys}))`,
            out: `busiest shard, plain : 91% of writes
busiest shard, salted: 25% of writes
sub-keys to read: 8 | shards touched: 5`
          },
          tips: [
            "Only salt keys you know are hot. Salting every key multiplies read cost for no reason.",
            "Detect hot keys with per-key metrics, sampling (`redis-cli --hotkeys` style), or database stats. You cannot fix what you cannot see."
          ],
          qa: [
            ["What is the celebrity problem and how do you solve it?", "A small number of keys (a celebrity's profile, a viral post) get a huge share of reads and writes, so the shard that owns them overloads while the rest are idle.\nFixes: **cache** hot reads aggressively; **split** hot keys into salted sub-keys or sharded counters; give very large accounts a **dedicated shard**; and for feeds use **fan-out-on-read** for celebrities instead of writing into millions of follower timelines."],
            ["How would you implement a like counter for a viral post?", "Do not update one row per like. Write likes as events or into **N sharded counter rows** (`post_id, bucket`) chosen at random, and either sum the buckets on read with a short cache, or aggregate them into the displayed count asynchronously. Keep the set of who liked what separately, keyed by user, to stop double likes."],
            ["Your monitoring shows one shard at 95% CPU and others at 20%. What do you do?", "First find out **why**: one hot key, a big tenant, or a bad key range. Short term: cache the hot data, rate-limit abusive clients, move traffic to replicas of that shard. Long term: split the hot range or salt the hot key, move the big tenant to its own shard, or reshard with a better key. Range-based distributed SQL can often split and rebalance the range automatically."]
          ]
        },
        {
          id: "consistent-hashing", t: "Resharding & consistent hashing", level: "mid",
          tldr: "With `hash mod N`, adding one shard moves most keys; consistent hashing with virtual nodes moves only about 1/N of the keys and keeps load balanced.",
          points: [
            "**Resharding** = changing the number of shards or moving data between them. You need it when shards get too big, too hot, or you add capacity.",
            "With `hash(key) mod N`, going from N to N+1 moves about **N/(N+1)** of all keys (about 80% for 4→5). That is a full data migration.",
            "**Consistent hashing** places nodes and keys on a ring. A key belongs to the first node clockwise. Adding a node only takes keys from its neighbours: about **1/N** moves.",
            "**Virtual nodes** (many points per physical node) smooth out the load, let bigger machines take more points, and spread a failed node's load across many peers.",
            "Alternatives: a **fixed number of logical shards** mapped to hosts (Vitess keyspace ranges, Citus shards, Elasticsearch primary shards), **jump consistent hash**, and **rendezvous (HRW) hashing**.",
            "Online resharding steps: copy (backfill) data → stream ongoing changes (CDC/binlog) → verify → switch reads/writes per shard → clean up the old copy."
          ],
          code: {
            title: "Keys moved when going from 4 to 5 nodes",
            lang: "js",
            src: `const crypto = require('crypto');
const h = s => crypto.createHash('md5').update(s).digest().readUInt32BE(0);
const keys = Array.from({ length: 10000 }, (_, i) => \`user:\${i}\`);
const pct = n => (n / keys.length * 100).toFixed(1) + '%';

// 1) hash mod N: going from 4 to 5 shards
const modMoved = keys.filter(k => h(k) % 4 !== h(k) % 5).length;
console.log('mod-N 4->5 moved:', pct(modMoved));

// 2) consistent hashing ring with virtual nodes
function ring(nodes, vnodes) {
  const pts = [];
  for (const n of nodes) for (let v = 0; v < vnodes; v++) pts.push([h(\`\${n}#\${v}\`), n]);
  pts.sort((a, b) => a[0] - b[0]);
  return key => {                         // first point clockwise from hash(key)
    const x = h(key);
    let lo = 0, hi = pts.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (pts[mid][0] < x) lo = mid + 1; else hi = mid; }
    return pts[lo % pts.length][1];
  };
}
for (const v of [1, 200]) {
  const before = ring(['A', 'B', 'C', 'D'], v);
  const after = ring(['A', 'B', 'C', 'D', 'E'], v);
  const moved = keys.filter(k => before(k) !== after(k)).length;
  const load = {};
  for (const n of ['A', 'B', 'C', 'D', 'E']) load[n] = 0;
  for (const k of keys) load[after(k)]++;
  console.log(\`ring vnodes=\${v}: moved \${pct(moved)}\`, load);
}`,
            out: `mod-N 4->5 moved: 79.8%
ring vnodes=1: moved 17.0% { A: 309, B: 124, C: 4077, D: 3795, E: 1695 }
ring vnodes=200: moved 18.2% { A: 2083, B: 2253, C: 2080, D: 1765, E: 1819 }`
          },
          tips: [
            "Without virtual nodes the ring is very uneven (look at node C above). Use around 100–256 vnodes per node.",
            "Pre-splitting into many logical shards from day one makes later moves cheap: you move shards, not individual rows."
          ],
          qa: [
            ["What is consistent hashing and why is it used?", "**Consistent hashing** maps both nodes and keys onto the same hash ring; each key is owned by the next node clockwise. When a node is added or removed, only the keys in its arc move, about **1/N** of them, instead of nearly all keys as with `mod N`.\nIt is used in Dynamo-style databases, distributed caches and load balancers so scaling and failures cause minimal data movement."],
            ["Why do we need virtual nodes?", "With one point per node the arcs are random sizes, so some nodes get far more keys than others. **Virtual nodes** give each server many small arcs, which averages out the load, lets you weight servers by capacity, and when one server fails its load spreads over many others instead of hitting one neighbour."],
            ["How do you reshard a live database without downtime?", "Create the new shards, **backfill** a copy of the data, then stream ongoing changes with **CDC** (binlog/WAL) until the copy is caught up. Verify with checksums or shadow reads. Then switch traffic shard by shard, often with a brief write pause or a dual-write window, keep the old shards for rollback, and clean up after. Tools like Vitess `Reshard`/`MoveTables` automate this."]
          ],
          hood: {
            impl: "Nodes are hashed to many points on a ring; a key is owned by the first point clockwise from hash(key), so a new node only steals the arcs just before its points.",
            diagram: `Hash ring (0 … 2^32−1, wraps around). Each node owns many vnode points.

  0 ─●A0───●B0───●C0───●A1───●C1───●B1─▶ wraps to 0
  key k → hash(k) → walk clockwise → first point owns k

  k1 hashes between A0 and B0  → owner B
  k2 hashes after B1           → wraps → owner A (A0)

Add node E with points E0 (after A0) and E1 (after A1):
  0 ─●A0─●E0─●B0───●C0───●A1─●E1─●C1───●B1─▶
  Only keys in (A0, E0] and (A1, E1] move, and they all move to E.`,
            points: [
              "Lookup is a binary search over sorted points: O(log(nodes × vnodes)).",
              "Replication on a ring: a key is stored on the owner plus the next distinct nodes clockwise (the **preference list** in Dynamo/Cassandra).",
              "Removing a node hands each of its arcs to the next point clockwise, which with vnodes means many different nodes."
            ]
          }
        },
        {
          id: "cross-shard", t: "Cross-shard queries & joins", level: "mid",
          tldr: "Queries without the shard key fan out to every shard and merge results; design so the hot paths stay on one shard.",
          points: [
            "**Single-shard query**: the router uses the shard key to pick one shard. Fast and scales linearly. Aim for this on all hot paths.",
            "**Scatter-gather**: send the query to all shards in parallel and merge. Latency = the **slowest** shard, and load grows with shard count.",
            "Push work down: each shard applies `WHERE`, `ORDER BY` and `LIMIT k` (or `offset + limit`); the coordinator merges and cuts again. Rebuild `AVG` from `SUM` and `COUNT`; distinct counts need sketches like HyperLogLog.",
            "Avoid cross-shard **joins**: co-locate related tables on the same key, replicate small tables to every shard (**reference/broadcast tables**), or **denormalise** the joined fields.",
            "Cross-shard reports belong in a **warehouse** or OLAP store fed by CDC, not on the OLTP shards.",
            "Deep pagination across shards is expensive; use **keyset (cursor)** pagination on a globally ordered key."
          ],
          table: {
            title: "Options for cross-shard access",
            head: ["Technique", "How", "Cost"],
            rows: [
              ["Co-location", "Same shard key on related tables", "Must fit the data model"],
              ["Reference tables", "Copy small tables to all shards", "Writes go to every shard"],
              ["Denormalisation", "Store needed fields with the row", "Keep copies in sync (events/CDC)"],
              ["Global index", "Separate table keyed by other attribute", "Extra write, usually eventual"],
              ["Scatter-gather", "Ask all shards, merge", "Tail latency, load × shards"],
              ["Warehouse / OLAP", "CDC into BigQuery, Snowflake, ClickHouse", "Data is minutes behind"]
            ]
          },
          code: {
            title: "Scatter-gather top-k and aggregates",
            lang: "js",
            src: `// Scatter-gather: "top 3 posts by likes" over 3 shards
const shards = {
  s1: [{ id: 'a', likes: 90 }, { id: 'b', likes: 85 }, { id: 'c', likes: 10 }],
  s2: [{ id: 'd', likes: 88 }, { id: 'e', likes: 87 }, { id: 'f', likes: 86 }],
  s3: [{ id: 'g', likes: 5 }],
};
const byLikes = (x, y) => y.likes - x.likes;

function topK(k) {
  // each shard runs: ORDER BY likes DESC LIMIT k   (in parallel)
  const partial = Object.values(shards).map(rows => [...rows].sort(byLikes).slice(0, k));
  // coordinator merges and cuts again
  return partial.flat().sort(byLikes).slice(0, k).map(r => \`\${r.id}:\${r.likes}\`);
}
console.log('top 3:', topK(3).join(' '));

// Wrong: LIMIT 1 per shard, then merge -> returns g:5 instead of e:87
const wrong = Object.values(shards).map(r => [...r].sort(byLikes)[0]).sort(byLikes).slice(0, 3);
console.log('naive:', wrong.map(r => \`\${r.id}:\${r.likes}\`).join(' '));

// AVG must be rebuilt from SUM and COUNT, never averaged per shard
const per = Object.values(shards).map(r => ({ sum: r.reduce((s, x) => s + x.likes, 0), n: r.length }));
const avgOfAvgs = per.reduce((s, p) => s + p.sum / p.n, 0) / per.length;
const trueAvg = per.reduce((s, p) => s + p.sum, 0) / per.reduce((s, p) => s + p.n, 0);
console.log('avg of avgs:', avgOfAvgs.toFixed(2), '| true avg:', trueAvg.toFixed(2));`,
            out: `top 3: a:90 d:88 e:87
naive: a:90 d:88 g:5
avg of avgs: 51.22 | true avg: 64.43`
          },
          tips: [
            "For `ORDER BY ... LIMIT k OFFSET m` each shard must return `m + k` rows. Large offsets get expensive fast.",
            "Set a timeout per shard and decide what to do with partial results; one slow shard should not hang the whole request."
          ],
          qa: [
            ["How do you run a join across shards?", "Best is to **avoid** it: co-locate the tables on the same shard key so the join is local, replicate small lookup tables to every shard, or denormalise the needed columns.\nIf it must happen, the coordinator fetches filtered rows from each shard and joins in memory (or a distributed SQL engine does a distributed join), which is slow and should not be on a hot path. Analytics joins go to a **warehouse**."],
            ["How do you paginate “latest posts across all users” on a sharded database?", "Each shard returns its top `k` rows after the cursor (**keyset pagination**, for example `WHERE (created_at, id) < (:ts, :id) ORDER BY created_at DESC, id DESC LIMIT k`), and the coordinator merges and keeps the top `k`. The next page uses the last row as the cursor. `OFFSET` would force each shard to return offset + k rows."],
            ["Why can't you average per-shard averages?", "Shards have different row counts, so an average of averages weights small shards too heavily. Each shard must return **SUM and COUNT**, and the coordinator divides the totals. The same idea applies to other aggregates: return mergeable partial states."]
          ]
        }
      ]
    },
    {
      g: "Distributed correctness",
      items: [
        {
          id: "distributed-tx", t: "Distributed transactions: 2PC & sagas", level: "adv",
          tldr: "2PC makes several nodes commit atomically but blocks on coordinator failure; sagas chain local transactions with compensations and give eventual consistency.",
          points: [
            "**Two-phase commit (2PC)**: phase 1 the coordinator asks every participant to **prepare** (make the change durable and keep locks) and vote; phase 2 it logs the decision and tells all to **commit** or **abort**.",
            "2PC is **blocking**: if the coordinator dies after participants voted yes, they hold locks until it recovers. It also adds round trips and couples availability of all participants.",
            "Distributed SQL (Spanner, CockroachDB, YugabyteDB) runs 2PC over **consensus-replicated** participants, so a single node failure does not block it.",
            "**Saga**: a sequence of local transactions; if step k fails, run **compensating** transactions for steps k−1 … 1. No global locks, but intermediate states are visible.",
            "**Choreography** (services react to each other's events) vs **orchestration** (a central orchestrator, often a workflow engine such as Temporal, drives the steps).",
            "Make sagas reliable with the **transactional outbox** (write the event in the same local transaction), **idempotent** handlers and retries. Use semantic locks (a `PENDING` status) to reduce anomalies."
          ],
          table: {
            title: "2PC vs saga",
            head: ["", "2PC", "Saga"],
            rows: [
              ["Atomicity", "All-or-nothing commit", "Eventually all-or-compensated"],
              ["Isolation", "Locks held across nodes", "None: others see intermediate steps"],
              ["Failure of coordinator", "Participants can block", "Resume from saga log"],
              ["Latency", "Extra round trips, lock time", "Each step commits locally"],
              ["Fits", "Inside one distributed DB", "Across microservices and external APIs"]
            ]
          },
          code: [
            {
              title: "Two-phase commit, happy path and abort",
              lang: "py",
              src: `class Participant:
    def __init__(self, name, can_commit=True):
        self.name, self.can_commit, self.state = name, can_commit, "init"

    def prepare(self):                    # phase 1: write redo/undo, hold locks, vote
        self.state = "prepared" if self.can_commit else "aborted"
        return self.can_commit

    def finish(self, decision):           # phase 2: obey the coordinator
        if self.state == "prepared":
            self.state = decision


def two_phase_commit(participants):
    votes = [p.prepare() for p in participants]
    decision = "committed" if all(votes) else "aborted"
    # the coordinator must durably log \`decision\` here; if it crashes now,
    # prepared participants stay blocked holding locks until it recovers
    for p in participants:
        p.finish(decision)
    return decision, {p.name: p.state for p in participants}


print(two_phase_commit([Participant("orders_db"), Participant("payments_db")]))
print(two_phase_commit([Participant("orders_db"), Participant("payments_db", can_commit=False)]))`,
              out: `('committed', {'orders_db': 'committed', 'payments_db': 'committed'})
('aborted', {'orders_db': 'aborted', 'payments_db': 'aborted'})`
            },
            {
              title: "Orchestrated saga with compensations",
              lang: "js",
              src: `// Orchestrated saga: each step is a local transaction with a compensating action
async function runSaga(steps) {
  const done = [];
  for (const step of steps) {
    try {
      await step.action();
      done.push(step);
      console.log('done   ', step.name);
    } catch (e) {
      console.log('failed ', step.name, '-', e.message);
      for (const d of done.reverse()) {        // undo in reverse order
        await d.compensate();
        console.log('undo   ', d.name);
      }
      return 'compensated';
    }
  }
  return 'completed';
}

const step = (name, error) => ({
  name,
  action: async () => { if (error) throw new Error(error); },
  compensate: async () => {},                  // e.g. release stock, cancel order
});

runSaga([
  step('reserve-stock'),
  step('create-order'),
  step('charge-card', 'card declined'),
  step('ship-order'),
]).then(result => console.log('saga', result));`,
              out: `done    reserve-stock
done    create-order
failed  charge-card - card declined
undo    create-order
undo    reserve-stock
saga compensated`
            }
          ],
          tips: [
            "Compensation is not a rollback: you cannot un-send an email. Design steps so the risky, non-reversible ones (charging a card, shipping) come **last**.",
            "Never publish an event and write the DB as two separate operations; use the **outbox** pattern or CDC, otherwise a crash leaves them inconsistent."
          ],
          qa: [
            ["Explain two-phase commit and its drawbacks.", "**2PC** has a coordinator and participants. In the **prepare** phase each participant makes the change durable, keeps its locks and votes yes or no. If all vote yes, the coordinator durably logs **commit** and tells everyone to commit; otherwise it tells them to abort.\nDrawbacks: it is **blocking** (if the coordinator fails after the votes, participants wait with locks held), it adds latency, and every participant must be up for the transaction to succeed."],
            ["What is a saga and how is it different from 2PC?", "A **saga** splits a business transaction into local transactions, each with a **compensating** action. If a step fails, the saga runs the compensations for the completed steps in reverse.\nUnlike 2PC there are no distributed locks and no blocking, but there is **no isolation**: other requests can see half-finished state, and the end result is eventually consistent."],
            ["Choreography vs orchestration in sagas?", "**Choreography**: each service listens to events and publishes the next one. No central component, but the flow is hard to see and debug as it grows.\n**Orchestration**: one orchestrator tells each service what to do and tracks state. Easier to reason about, retry and monitor; the orchestrator itself must be durable (a workflow engine or a saga table)."],
            ["How would you place an order that reserves stock, charges a card and creates a shipment across services?", "An orchestrated **saga**: create the order as `PENDING` → reserve stock → charge the card → create the shipment → mark `CONFIRMED`. If charging fails, release the stock and mark the order `CANCELLED`. Each step is idempotent with an idempotency key, events go through an **outbox**, and the card charge comes late because it is the hardest to undo."]
          ],
          hood: {
            impl: "The coordinator's durable decision record is the commit point; before it any participant may abort, after it everyone must commit.",
            diagram: `Coordinator            orders_db            payments_db
    │─────── PREPARE ─────►│                     │
    │────────────────── PREPARE ────────────────►│
    │◄─ YES (locks held) ──│                     │
    │◄──────────── YES (locks held) ─────────────│
    │ log COMMIT (durable) │                     │
    │─────── COMMIT ──────►│                     │
    │────────────────── COMMIT ─────────────────►│
    │◄──────── ACK ────────│                     │
    │◄─────────────────── ACK ───────────────────│`,
            points: [
              "A participant that voted **YES** has given up the right to abort on its own; it must wait for the decision. That is where blocking comes from.",
              "Recovery: the coordinator re-reads its log and resends the decision; participants ask the coordinator about any prepared transaction they find on restart.",
              "Postgres exposes the participant side as `PREPARE TRANSACTION` / `COMMIT PREPARED` (disabled unless `max_prepared_transactions` > 0); MySQL supports XA transactions."
            ]
          }
        },
        {
          id: "global-ids", t: "Global unique IDs: Snowflake, UUIDv7, ticket servers", level: "mid",
          tldr: "Once you shard, auto-increment no longer gives unique ids; use time-ordered 64-bit Snowflake ids or 128-bit UUIDv7 instead of random UUIDv4.",
          points: [
            "Per-shard auto-increment collides across shards. A quick fix is step/offset (`auto_increment_increment` and `auto_increment_offset` in MySQL), but adding shards gets awkward.",
            "**Ticket servers** (Flickr): a tiny DB whose only job is handing out auto-increment numbers; two servers with odd/even offsets for availability. Simple, but a central dependency.",
            "**Snowflake** (Twitter): 64-bit = 41 bits of milliseconds since a custom epoch (about 69 years) + 10 bits worker id + 12 bits sequence (4,096 ids per ms per worker). Fits a `BIGINT`, sorts roughly by time.",
            "**UUIDv4** is fully random: no coordination, but random inserts into a B-tree cause page splits and poor cache locality, and 16 bytes per key in every index.",
            "**UUIDv7** (RFC 9562, 2024): 48-bit Unix ms timestamp then random bits. Globally unique without coordination **and** roughly ordered, so inserts go to the right-hand edge of the index. PostgreSQL 18 ships `uuidv7()`.",
            "Time-based ids leak creation time and need sane clocks: Snowflake must refuse or wait if the clock moves backwards."
          ],
          table: {
            title: "ID schemes compared",
            head: ["Scheme", "Size", "Ordered", "Coordination", "Watch out for"],
            rows: [
              ["Auto-increment", "64-bit", "Yes", "Per DB", "Collides across shards; guessable"],
              ["Ticket server", "64-bit", "Yes", "Central service", "Bottleneck / SPOF"],
              ["Snowflake", "64-bit", "By time (k-sorted)", "Unique worker ids", "Clock going backwards; worker id assignment"],
              ["UUIDv4", "128-bit", "No", "None", "Index fragmentation, larger indexes"],
              ["UUIDv7 / ULID", "128-bit", "By time (ms)", "None", "Leaks timestamp; larger than 64-bit"]
            ]
          },
          code: [
            {
              title: "A Snowflake generator with BigInt",
              lang: "js",
              src: `// Snowflake layout: 1 unused sign bit | 41 bits ms since epoch | 10 bits worker | 12 bits sequence
const EPOCH = 1288834974657n;            // Twitter's custom epoch (Nov 2010)

class Snowflake {
  constructor(workerId) { this.worker = BigInt(workerId); this.lastMs = -1n; this.seq = 0n; }
  next(nowMs) {
    const ms = BigInt(nowMs);
    if (ms < this.lastMs) throw new Error('clock moved backwards');
    if (ms === this.lastMs) {
      this.seq = (this.seq + 1n) & 4095n;          // 4096 ids per ms per worker
      if (this.seq === 0n) throw new Error('sequence full: real code waits for the next ms');
    } else {
      this.seq = 0n;
    }
    this.lastMs = ms;
    return ((ms - EPOCH) << 22n) | (this.worker << 12n) | this.seq;
  }
}
const decode = id => ({
  time: new Date(Number((id >> 22n) + EPOCH)).toISOString(),
  worker: Number((id >> 12n) & 1023n),
  seq: Number(id & 4095n),
});

const gen = new Snowflake(7);
const now = Date.UTC(2026, 11, 2);
const ids = [gen.next(now), gen.next(now), gen.next(now + 1)];
console.log(ids.map(String));
console.log(ids[0] < ids[1] && ids[1] < ids[2]);   // roughly time-ordered
console.log(decode(ids[1]));`,
              out: `[ '2127915648414674944', '2127915648414674945', '2127915648418869248' ]
true
{ time: '2026-12-02T00:00:00.000Z', worker: 7, seq: 1 }`
            },
            {
              title: "UUIDv7 by hand (Python 3.9 has no uuid7)",
              lang: "py",
              src: `import os, uuid

def uuid7(unix_ms):
    # RFC 9562 layout: 48-bit unix ms | ver(4)=7 | rand_a(12) | var(2)=0b10 | rand_b(62)
    rand = int.from_bytes(os.urandom(10), "big")
    value = (unix_ms & ((1 << 48) - 1)) << 80
    value |= 0x7 << 76
    value |= (rand >> 62 & 0xFFF) << 64
    value |= 0b10 << 62
    value |= rand & ((1 << 62) - 1)
    return uuid.UUID(int=value)

t = 1796169600000                          # 2026-12-02T00:00:00Z
a, b = uuid7(t), uuid7(t + 1)
print(str(a)[:13], str(b)[:13])            # first 48 bits = timestamp
print("version", a.version, "variant", bin(a.int >> 62 & 0b11))
print(a < b, sorted([b, a]) == [a, b])     # later id sorts later
print("v4 for comparison is random:", uuid.uuid4().version)`,
              out: `01a2340d-0c00 01a2340d-0c01
version 7 variant 0b10
True True
v4 for comparison is random: 4`
            }
          ],
          tips: [
            "Instagram's variant embeds a logical **shard id** in the id (time + shard + sequence), so the id itself tells you where the row lives.",
            "Do not expose sequential ids in public URLs if guessing them matters; use an opaque public id next to the internal key."
          ],
          qa: [
            ["How do you generate unique ids in a sharded system?", "Options: **UUIDs** (no coordination; prefer **UUIDv7** for index locality), **Snowflake-style** 64-bit ids (timestamp + worker id + sequence), a **ticket server** or a range allocator that hands out blocks of ids, or per-shard sequences with distinct offsets.\nI usually pick Snowflake when I want compact sortable `BIGINT` ids, or UUIDv7 when I want zero coordination."],
            ["Why is UUIDv4 a bad primary key for some databases?", "UUIDv4 is random, so every insert lands at a random place in the B-tree. In clustered-index engines like InnoDB that causes **page splits**, fragmentation and a working set that no longer fits in memory. It is also 16 bytes in every secondary index. **UUIDv7** keeps uniqueness but adds a time prefix, so inserts are mostly appends."],
            ["Explain the Snowflake id layout and its limits.", "64 bits: 1 unused sign bit, **41 bits** of milliseconds since a custom epoch (about 69 years), **10 bits** of worker id (1,024 workers) and **12 bits** of sequence (4,096 ids per millisecond per worker).\nLimits: worker ids must be unique (assign them via config or ZooKeeper/etcd), the clock must not go backwards (the generator waits or fails), and ids are only roughly time-ordered across workers."]
          ]
        },
        {
          id: "cap-pacelc", t: "CAP theorem & PACELC", level: "mid",
          tldr: "CAP: when the network partitions, a replicated system must give up either linearizable consistency or availability; PACELC adds that without a partition you still trade latency for consistency.",
          points: [
            "**C** in CAP means **linearizability** (every read sees the latest write, as if there is one copy). It is not the C in ACID.",
            "**A** means every request to a non-failed node gets a non-error response, eventually. **P** means the system keeps working while messages between nodes are lost.",
            "Partitions **will** happen, so “choose 2 of 3” is misleading. The real choice is: **during a partition**, refuse some requests (CP) or answer with possibly stale data (AP).",
            "CP examples: a majority-quorum system (etcd, ZooKeeper, Spanner, CockroachDB) where the minority side stops serving. AP examples: Cassandra or Riak with low consistency levels, DNS, many caches.",
            "**PACELC** (Abadi): if **P**artition, choose **A** or **C**; **E**lse, choose **L**atency or **C**onsistency. It explains why systems that are rarely partitioned still offer weaker modes: to be faster.",
            "Many databases are tunable per request (Cassandra consistency levels, MongoDB read/write concerns), so label a configuration, not a product."
          ],
          table: {
            title: "Typical PACELC classification (default settings)",
            head: ["System", "On partition", "Else (normal)", "Notes"],
            rows: [
              ["Cassandra / ScyllaDB / Riak", "PA", "EL", "Tunable: QUORUM reads/writes move it toward C"],
              ["DynamoDB", "PA", "EL", "Eventually consistent reads by default; strongly consistent reads optional"],
              ["Spanner / CockroachDB / YugabyteDB", "PC", "EC", "Consensus per range; pay latency for consistency"],
              ["etcd / ZooKeeper", "PC", "EC", "Majority quorum; minority side rejects writes"],
              ["Postgres/MySQL + async replicas", "—", "EL for replica reads", "Primary reads are consistent; replica reads trade freshness for scale"]
            ]
          },
          tips: [
            "A single-node database is not “CA”; it simply is not distributed. If you have replicas, partitions apply.",
            "CAP says nothing about latency, which is what most apps feel every day. That is why PACELC is the more useful lens in design discussions."
          ],
          qa: [
            ["Explain the CAP theorem correctly.", "In a replicated system, if a **network partition** happens, you must pick between **consistency** (linearizable: every read sees the latest write) and **availability** (every live node answers). You cannot have both while the partition lasts.\nBecause partitions cannot be ruled out, “pick two” really means: when a partition happens, is the system **CP** (some requests fail or wait) or **AP** (all answer, maybe with stale or conflicting data)? Without a partition you can have both."],
            ["Is a single-node relational database CA?", "Not really. **CA** describes a system that never has partitions, which only holds if it is not distributed. A single node has no partition to tolerate, but also gives no availability if the node dies. As soon as you add replicas, you face the CP vs AP choice, for example whether a replica serves reads when it cannot reach the primary."],
            ["What does PACELC add to CAP?", "**PACELC** says: if there is a **P**artition, trade **A**vailability against **C**onsistency; **E**lse, in normal operation, trade **L**atency against **C**onsistency. Stronger consistency needs coordination (quorums, cross-region round trips) even when nothing is broken. So Cassandra is PA/EL and Spanner is PC/EC."],
            ["Is MongoDB CP or AP?", "It depends on configuration, which is the point. With a single primary, `w: \"majority\"` writes and majority or linearizable reads it behaves as **CP**: a minority partition cannot accept writes. With reads from secondaries and `w: 1`, it acts more like **AP/EL** with possible stale reads and rolled-back writes."]
          ]
        },
        {
          id: "consistency-models", t: "Consistency models", level: "mid",
          tldr: "Consistency models describe what reads may return when data is replicated, from linearizable (one copy, real-time order) down to eventual (copies agree some time later).",
          points: [
            "**Linearizable** (strong): every operation appears to happen at one instant between its start and end; once a write completes, every later read sees it. Needed for locks, leader election, uniqueness checks.",
            "**Sequential**: all nodes see operations in the same order, and each client's own order is kept, but that order need not match real time.",
            "**Causal**: operations that are causally related (a reply after a post) are seen in that order by everyone; unrelated ones may appear in any order. Strongest model that stays available during partitions.",
            "**Eventual**: if writes stop, replicas converge. Reads may be stale or out of order in the meantime.",
            "**Session guarantees** (client-centric): **read-your-writes**, **monotonic reads** (never go back in time), **monotonic writes**, **writes-follow-reads**. Cheap to provide with sticky sessions or version tokens.",
            "Do not confuse with **isolation levels** (read committed, serializable), which are about concurrent transactions. **Strict serializability** = serializable + linearizable; Spanner calls it external consistency."
          ],
          table: {
            title: "From strongest to weakest",
            head: ["Model", "Guarantee", "Example where it matters", "Cost"],
            rows: [
              ["Linearizable", "Real-time single-copy behaviour", "Username uniqueness, locks, balances", "Coordination on every op; unavailable in minority partition"],
              ["Sequential", "One global order, per-client order kept", "Replicated logs", "Still needs global ordering"],
              ["Causal", "Cause before effect for everyone", "Comment shown after its post", "Track dependencies (vector clocks)"],
              ["Read-your-writes", "A client sees its own writes", "Profile edit then reload", "Sticky routing or LSN tokens"],
              ["Monotonic reads", "No going back in time", "Feed refresh", "Sticky replica per session"],
              ["Eventual", "Converges when writes stop", "Like counts, view counters", "Cheapest, fastest"]
            ]
          },
          tips: [
            "Pick the model **per feature**, not per system: payments need strong consistency, like counts do not.",
            "Eventual consistency without a bound is hard to reason about; measure and alert on lag so “eventually” stays small."
          ],
          qa: [
            ["What is the difference between linearizability and serializability?", "**Linearizability** is about single objects and **real time**: once a write finishes, every later read sees it, as if there were one copy. **Serializability** is about **transactions**: the result equals some serial order of them, but that order need not match real time.\nA database can be one without the other; having both is **strict serializability**."],
            ["Explain eventual consistency with an example.", "With **eventual consistency**, replicas may disagree for a while but converge once writes stop. Example: you like a post, and a friend on another replica sees the old count for a second. It is fine for counters, feeds and caches, but not for a bank balance check or a unique username claim."],
            ["What is causal consistency and why is it useful?", "**Causal consistency** guarantees that if operation B depends on A (B read A's result, or the same client did A then B), every node sees A before B. Unrelated writes can appear in different orders. It prevents confusing anomalies like seeing a reply before the question, while still allowing local, available reads and writes."]
          ]
        },
        {
          id: "quorums", t: "Quorums: N, R and W", level: "mid",
          tldr: "With N replicas, writes wait for W acks and reads ask R nodes; if R + W > N, every read overlaps the latest successful write.",
          points: [
            "**N** = replicas per key, **W** = acks needed for a write, **R** = replicas consulted per read. Classic: N = 3, W = 2, R = 2.",
            "**R + W > N** means read and write sets always share at least one node, so a read can see the latest acknowledged write (pick the newest version).",
            "Tuning: W = N, R = 1 gives fast reads but writes fail if any replica is down. W = 1, R = N is the opposite. **W + W > N** also keeps two concurrent writes from both succeeding on disjoint sets.",
            "Tolerated failures: writes survive N − W down nodes, reads survive N − R. Majority quorums (W = R = ⌊N/2⌋+1) balance both.",
            "Quorums alone are **not** linearizable: concurrent writes, LWW with clock skew, failed writes that partly applied, and **sloppy quorums** (writes to fallback nodes with hinted handoff) can all return stale data.",
            "Cassandra exposes this as consistency levels: `ONE`, `QUORUM`, `LOCAL_QUORUM` (majority in the local datacenter), `EACH_QUORUM`, `ALL`."
          ],
          code: {
            title: "Which R/W pairs guarantee overlap for N = 3",
            lang: "py",
            src: `from itertools import combinations

N = 3                                      # replicas per key

def always_overlap(r, w):
    nodes = range(N)
    return all(set(rs) & set(ws)
               for rs in combinations(nodes, r)
               for ws in combinations(nodes, w))

print("W R | R+W>N | overlap | nodes that may be down: writes, reads")
for w, r in [(1, 1), (2, 1), (2, 2), (3, 1), (1, 3)]:
    print(f"{w} {r} | {str(r + w > N):5} | {str(always_overlap(r, w)):7} | {N - w}, {N - r}")`,
            out: `W R | R+W>N | overlap | nodes that may be down: writes, reads
1 1 | False | False   | 2, 2
2 1 | False | False   | 1, 2
2 2 | True  | True    | 1, 1
3 1 | True  | True    | 0, 2
1 3 | True  | True    | 2, 0`
          },
          tips: [
            "In multi-datacenter Cassandra, `LOCAL_QUORUM` for both reads and writes is the usual choice: strong within a DC, no cross-DC latency on each request.",
            "Raft and Paxos also use majorities, but add a leader and a log, which gives linearizable reads and writes; plain Dynamo-style quorums do not."
          ],
          qa: [
            ["What does R + W > N mean?", "With N replicas, if a write is acknowledged by W of them and a read asks R of them, then **R + W > N** forces the two groups to share at least one replica. So every read contacts at least one node that has the latest acknowledged write, and the client keeps the newest version."],
            ["With N = 3, which settings would you choose for a read-heavy and a write-heavy workload?", "Default is **W = 2, R = 2**: strong overlap and one node can be down for both. For read-heavy, **W = 3, R = 1** gives the cheapest reads, but a single down node blocks writes. For write-heavy, **W = 1, R = 3** is the mirror. Most teams stay with majority quorums and scale with more nodes instead."],
            ["Does a quorum guarantee strong consistency?", "Not by itself. **Sloppy quorums** can accept writes on nodes outside the key's home replicas; concurrent writes resolved by **last-write-wins** depend on clocks; and a write that failed overall may still have landed on some replicas and later be read. For linearizability you need consensus (Raft/Paxos) or extra steps like synchronous read repair."]
          ]
        }
      ]
    },
    {
      g: "Architecture patterns & distributed SQL",
      items: [
        {
          id: "cqrs-read-models", t: "CQRS & read models", level: "mid",
          tldr: "Separate the write model from one or more read models that are shaped for queries and updated asynchronously from change events.",
          points: [
            "**CQRS** (Command Query Responsibility Segregation): commands go to a normalized write store that enforces invariants; queries go to **read models** built for each screen or API.",
            "Read models are **projections**: a consumer reads change events (outbox, CDC via Debezium, Kafka) and updates denormalised views in Redis, Elasticsearch, a document DB, or another SQL table.",
            "Benefits: reads and writes scale independently, each read model uses the best store (search, cache, graph), and complex joins happen once at write time instead of on every read.",
            "Costs: **eventual consistency** between the write and read side, more moving parts, and you need **idempotent** projectors and a way to **rebuild** a view by replaying events.",
            "Not the same as **event sourcing**. CQRS is often used with it, but the write side can be a normal relational database.",
            "A simple first step: a materialized view or a summary table on a replica, before you build a full event pipeline."
          ],
          code: {
            title: "A projector builds a feed view from events",
            lang: "js",
            src: `// CQRS: commands write normalized rows; a projector builds a read model from events
const events = [];                               // e.g. outbox table -> Kafka topic
const writeDb = { posts: new Map(), likes: [] };

function createPost(id, author, text) {          // command side
  writeDb.posts.set(id, { author, text });
  events.push({ type: 'PostCreated', id, author });
}
function likePost(id, user) {
  writeDb.likes.push({ id, user });
  events.push({ type: 'PostLiked', id });
}

const feedView = new Map();                      // read side: one doc per post
let offset = 0;
function project() {                             // runs asynchronously in real life
  for (; offset < events.length; offset++) {
    const e = events[offset];
    if (e.type === 'PostCreated') feedView.set(e.id, { author: e.author, likes: 0 });
    if (e.type === 'PostLiked') feedView.get(e.id).likes++;
  }
}

createPost(1, 'ana', 'hello');
likePost(1, 'bo');
console.log('before projection:', feedView.get(1));   // read model lags
project();
likePost(1, 'cy');
project();
console.log('after projection: ', feedView.get(1));
console.log('events processed:', offset);`,
            out: `before projection: undefined
after projection:  { author: 'ana', likes: 2 }
events processed: 3`
          },
          tips: [
            "Show the user their own write immediately (optimistic UI or read from the write model) to hide projection lag.",
            "Store the last processed event offset **in the same transaction** as the view update, so restarts do not apply an event twice."
          ],
          qa: [
            ["What is CQRS and when should you use it?", "**CQRS** splits the model that handles writes from the models that serve reads. Writes go to a store designed for correctness; reads come from **projections** built for specific queries, updated from events.\nUse it when read and write loads or shapes are very different: heavy dashboards, search, feeds, or many views of the same data. Avoid it for simple CRUD, where it only adds lag and complexity."],
            ["How do you keep read models in sync with the write database?", "Capture changes reliably with the **transactional outbox** or **CDC** (for example Debezium reading the WAL/binlog), publish them to a log like Kafka, and run **idempotent** projectors that update each read model and store their offset. To fix a bug or add a view, **replay** the log into a fresh read model."],
            ["CQRS vs read replicas?", "A **read replica** is an exact copy of the same schema; it scales reads but cannot change their shape. A **CQRS read model** is a different, query-shaped representation (denormalised, in another store if needed). Both are eventually consistent; CQRS is more flexible and more work."]
          ]
        },
        {
          id: "newsql-polyglot", t: "NewSQL, sharding middleware & polyglot persistence", level: "adv",
          tldr: "Distributed SQL databases and sharding layers give you SQL on many nodes; polyglot persistence means picking the right store per workload.",
          points: [
            "**Google Spanner**: globally distributed, Paxos-replicated splits, **TrueTime** (GPS and atomic clocks with bounded uncertainty) for **external consistency**. Offers GoogleSQL and a PostgreSQL dialect.",
            "**CockroachDB**: data split into **ranges**, each replicated by **Raft**; serializable isolation by default; PostgreSQL wire protocol; hybrid logical clocks instead of special hardware.",
            "**YugabyteDB**: **DocDB** storage with Raft-replicated tablets; **YSQL** reuses the PostgreSQL query layer, and **YCQL** is Cassandra-compatible.",
            "**Vitess**: sharding layer for **MySQL** (from YouTube, a CNCF graduated project). **VTGate** routes queries using **vindexes**, **VTTablet** sits next to each MySQL; supports online resharding.",
            "**Citus**: PostgreSQL **extension**; a coordinator distributes tables across workers by a distribution column, with **co-located** and **reference** tables. Available as Azure Cosmos DB for PostgreSQL.",
            "**Polyglot persistence**: use several stores by need, for example Postgres for orders, Redis for sessions and counters, Elasticsearch for search, a time-series DB for metrics, S3 for blobs, a warehouse for analytics. Each one adds operations and sync work."
          ],
          table: {
            title: "Distributed SQL and sharding layers",
            head: ["System", "Model", "Compatibility", "Good fit"],
            rows: [
              ["Spanner", "Managed, Paxos + TrueTime", "GoogleSQL, PostgreSQL dialect", "Global, strongly consistent at huge scale"],
              ["CockroachDB", "Raft per range, auto-rebalancing", "PostgreSQL wire protocol", "Multi-region OLTP, survive zone/region loss"],
              ["YugabyteDB", "Raft per tablet (DocDB)", "PostgreSQL (YSQL), Cassandra (YCQL)", "Postgres apps needing scale-out"],
              ["Vitess", "Proxy + many MySQL shards", "MySQL", "Large MySQL fleets (YouTube, Slack-scale)"],
              ["Citus", "Postgres extension, coordinator + workers", "PostgreSQL itself", "Multi-tenant SaaS, real-time analytics"]
            ]
          },
          code: {
            title: "Distributing tables with Citus (illustrative)",
            lang: "sql",
            src: `-- Shard by tenant and co-locate related tables on the same workers
SELECT create_distributed_table('accounts', 'tenant_id');
SELECT create_distributed_table('orders',   'tenant_id', colocate_with => 'accounts');

-- Small lookup table copied to every worker so joins stay local
SELECT create_reference_table('countries');

-- Single-shard query: routed to one worker because tenant_id is fixed
SELECT o.id, o.total, c.name
FROM orders o JOIN countries c ON c.code = o.country_code
WHERE o.tenant_id = 42;`
          },
          tips: [
            "Distributed SQL is not free: single-row writes need a consensus round trip, and multi-region writes pay cross-region latency. Benchmark your real workload.",
            "Do not adopt a new store for one feature if Postgres can do it well enough (JSONB, full-text search, partitioning). Every store you add needs backups, monitoring and on-call knowledge."
          ],
          qa: [
            ["What is NewSQL / distributed SQL?", "Databases that keep the **relational model, SQL and ACID transactions** but scale out horizontally like NoSQL. They split data into ranges or tablets, replicate each with **Raft or Paxos**, rebalance automatically and run distributed transactions. Examples: Spanner, CockroachDB, YugabyteDB, TiDB."],
            ["How does Spanner provide external consistency?", "Each commit gets a timestamp from **TrueTime**, an API that returns an interval guaranteed to contain the real time. Spanner waits out that uncertainty (**commit wait**) before making the commit visible, so if transaction A commits before B starts, A's timestamp is lower. That gives strict serializability across the globe."],
            ["Vitess vs Citus?", "Both shard an existing open-source database. **Vitess** sits in front of **MySQL** as a proxy layer (VTGate + VTTablet), with vindexes for routing and tools for online resharding. **Citus** is an **extension inside PostgreSQL**: a coordinator node plans distributed queries over worker nodes, with co-located and reference tables. Choose by your database engine and team skills."],
            ["What is polyglot persistence and what are its risks?", "Using **different data stores for different needs** instead of forcing one database to do everything: relational for transactions, Redis for caching, a search engine for text search, a warehouse for analytics.\nRisks: keeping copies consistent (use CDC/outbox), more operational load, more failure modes, and the team needing deep knowledge of each store."]
          ]
        },
        {
          id: "scaling-scenarios", t: "Scenarios: 1k → 1M QPS and a social app", level: "adv",
          tldr: "Scale in stages driven by measurements, and design the data model around the hottest access patterns.",
          points: [
            "**~1k QPS**: one well-tuned primary with a standby. Indexes, pooling, `pg_stat_statements`, backups and a tested failover.",
            "**~10k QPS**: add a **Redis** cache-aside layer for hot reads and **read replicas** with lag-aware routing; move reports off the primary; scale up the primary.",
            "**~100k QPS**: high cache hit ratio (90%+), CDN for public content, **partitioning** of big tables, **federation** of independent domains, async writes through a queue for non-critical paths.",
            "**~1M QPS**: **shard** the hottest domains by a hashed key into many logical shards (Vitess, Citus or app-level), each shard with replicas; **CQRS** read models for feeds and search; or adopt distributed SQL.",
            "Always ask: read/write ratio, data size and growth, latency targets, consistency needs per feature, and regions. 1M QPS of cacheable reads is a very different problem from 1M writes per second.",
            "Social app: users, posts, follows, likes, feeds. Shard by **user_id**; posts live with their author; follows stored twice (followers and following); Snowflake ids; hybrid **feed fan-out**; counters via sharded counters; media in object storage."
          ],
          table: {
            title: "Social app data placement",
            head: ["Data", "Store / key", "Notes"],
            rows: [
              ["Users, profiles", "SQL, shard by `user_id`", "Cache profiles in Redis"],
              ["Posts", "SQL or wide-column, shard by `author_id`", "Snowflake ids so posts sort by time"],
              ["Follow graph", "Two tables: by follower and by followee", "Each direction is a one-shard query"],
              ["Home feed", "Redis lists / wide-column per user", "Fan-out-on-write; celebrities merged on read"],
              ["Likes & counts", "Likes by `user_id`, sharded counters per post", "Counts eventually consistent"],
              ["Search", "Elasticsearch/OpenSearch via CDC", "Read model, seconds behind"],
              ["Media", "Object storage + CDN", "DB stores only metadata and URLs"]
            ]
          },
          tips: [
            "In an interview, state assumptions and do quick math (QPS, row size, growth per year) before naming technologies.",
            "Say what you would **not** do yet. Jumping straight to sharding at 1k QPS is a red flag."
          ],
          qa: [
            ["How would you scale a database from 1k to 1M QPS?", "In stages, measuring each time. At **1k**: tune queries and indexes, add pooling and a standby. At **10k**: cache hot reads, add read replicas with read-your-writes routing, scale up. At **100k**: push cache hit ratio high, use a CDN, partition big tables, federate independent domains and move non-critical writes to queues. At **1M**: shard the hot domains by a hashed key into many logical shards with replicas each, build CQRS read models for heavy query paths, or move to distributed SQL.\nThe exact path depends on the **read/write ratio**: reads scale with caches and replicas, writes only with sharding or less writing."],
            ["Design the data layer for a Twitter-like social app.", "Shard users and posts by **user_id** (posts by author), with Snowflake ids so timelines sort by time. Store the follow graph twice, keyed by follower and by followee. For the home feed, **fan-out-on-write** pushes post ids into followers' feed lists in Redis or a wide-column store, but for **celebrities** we skip fan-out and merge their recent posts at read time. Likes are stored per user to prevent duplicates, with sharded counters for totals. Search and trending are read models fed by CDC; media lives in object storage behind a CDN."],
            ["Your write traffic is growing 3× a year and the primary is at 70% CPU. What is your plan?", "Short term: remove waste (indexes nobody uses, chatty ORM writes), **batch** writes, push non-critical writes through a queue, and scale up for headroom. In parallel, pick a **shard key** from the top write paths, pre-split into many logical shards, and migrate with backfill + CDC, starting with the hottest domain. Or evaluate distributed SQL if the team prefers not to own sharding logic."],
            ["How do you keep a feed fast for a user who follows 2,000 accounts including some celebrities?", "Precompute the feed with **fan-out-on-write** for normal accounts so reading is one fetch of a list of post ids, then hydrate posts from cache. For followed **celebrities**, fetch their latest posts at read time and merge by Snowflake id. Cap the feed length, paginate with a cursor, and cache the hydrated first page."]
          ],
          hood: {
            impl: "A large-scale read/write path: cache first, a pooler in front of many shards, and each shard is a small replicated cluster.",
            diagram: `                clients
                   │
            ┌──────▼──────┐
            │ CDN / edge  │  static and cacheable GETs
            └──────┬──────┘
            ┌──────▼──────┐
            │  app tier   │  stateless, autoscaled
            └──┬───────┬──┘
     cache hit │       │ miss / writes
          ┌────▼────┐ ┌▼──────────────────┐
          │ Redis   │ │ router + pooler   │
          └─────────┘ └──┬─────────────┬──┘
             ┌───────────▼┐           ┌▼───────────┐
             │ shard 1    │    …      │ shard N    │
             │ P + 2 R    │           │ P + 2 R    │
             └────────────┘           └────────────┘`,
            points: [
              "Reads try CDN and cache first; most never reach a database.",
              "The router (app library, Vitess VTGate, Citus coordinator) maps the shard key to a logical shard, then to a physical cluster.",
              "Each shard has its own primary, replicas and failover, so a failure affects only the users on that shard."
            ]
          }
        }
      ]
    }
  ]
});
