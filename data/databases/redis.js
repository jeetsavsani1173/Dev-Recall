/* Dev Recall — Redis & Caching interview cheat sheet.
   Sources consulted: redis.io docs (data types, EXPIRE, key eviction, persistence, replication,
   Sentinel, cluster spec, transactions, pipelining, Lua/functions, pub/sub, streams, distributed
   locks, client-side caching), the Redis 8 / AGPLv3 announcement, valkey.io, Martin Kleppmann's
   "How to do distributed locking" and antirez's reply, and common question lists (GeeksforGeeks,
   InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out` is executed by
   tools/check.mjs and must print exactly that output. Redis is not installed on the checker,
   so redis-cli examples have no `out`; the js/py simulations do. */
DR.register({
  id: "redis",
  module: "databases",
  title: "Redis & Caching",
  sub: "Data structures, TTL & eviction, persistence, scaling, caching patterns and locks",
  lang: "bash",
  intro: "Redis questions come in two layers. First, **Redis itself**: why it is fast, which data structure fits which problem, expiry and eviction, persistence, replication and Cluster. Second, **caching as a design skill**: cache-aside vs write-through, invalidation, stampedes, distributed locks and rate limiting. Read the 15-minute revision first, then use **Quiz** mode and answer out loud. The redis-cli examples are illustrative; the JS and Python snippets are runnable models of the same ideas.",
  quick: [
    "Redis is an **in-memory** key-value data-structure server. It is fast because data lives in RAM, structures are compact, and **commands run one at a time on one main thread** over an event loop (epoll/kqueue). No locks are needed.",
    "Since Redis 6, optional **I/O threads** (`io-threads`) read and write sockets in parallel, but command **execution stays single-threaded**, so every command is atomic.",
    "Core types: **string** (counters, cache blobs), **hash** (objects), **list** (queues), **set** (unique members), **sorted set** (leaderboards, time indexes), plus **bitmap**, **HyperLogLog**, **geo** and **stream**.",
    "Redis 8 ships JSON, time series, probabilistic types (Bloom, Cuckoo, Top-K…), the Query Engine and the new **vector set** in core, previously Redis Stack modules.",
    "Expiry: `SET k v EX 60` or `EXPIRE`. Keys are removed **lazily** (checked on access) and **actively** (a background cycle samples keys with a TTL). `TTL` returns `-1` for no expiry and `-2` for a missing key.",
    "`maxmemory` + `maxmemory-policy`. Default policy is `noeviction` (writes fail when full). For a pure cache use `allkeys-lru` or `allkeys-lfu`. `volatile-*` only evicts keys that have a TTL. LRU/LFU are **approximated by sampling**.",
    "Persistence: **RDB** = point-in-time snapshots via `fork` (compact, fast restart, may lose minutes). **AOF** = log of writes with `appendfsync everysec` (lose about 1 s). Use both for safety.",
    "Replication is **asynchronous** primary → replicas (full sync by RDB, then a command stream; `PSYNC` resumes from a backlog). `WAIT` reduces but does not remove the chance of losing acknowledged writes.",
    "**Sentinel** = HA for one primary (monitoring + automatic failover), no sharding. **Cluster** = sharding over **16384 hash slots** (`CRC16(key) mod 16384`) plus failover. Use `{hash tags}` to keep related keys together.",
    "**Pipelining** saves round trips but is not atomic. **MULTI/EXEC** queues commands and runs them together without rollback; `WATCH` adds optimistic locking. **Lua scripts / Functions** run atomically with logic.",
    "**Pub/Sub** is fire-and-forget (offline subscribers miss messages). **Streams** are a persisted log with consumer groups, acknowledgements and replay.",
    "Caching patterns: **cache-aside** (app reads cache, on miss loads DB and fills cache) is the default. Others: read-through, write-through, write-behind and refresh-ahead.",
    "On update, **write the DB then delete the cache key** (don't update it). Always set a TTL as a safety net for missed invalidations.",
    "**Stampede** (hot key expires) → single-flight lock or early refresh. **Penetration** (keys that don't exist) → negative caching or a Bloom filter. **Avalanche** (many keys expire at once) → TTL jitter.",
    "Lock: `SET lock:x <random> NX PX 30000`; release with a Lua compare-and-delete. Redlock is debated: for correctness you need **fencing tokens**; locks with TTLs are safe for efficiency, not always for correctness.",
    "Redis 7.4 moved to source-available licences (RSALv2/SSPLv1), which led to the Linux Foundation fork **Valkey** (BSD, from 7.2.4). **Redis 8** added **AGPLv3** as an open-source option."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "what-is-redis", t: "What Redis is & why it is fast", level: "basic",
          tldr: "An in-memory data-structure server that runs commands one at a time on an event loop, so each command is atomic and very fast.",
          points: [
            "Redis (REmote DIctionary Server) keeps the whole dataset **in RAM** and serves it over TCP using the simple **RESP** protocol (RESP3 since Redis 6).",
            "Values are **data structures**, not just blobs. You send operations like `INCR`, `LPUSH` or `ZADD`, and the server does the work next to the data.",
            "**Single-threaded command execution**: one main thread runs an event loop over epoll (Linux) or kqueue (macOS/BSD). It never waits on a slow socket, so one thread can serve many thousands of clients.",
            "No locks or context switches are needed, and each command is **atomic**. The bottleneck is usually network or memory, not CPU.",
            "Since Redis 6, `io-threads` lets extra threads do socket reads/writes and protocol parsing. Background threads also handle `UNLINK`, lazy freeing and `fsync`.",
            "The flip side: one **slow command** (`KEYS *`, a huge `SMEMBERS`, a long Lua script) blocks every other client. Scale CPU with more shards, not more threads."
          ],
          table: {
            title: "Why each design choice makes Redis fast",
            head: ["Choice", "Benefit", "Cost"],
            rows: [
              ["Data in RAM", "Nanosecond-level access, no disk seek", "Dataset limited by memory; RAM is expensive"],
              ["Single-threaded execution", "No locks, every command atomic", "One slow command blocks everyone"],
              ["Event loop (epoll/kqueue)", "Thousands of idle connections are cheap", "Must keep each command short"],
              ["Compact encodings (listpack, intset)", "Small collections use very little memory", "Converted to bigger structures as they grow"],
              ["Simple protocol (RESP)", "Cheap to parse, easy to pipeline", "No query language for joins"]
            ]
          },
          code: {
            title: "First look with redis-cli",
            src: `redis-cli PING                      # PONG
redis-cli SET greeting "hello"      # OK
redis-cli GET greeting              # "hello"
redis-cli INCR page:views           # (integer) 1
redis-cli TYPE page:views           # string
redis-cli OBJECT ENCODING page:views   # "int"  (stored as a number internally)
redis-cli INFO server | grep redis_version
redis-cli --latency                 # live round-trip latency from this client`
          },
          tips: [
            "Never run `KEYS *` in production. It is O(N) and blocks the server. Use `SCAN` with a cursor.",
            "\"Single-threaded\" refers to command execution. Redis as a process has several threads (I/O, lazy free, background save)."
          ],
          qa: [
            ["Why is Redis so fast even though it is single-threaded?", "Four reasons. **Data is in memory**, so there is no disk I/O on the read/write path. **Commands run on one thread**, so there are no locks or context switches. An **event loop with epoll** multiplexes thousands of sockets without blocking. And **compact data structures** keep most operations O(1) or O(log N).\nThe real limit is usually the network, which is why pipelining and I/O threads help more than extra command threads would."],
            ["Is Redis really single-threaded?", "**Command execution is single-threaded**: one main thread runs every command in order, which makes each command atomic. But the process is not single-threaded overall. Since Redis 6, **I/O threads** can read and write sockets in parallel, and background threads handle lazy freeing (`UNLINK`), AOF `fsync` and closing files. `BGSAVE` uses a forked child process."],
            ["What happens if one client runs a slow command?", "Everyone waits. Because there is one execution thread, a command like `KEYS *`, `SMEMBERS` on a million-member set or a long Lua script **blocks all other clients** until it finishes. Find them with `SLOWLOG GET` and `LATENCY DOCTOR`; replace them with `SCAN`, `SSCAN`, `HSCAN`, `UNLINK` and smaller keys."],
            ["When would you not use Redis as a primary database?", "When the data is **larger than RAM** at a sensible cost, when you need **strong durability** for every write (Redis acknowledges before fsync by default and replication is async), or when you need **ad-hoc queries, joins and constraints**. Then Redis sits in front of a relational or document DB as a cache, queue or counter store."]
          ],
          hood: {
            impl: "The main thread loops: wait for ready sockets, read and parse commands, execute them one by one, queue replies, run timers (`serverCron`), repeat.",
            diagram: `  clients ──► sockets ──► epoll_wait() ──► ready fds
                                             │
              ┌──────────────────────────────▼──────────────────┐
              │ I/O threads (optional): read + parse requests   │
              └──────────────────────────────┬──────────────────┘
                                             ▼
              ┌─────────────────────────────────────────────────┐
              │ MAIN THREAD: run cmd1, cmd2, cmd3 … in order    │
              │ (one at a time → every command is atomic)       │
              └──────────────────────────────┬──────────────────┘
                                             ▼
              ┌─────────────────────────────────────────────────┐
              │ I/O threads (optional): write replies           │
              └─────────────────────────────────────────────────┘
  serverCron (hz times/sec): active expiry, stats, rehashing, BGSAVE checks`,
            points: [
              "Big key frees can be pushed to a background thread with `UNLINK` or the `lazyfree-*` settings, so the main loop is not blocked.",
              "Main dictionaries grow with **incremental rehashing**: each operation moves a few buckets, so there is no long pause when a hash table doubles."
            ]
          }
        },
        {
          id: "core-types", t: "Core data structures & use cases", level: "basic",
          tldr: "Pick the structure that matches the access pattern: strings for blobs and counters, hashes for objects, lists for queues, sets for uniqueness, sorted sets for ranking.",
          points: [
            "**String**: binary-safe, up to 512 MB. Cache JSON, counters (`INCR`, `INCRBY`), flags, and simple locks (`SET NX`).",
            "**Hash**: a map of fields to values inside one key. Good for objects (`HSET user:1 name Asha plan pro`). Since Redis 7.4 you can set a TTL per field (`HEXPIRE`).",
            "**List**: ordered, push/pop at both ends in O(1). Queues and recent-items feeds (`LPUSH` + `LTRIM`). `BLPOP`/`BLMOVE` block until an item arrives.",
            "**Set**: unordered unique members with O(1) add/check. Tags, unique visitors, friends; `SINTER`/`SUNION`/`SDIFF` for set maths.",
            "**Sorted set (ZSET)**: unique members ordered by a float **score**. Leaderboards, priority queues, time-ordered indexes, sliding-window rate limits.",
            "Small collections use a compact **listpack** (or **intset** for small integer sets) and switch to a hash table or skiplist when they grow past configured limits."
          ],
          table: {
            title: "Type → typical use → key commands",
            head: ["Type", "Typical use", "Commands", "Complexity"],
            rows: [
              ["String", "Cache value, counter, lock", "`SET GET INCR MGET SETNX`", "O(1)"],
              ["Hash", "User profile, shopping cart", "`HSET HGET HGETALL HINCRBY`", "O(1) per field"],
              ["List", "Job queue, latest N items", "`LPUSH RPOP BLPOP LRANGE LTRIM`", "O(1) at ends, O(N) by index"],
              ["Set", "Tags, unique IDs, likes", "`SADD SISMEMBER SINTER SCARD`", "O(1) add/check"],
              ["Sorted set", "Leaderboard, scheduler, rate limit", "`ZADD ZINCRBY ZRANGE ZRANK`", "O(log N)"]
            ]
          },
          code: {
            title: "One example per type",
            src: `# String: cache + counter
SET product:42 '{"name":"Desk","price":120}' EX 300
INCR stats:signups:2026-12-02

# Hash: an object you can update field by field
HSET user:1 name "Asha" plan "pro" logins 0
HINCRBY user:1 logins 1
HGET user:1 plan                       # "pro"

# List: simple work queue (producer LPUSH, consumer BRPOP)
LPUSH jobs:email '{"to":"a@x.io"}'
BRPOP jobs:email 5                     # waits up to 5 s for a job

# Set: unique visitors and intersections
SADD visitors:mon u1 u2 u3
SADD visitors:tue u2 u3 u4
SINTER visitors:mon visitors:tue       # u2 u3

# Sorted set: top 3 players by score
ZADD board 50 ana 70 ben 30 cy
ZRANGE board 0 2 REV WITHSCORES`
          },
          tips: [
            "Use a hash rather than one JSON string when you update single fields often; use a JSON string when you always read and write the whole object.",
            "Key naming convention: `object-type:id:field` such as `user:42:sessions`. It makes `SCAN MATCH` and debugging easy.",
            "`HGETALL`, `SMEMBERS` and `LRANGE 0 -1` are O(N). On big collections use `HSCAN`/`SSCAN` or ranged reads."
          ],
          qa: [
            ["Which Redis data structure would you use for a leaderboard and why?", "A **sorted set**. Each player is a member and the points are the score. `ZINCRBY` updates a score in O(log N), `ZRANGE board 0 9 REV WITHSCORES` gives the top 10, and `ZREVRANK` gives one player's position. It is kept sorted all the time, so reads need no sorting."],
            ["Hash vs a JSON string for storing an object?", "A **hash** lets you read or change **one field** (`HGET`, `HINCRBY`) without moving the whole object, and small hashes are stored very compactly. A **JSON string** is simpler when you always read and write the whole object and need nesting. With Redis 8 the **JSON** type gives path-level updates for nested documents."],
            ["How would you implement a queue in Redis?", "The simplest is a **list**: producers `LPUSH`, consumers `BRPOP` (blocking pop). For reliability use `BLMOVE` into a per-worker processing list so a crashed worker's job is not lost. If you need consumer groups, acknowledgements and replay, use **Streams** instead."],
            ["How is a sorted set implemented?", "A **skiplist** (ordered by score, for range and rank queries in O(log N)) plus a **hash table** (member → score for O(1) lookups). Small sorted sets use a single **listpack** instead, which is compact but O(N), and Redis converts automatically when it grows past `zset-max-listpack-entries`."]
          ]
        },
        {
          id: "special-types", t: "Bitmaps, HyperLogLog, geo, streams & Redis 8 types", level: "mid",
          tldr: "Specialised types answer specific questions cheaply: yes/no per ID, approximate unique counts, nearby places, event logs, JSON documents and vector similarity.",
          points: [
            "**Bitmap**: string operations on bits. `SETBIT active:2026-12-02 <userId> 1`, then `BITCOUNT` for daily actives and `BITOP AND` across days. 1 bit per user ID.",
            "**HyperLogLog**: approximate distinct count using at most **12 KB** per key with about **0.81%** standard error. `PFADD`, `PFCOUNT`, `PFMERGE`. You cannot list the members.",
            "**Geo**: longitude/latitude stored as a geohash score inside a sorted set. `GEOADD`, `GEODIST`, `GEOSEARCH ... BYRADIUS`.",
            "**Stream**: append-only log with IDs like `1733140000000-0`. `XADD`, `XRANGE`, consumer groups with `XREADGROUP`/`XACK`. (Covered in the messaging section.)",
            "**Redis 8** includes in core: **JSON** (`JSON.SET`/`JSON.GET` with paths), **time series**, **probabilistic** types (Bloom, Cuckoo, Count-Min, Top-K, t-digest), the **Query Engine** (`FT.CREATE`/`FT.SEARCH` incl. vector search) and **vector sets** (`VADD`/`VSIM`).",
            "Before Redis 8 these lived in modules / Redis Stack (RedisJSON, RediSearch, RedisBloom, RedisTimeSeries)."
          ],
          table: {
            title: "Exact vs approximate counting of 10 million unique visitors",
            head: ["Structure", "Memory (rough)", "Exact?", "Can list members?"],
            rows: [
              ["Set", "Hundreds of MB", "Yes", "Yes"],
              ["Bitmap (numeric IDs)", "About 1.2 MB (1 bit per possible ID)", "Yes", "Indirectly (bit positions)"],
              ["HyperLogLog", "≤ 12 KB", "No, ~0.81% error", "No"],
              ["Bloom filter", "About 1 byte per item at 1% false positives", "Membership only, can be wrong yes", "No"]
            ]
          },
          code: {
            title: "Specialised types in redis-cli",
            src: `# Bitmap: daily active users by numeric user id
SETBIT dau:2026-12-01 1001 1
SETBIT dau:2026-12-02 1001 1
SETBIT dau:2026-12-02 2002 1
BITCOUNT dau:2026-12-02                       # 2
BITOP AND dau:both dau:2026-12-01 dau:2026-12-02
BITCOUNT dau:both                             # 1 (active both days)

# HyperLogLog: unique visitors in 12 KB
PFADD uv:home u1 u2 u3 u2
PFCOUNT uv:home                               # 3 (approximate in general)

# Geo: stores near a point
GEOADD stores 72.8777 19.0760 mumbai 77.2090 28.6139 delhi
GEOSEARCH stores FROMLONLAT 72.88 19.07 BYRADIUS 50 km ASC WITHDIST

# Redis 8: JSON and Bloom filter in core
JSON.SET cart:1 $ '{"items":[{"sku":"A1","qty":2}]}'
JSON.NUMINCRBY cart:1 '$.items[0].qty' 1
BF.ADD seen:emails a@x.io
BF.EXISTS seen:emails b@x.io                  # 0 = definitely not seen`
          },
          tips: [
            "Bitmaps are only efficient with **dense numeric IDs**. Sparse or huge IDs (for example 10^9) waste memory; use a HyperLogLog or set instead.",
            "HyperLogLog counts are mergeable: store one per day and `PFMERGE` for a weekly count, which is impossible with plain counters."
          ],
          qa: [
            ["How do you count unique visitors per page for millions of pages cheaply?", "Use a **HyperLogLog** per page: `PFADD uv:<page> <userId>` and `PFCOUNT`. Each key uses at most 12 KB with about 0.81% error, and `PFMERGE` combines days or pages. If you need an exact count and IDs are dense integers, a **bitmap** with `BITCOUNT` is also cheap."],
            ["What is a Bloom filter and when does Redis use it?", "A **Bloom filter** answers \"have I seen this?\" with **no false negatives** but some false positives, using a bit array and several hashes. It is used to stop **cache penetration**: reject IDs that are definitely not in the DB before touching cache or DB. In Redis 8 it is built in (`BF.ADD`, `BF.EXISTS`); earlier it came from the RedisBloom module."],
            ["What changed for data types in Redis 8?", "Redis 8 merged the former **Redis Stack** features into core under the AGPL option: **JSON**, **time series**, **probabilistic types** (Bloom, Cuckoo, Count-Min sketch, Top-K, t-digest) and the **Redis Query Engine** with secondary indexing, full-text and vector search. It also added a new native **vector set** type for similarity search."]
          ]
        }
      ]
    },
    {
      g: "Memory: TTL, eviction & persistence",
      items: [
        {
          id: "ttl-expiry", t: "Key expiry (TTL): lazy + active", level: "basic",
          tldr: "A TTL marks when a key should die; Redis deletes it lazily when touched and actively with a background sampling cycle.",
          points: [
            "Set expiry with `SET k v EX 60` / `PX 60000`, `EXPIRE`, `PEXPIRE`, `EXPIREAT`. Since Redis 7, `EXPIRE` takes `NX | XX | GT | LT` conditions.",
            "`TTL k` returns seconds left, **-1** if the key has no expiry, **-2** if the key does not exist. `PERSIST` removes the TTL.",
            "Overwriting a key with `SET` clears its TTL (unless `KEEPTTL`). Changing it in place (`INCR`, `LPUSH`, `HSET`) keeps the TTL.",
            "**Lazy (passive) expiry**: when a command touches a key, Redis checks its expiry time and deletes it if it has passed.",
            "**Active expiry**: about `hz` (default 10) times per second Redis samples keys from the set that has a TTL and deletes expired ones. If many in the sample were expired, it repeats, within a CPU-time budget.",
            "Replicas do not expire keys on their own; the primary sends a `DEL`. A replica does hide logically expired keys from reads."
          ],
          code: [
            {
              title: "TTL commands",
              src: `SET otp:+911234 "482913" EX 300 NX    # create only if absent, 5 min TTL
TTL otp:+911234                        # (integer) 300
INCR otp:attempts:+911234              # counter without TTL yet
EXPIRE otp:attempts:+911234 300 NX     # Redis 7+: set TTL only if none exists
SET otp:+911234 "111111" KEEPTTL       # overwrite but keep remaining TTL
PERSIST otp:+911234                    # remove TTL → TTL returns -1
TTL missing:key                        # (integer) -2`
            },
            {
              title: "Model of lazy + active expiry (simulated clock)",
              lang: "js",
              src: `// Tiny model of Redis expiry: lazy check on read + active sampling
let now = 0;
const data = new Map(), expires = new Map();
const set = (k, v, ttlMs) => { data.set(k, v); if (ttlMs) expires.set(k, now + ttlMs); else expires.delete(k); };
const del = k => { data.delete(k); expires.delete(k); };
function get(k) {                       // lazy expiry
  const at = expires.get(k);
  if (at !== undefined && at <= now) { del(k); return null; }
  return data.has(k) ? data.get(k) : null;
}
function activeCycle(sample = 2) {      // active expiry (simplified)
  let removed = 0;
  for (const [k, at] of [...expires].slice(0, sample)) if (at <= now) { del(k); removed++; }
  return removed;
}
set('session:1', 'alice', 1000); set('session:2', 'bob', 5000); set('config', 'v1');
now = 2000;
console.log('keys stored:', data.size);           // expired key still occupies memory
console.log('GET session:1 ->', get('session:1')); // lazily deleted on access
console.log('keys stored:', data.size);
set('tmp:a', 1, 100); set('tmp:b', 2, 100);
now = 3000;
console.log('active cycle removed:', activeCycle(3));
console.log('remaining:', [...data.keys()].join(', '));`,
              out: `keys stored: 3
GET session:1 -> null
keys stored: 2
active cycle removed: 2
remaining: session:2, config`
            }
          ],
          tips: [
            "Expired keys can sit in memory until sampled, so memory can stay above what you expect. That is why eviction policy still matters.",
            "A common bug: `INCR` then `EXPIRE` as two calls. If the client crashes in between, the key lives forever. Use `SET ... EX ... NX` first, `EXPIRE ... NX`, a pipeline in `MULTI`, or a Lua script.",
            "Keyspace notifications for `expired` fire when Redis actually deletes the key, which can be later than the TTL."
          ],
          qa: [
            ["How does Redis delete expired keys?", "Two ways. **Lazy expiry**: when any command accesses a key, Redis checks the expiry time and deletes it if it has passed, so a client never sees an expired value. **Active expiry**: a periodic job (driven by `hz`, 10 times a second by default) samples keys that have a TTL and deletes the expired ones, repeating while a large share of the sample was expired, within a time budget. Together they keep memory bounded without scanning everything."],
            ["What do `TTL` return values -1 and -2 mean?", "**-1** means the key exists but has **no expiry**. **-2** means the key **does not exist** (never set, deleted or already expired). A positive number is the seconds remaining; `PTTL` gives milliseconds."],
            ["Does `SET` on an existing key keep its TTL?", "No. A plain `SET` **replaces the key and clears the TTL**. Use `SET ... KEEPTTL` to keep it. Commands that modify the value in place, like `INCR`, `APPEND`, `LPUSH` or `HSET`, leave the TTL unchanged."],
            ["Can you expire a single field of a hash?", "Yes, since **Redis 7.4** with `HEXPIRE`, `HPEXPIRE`, `HTTL` and `HPERSIST`. Before that, TTL was only per key, so people split fields into separate keys or stored timestamps and cleaned up manually."]
          ]
        },
        {
          id: "eviction", t: "maxmemory & eviction policies", level: "mid",
          tldr: "When memory hits `maxmemory`, Redis either rejects writes (`noeviction`) or evicts keys using LRU, LFU, random or shortest-TTL among all keys or only keys with a TTL.",
          points: [
            "`maxmemory 2gb` sets the limit; `0` means no limit (the 64-bit default). `maxmemory-policy` picks what happens at the limit; the default is **`noeviction`**.",
            "`allkeys-*` policies consider every key; `volatile-*` policies only keys **with a TTL**. If no key has a TTL, `volatile-*` behaves like `noeviction`.",
            "**LRU** evicts the least recently used; **LFU** (Redis 4+) evicts the least frequently used, with a decaying counter. **LRM** (Redis 8.6+) is like LRU but only writes count as use.",
            "Both are **approximated**: Redis samples `maxmemory-samples` keys (default 5) and evicts the best candidate from a pool. Raising it to 10 is closer to true LRU at more CPU cost.",
            "Eviction happens when a write command needs memory. Leave headroom for replication and AOF buffers, which are not counted against `maxmemory`.",
            "Watch `evicted_keys`, `expired_keys`, `keyspace_hits` / `keyspace_misses` in `INFO stats`."
          ],
          table: {
            title: "Eviction policies",
            head: ["Policy", "Evicts", "Use when"],
            rows: [
              ["`noeviction`", "Nothing; writes return an OOM error", "Redis is a primary store or queue; losing data is worse than errors"],
              ["`allkeys-lru`", "Least recently used, any key", "General-purpose cache (good default)"],
              ["`allkeys-lfu`", "Least frequently used, any key", "Stable hot set; scans or one-off reads should not push out popular keys"],
              ["`allkeys-random`", "Random key", "Access is uniform"],
              ["`volatile-lru` / `volatile-lfu`", "LRU / LFU among keys with TTL", "Mixed use: cache keys have TTLs, persistent keys must survive"],
              ["`volatile-ttl`", "Key with the shortest remaining TTL", "TTL reflects how valuable a key is"],
              ["`volatile-random`", "Random key with TTL", "Rarely the best choice"],
              ["`allkeys-lrm` / `volatile-lrm`", "Least recently modified (Redis 8.6+)", "Evict data not updated lately even if it is read often"]
            ]
          },
          code: [
            {
              title: "Configure a cache instance",
              src: `CONFIG SET maxmemory 2gb
CONFIG SET maxmemory-policy allkeys-lfu
CONFIG GET maxmemory-samples           # "5"
INFO stats | grep -E 'evicted_keys|keyspace_(hits|misses)'
OBJECT FREQ product:42                 # LFU counter (needs an LFU policy)
OBJECT IDLETIME product:42             # seconds since last access (LRU policies)`
            },
            {
              title: "Classic interview task: LRU cache in O(1)",
              lang: "js",
              src: `class LRUCache {
  constructor(capacity) { this.capacity = capacity; this.map = new Map(); }
  get(key) {
    if (!this.map.has(key)) return undefined;
    const v = this.map.get(key);
    this.map.delete(key); this.map.set(key, v);   // move to most-recent end
    return v;
  }
  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    else if (this.map.size === this.capacity) {
      const oldest = this.map.keys().next().value;  // first = least recently used
      this.map.delete(oldest);
      console.log('evict', oldest);
    }
    this.map.set(key, value);
  }
}
const c = new LRUCache(3);
c.set('a', 1); c.set('b', 2); c.set('c', 3);
c.get('a');                 // a is now most recent
c.set('d', 4);              // evicts b
c.get('c');
c.set('e', 5);              // evicts a
console.log([...c.map.keys()]);`,
              out: `evict b
evict a
[ 'd', 'c', 'e' ]`
            }
          ],
          tips: [
            "If Redis is both a cache and a store for important keys, either use separate instances or a `volatile-*` policy where only cache keys have TTLs.",
            "In an interview LRU question, mention the textbook structure (**hash map + doubly linked list**) even if you use JS `Map` insertion order as a shortcut.",
            "`noeviction` on a cache leads to write errors at peak, which is often worse than a cache miss."
          ],
          qa: [
            ["What is the difference between `allkeys-lru` and `volatile-lru`?", "`allkeys-lru` can evict **any key**, using approximate least-recently-used. `volatile-lru` only evicts keys that **have a TTL**; keys without a TTL are never evicted, and if there are no TTL keys left, writes fail like `noeviction`. Use `allkeys-lru` for a pure cache and `volatile-lru` when the same instance also stores keys that must stay."],
            ["LRU vs LFU: when is LFU better?", "**LRU** keeps whatever was touched recently, so a one-time scan of many cold keys can push out the real hot set. **LFU** keeps keys that are accessed **often**, using a small logarithmic counter that decays over time (`lfu-decay-time`). LFU is better when popularity is stable, for example product pages; LRU adapts faster when the hot set shifts quickly."],
            ["Does Redis implement exact LRU?", "No. Exact LRU needs a linked list across all keys, which costs memory on every key. Redis stores a small **access clock per key**, **samples** a few keys (`maxmemory-samples`, default 5), and keeps a **pool of good candidates**. The result is very close to true LRU at a fraction of the cost."],
            ["What happens when Redis reaches maxmemory with `noeviction`?", "Commands that would use more memory (`SET`, `LPUSH`…) return an **OOM error**; reads and deletes still work. That is right for a queue or primary store, but for a cache it turns a traffic spike into errors, so caches should use an `allkeys-*` policy."]
          ]
        },
        {
          id: "persistence", t: "Persistence: RDB vs AOF vs both", level: "mid",
          tldr: "RDB takes compact point-in-time snapshots; AOF logs every write; combined they give fast restarts with at most about a second of loss.",
          points: [
            "**RDB**: `BGSAVE` forks a child that writes a binary snapshot (`dump.rdb`) while the parent keeps serving. Triggered by `save <seconds> <changes>` rules, `BGSAVE`, or replication.",
            "**AOF**: every write command is appended to a log. `appendfsync always` (safest, slowest), **`everysec`** (default, lose up to about 1 s), or `no` (the OS decides, often around 30 s).",
            "AOF grows, so Redis **rewrites** it in the background (`BGREWRITEAOF`, auto via `auto-aof-rewrite-percentage`). Since Redis 7 the AOF is **multi-part**: a base file, incremental files and a manifest.",
            "With `aof-use-rdb-preamble yes` (default) the AOF base is in RDB format, so loading is fast and the tail is replayed as commands.",
            "If both are enabled, Redis loads from the **AOF** on restart because it is more complete.",
            "Pure cache? You can disable both (`save \"\"`, `appendonly no`) and rebuild from the source of truth."
          ],
          table: {
            title: "RDB vs AOF",
            head: ["", "RDB", "AOF"],
            rows: [
              ["What is saved", "Snapshot of data at a moment", "Log of write operations"],
              ["Data loss on crash", "Everything since last snapshot (minutes)", "About 1 s with `everysec`, ~0 with `always`"],
              ["File size", "Small, compressed", "Larger; needs rewrites"],
              ["Restart speed", "Fast", "Slower (replay), faster with RDB preamble"],
              ["Runtime cost", "Periodic fork + copy-on-write memory", "Write + fsync on each write or second"],
              ["Good for", "Backups, disaster recovery, replica sync", "Durability close to a database"]
            ]
          },
          code: {
            title: "redis.conf persistence settings",
            src: `# RDB: snapshot if >=1 change in 1h, >=100 in 5 min, >=10000 in 1 min
save 3600 1 300 100 60 10000
dbfilename dump.rdb

# AOF
appendonly yes
appendfsync everysec              # always | everysec | no
aof-use-rdb-preamble yes
auto-aof-rewrite-percentage 100   # rewrite when AOF doubles…
auto-aof-rewrite-min-size 64mb    # …and is at least 64 MB

# Manual
#   BGSAVE            → background snapshot
#   BGREWRITEAOF      → compact the AOF
#   LASTSAVE          → unix time of last successful save`
          },
          tips: [
            "`fork` needs memory headroom: pages modified during the save are copied (copy-on-write). A write-heavy 20 GB instance can need several extra GB. Disable Transparent Huge Pages to keep copies small.",
            "`SAVE` (not `BGSAVE`) blocks the server. Never run it on a live primary.",
            "Persistence is not a backup. Copy RDB files off the host on a schedule."
          ],
          qa: [
            ["Difference between RDB and AOF?", "**RDB** writes a **point-in-time snapshot** from a forked child: small files, fast restarts, good backups, but you lose everything since the last snapshot. **AOF** **logs every write**: with `everysec` you lose at most about a second, but files are bigger and replay is slower. Most production setups enable **both**, and Redis loads from the AOF on restart."],
            ["What are the `appendfsync` options and their trade-offs?", "`always`: fsync after every write; best durability, much lower throughput. **`everysec`** (default): a background thread fsyncs once per second; up to about 1 s of loss, good performance. `no`: leave it to the OS; fastest, can lose tens of seconds."],
            ["How does `BGSAVE` not block Redis?", "It calls **fork()**. The child gets a copy-on-write view of memory at that moment and writes the snapshot, while the parent keeps serving commands. Only pages the parent modifies are physically copied. The fork itself can take milliseconds on large heaps, and memory use rises with the write rate during the save."],
            ["Is Redis with AOF `always` as durable as PostgreSQL?", "Close for a single node, but not the same. Replication is still **asynchronous**, so a failover can lose acknowledged writes, and there are no multi-key constraints or rich transactional guarantees. For money or orders, keep the source of truth in a database."]
          ],
          hood: {
            impl: "`BGSAVE` forks; parent and child share memory pages until the parent writes to one, which the kernel then copies (copy-on-write).",
            diagram: `t0  fork()
    ┌──────────────┐        shared pages        ┌──────────────┐
    │ parent Redis │ ─────► [A][B][C][D] ◄───── │ child (save) │
    └──────┬───────┘                            └──────┬───────┘
t1  SET B=new                                          │ writes A,B,C,D
           │  kernel copies page B for parent           │ (old B) to
           ▼                                            ▼ temp RDB file
    parent: [A][B'][C][D]                child: [A][B][C][D]
t2  child renames temp → dump.rdb atomically, exits`,
            points: [
              "Extra memory during a save ≈ the number of pages written while the child runs. Read-heavy instances fork cheaply.",
              "AOF rewrite also forks: the child writes a new base file while the parent writes new commands to a fresh incremental file (Redis 7 multi-part AOF)."
            ]
          }
        }
      ]
    },
    {
      g: "Replication, HA & scaling",
      items: [
        {
          id: "replication", t: "Replication", level: "mid",
          tldr: "Replicas copy a primary asynchronously: a full RDB sync first, then a live stream of write commands, with partial resync after short disconnects.",
          points: [
            "Configure with `REPLICAOF host port`. Replicas are **read-only** by default and can serve reads to scale read traffic.",
            "First sync: the primary makes an RDB (to disk or `repl-diskless-sync` straight to the socket), sends it, then streams buffered and new writes.",
            "Each primary has a **replication ID** and **offset**. After a short disconnect a replica sends `PSYNC <replid> <offset>`; if the gap is still in the **replication backlog** (`repl-backlog-size`) only the missing part is sent.",
            "Replication is **asynchronous**: the primary replies to the client before replicas confirm. `WAIT numreplicas timeout` blocks until N replicas acknowledged, reducing (not removing) loss on failover.",
            "Reads from replicas can be **stale** (replication lag). Use the primary for read-your-own-writes.",
            "Running a primary **without persistence** and with auto-restart is dangerous: it restarts empty and replicas sync the empty dataset."
          ],
          code: {
            title: "Set up and inspect replication",
            src: `# on the replica
REPLICAOF 10.0.0.5 6379
CONFIG SET replica-read-only yes

# on the primary
INFO replication          # role:master, connected_slaves, master_repl_offset
SET order:9 paid
WAIT 1 100                # returns number of replicas that acked within 100 ms

# promote a replica manually
REPLICAOF NO ONE`
          },
          tips: [
            "Size `repl-backlog-size` for your write rate × longest expected disconnect, or every network blip triggers a full resync.",
            "`min-replicas-to-write 1` + `min-replicas-max-lag 10` makes the primary refuse writes when no replica is caught up, limiting split-brain loss."
          ],
          qa: [
            ["Is Redis replication synchronous or asynchronous?", "**Asynchronous**. The primary acknowledges the client and then streams the command to replicas. If the primary dies before a replica gets it, an acknowledged write is lost after failover. `WAIT` lets a client block until N replicas acknowledged, but Redis is still not a strongly consistent CP system."],
            ["What is the difference between full and partial resynchronization?", "**Full sync** sends a whole RDB snapshot plus buffered writes, used for new replicas or when the gap is too big. **Partial sync** (`PSYNC`) is used after a short disconnect: the replica sends the replication ID and its offset, and if that offset is still in the primary's **backlog**, only the missing commands are sent."],
            ["Why could reading from a replica return old data?", "Because of **replication lag**: the replica applies writes slightly after the primary. A user who just updated a profile might read the old version from a replica. Route **read-your-own-writes** traffic to the primary, or accept eventual consistency for things like feeds."]
          ]
        },
        {
          id: "sentinel-cluster", t: "Sentinel vs Cluster (16384 hash slots)", level: "adv",
          tldr: "Sentinel gives automatic failover for one primary; Cluster shards keys over 16384 hash slots across many primaries and also fails over.",
          points: [
            "**Sentinel**: separate processes (run at least **3**) watch the primary. When a **quorum** agrees it is down, one Sentinel is elected to promote a replica, and clients ask Sentinel for the current primary address.",
            "**Cluster**: data is split into **16384 hash slots**; slot = `CRC16(key) mod 16384`. Each primary owns a range of slots and has replicas. Nodes talk over a gossip **cluster bus** and fail over automatically.",
            "**Hash tags**: only the part inside `{…}` is hashed, so `user:{42}:cart` and `user:{42}:profile` land in the same slot and can be used together.",
            "Multi-key commands, transactions and Lua scripts work only when all keys are in **the same slot**; otherwise you get `CROSSSLOT`.",
            "A client hitting the wrong node gets **`MOVED`** (slot moved permanently; update the slot map) or **`ASK`** (slot migrating; ask the other node once). Smart clients cache the slot map.",
            "Cluster supports only **database 0** and needs cluster-aware clients. Resharding moves slots live with `redis-cli --cluster reshard`."
          ],
          table: {
            title: "Standalone vs Sentinel vs Cluster",
            head: ["", "Primary + replicas", "Sentinel", "Cluster"],
            rows: [
              ["Automatic failover", "No", "Yes", "Yes"],
              ["Sharding (more than one machine's RAM)", "No", "No", "Yes, 16384 slots"],
              ["Write scaling", "One primary", "One primary", "Many primaries"],
              ["Multi-key ops", "Any keys", "Any keys", "Same slot only (hash tags)"],
              ["Client requirement", "Plain client", "Sentinel-aware discovery", "Cluster-aware (MOVED/ASK)"],
              ["Typical use", "Dev, small caches", "HA for a dataset that fits one node", "Large data or high write load"]
            ]
          },
          code: [
            {
              title: "Hash slot calculation (same CRC16 as Redis Cluster)",
              lang: "js",
              src: `// CRC16-XMODEM, the same checksum Redis Cluster uses for HASH_SLOT
function crc16(str) {
  let crc = 0;
  for (const byte of Buffer.from(str)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc;
}
function hashSlot(key) {
  const s = key.indexOf('{');
  if (s !== -1) {
    const e = key.indexOf('}', s + 1);
    if (e > s + 1) key = key.slice(s + 1, e);   // only the hash tag is hashed
  }
  return crc16(key) % 16384;
}
for (const k of ['somekey', 'foo{hash_tag}', 'user:{42}:cart', 'user:{42}:profile', 'user:43:cart'])
  console.log(k.padEnd(18), hashSlot(k));`,
              out: `somekey            11058
foo{hash_tag}      2515
user:{42}:cart     8000
user:{42}:profile  8000
user:43:cart       14104`
            },
            {
              title: "Cluster and Sentinel commands",
              src: `# Cluster
CLUSTER KEYSLOT user:{42}:cart        # (integer) 8000
redis-cli --cluster create 10.0.0.1:6379 10.0.0.2:6379 10.0.0.3:6379 \\
  10.0.0.4:6379 10.0.0.5:6379 10.0.0.6:6379 --cluster-replicas 1
redis-cli -c GET user:1               # -c follows MOVED/ASK redirects

# Sentinel (sentinel.conf): primary name, address, quorum
sentinel monitor mymaster 10.0.0.5 6379 2
sentinel down-after-milliseconds mymaster 5000
redis-cli -p 26379 SENTINEL get-master-addr-by-name mymaster`
            }
          ],
          tips: [
            "Don't put a hash tag on every key with the same value (like `{app}`); that sends all data to one slot and kills sharding.",
            "Sentinel with only 2 nodes cannot form a majority after one dies. Run 3+ Sentinels on separate machines.",
            "Both Sentinel and Cluster can lose acknowledged writes during failover because replication is asynchronous."
          ],
          qa: [
            ["Sentinel vs Cluster: which would you choose?", "**Sentinel** if the dataset fits on one node and you just need **high availability**: it monitors, fails over and tells clients the new primary. **Cluster** when you need **sharding**, either because data exceeds one machine's RAM or writes exceed one CPU; it splits keys over 16384 slots across primaries and fails over too. The cost of Cluster is the same-slot rule for multi-key operations and cluster-aware clients."],
            ["Why 16384 hash slots?", "It is a trade-off. Nodes exchange a **bitmap of owned slots** in gossip heartbeats; 16384 bits is 2 KB, small enough to send often (65536 would be 8 KB). And the design expects at most about 1000 primaries, so 16384 slots still gives fine-grained balancing."],
            ["What are MOVED and ASK redirects?", "**MOVED** means the slot permanently belongs to another node; the client should retry there and **update its slot map**. **ASK** happens during **resharding** when a slot is being migrated: the client should send `ASKING` and retry that one command on the target node, without updating its map."],
            ["How do you run a multi-key operation in Redis Cluster?", "Put the keys in the **same slot** with a **hash tag**, for example `cart:{user42}` and `wishlist:{user42}`. Then `MULTI`, Lua scripts and commands like `SUNION` work. Otherwise you get a `CROSSSLOT` error and must split the work client-side."],
            ["How does Sentinel decide to fail over?", "Each Sentinel pings the primary; after `down-after-milliseconds` without a valid reply it marks it **subjectively down (SDOWN)**. When **quorum** Sentinels agree, it becomes **objectively down (ODOWN)**. Sentinels then elect a leader (needs a majority), which picks the best replica (priority, replication offset), promotes it and reconfigures the others."]
          ],
          hood: {
            impl: "Every key maps to one of 16384 slots; each slot is owned by one primary, and clients cache the slot → node map.",
            diagram: `key "user:{42}:cart" ──► hash tag "42" ──► CRC16 ──► mod 16384 = 8000

 slots 0 ─────── 5460   5461 ────── 10922   10923 ────── 16383
 ┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐
 │ Primary A        │   │ Primary B        │   │ Primary C        │
 │ replica A1       │   │ replica B1       │   │ replica C1       │
 └──────────────────┘   └──────────────────┘   └──────────────────┘
          ▲  client sends to C for slot 8000?  ──► C replies
          │  "-MOVED 8000 B"; client updates its map, retries on B
          └── gossip on the cluster bus (port + 10000) between all nodes`,
            points: [
              "Resharding moves one slot at a time: keys migrate with `MIGRATE`, and during that window the source answers `ASK` for keys it no longer has.",
              "If a primary and all its replicas fail, its slots are uncovered and the cluster stops accepting writes by default (`cluster-require-full-coverage yes`)."
            ]
          }
        }
      ]
    },
    {
      g: "Atomicity & messaging",
      items: [
        {
          id: "pipelining-transactions", t: "Pipelining vs MULTI/EXEC vs WATCH", level: "mid",
          tldr: "Pipelining cuts network round trips; MULTI/EXEC runs a batch without interleaving; WATCH makes it a check-and-set.",
          points: [
            "**Pipelining**: the client sends many commands without waiting for each reply, then reads all replies. One RTT instead of N. Not atomic; other clients' commands can run in between.",
            "**MULTI … EXEC**: commands are queued and then executed **in order with no other client in between**. EXEC returns an array of results.",
            "**No rollback**: if a command fails at runtime (wrong type), the others still run. A syntax error while queuing makes `EXEC` abort the whole transaction.",
            "You cannot read a value inside MULTI and use it in a later command in the same transaction; replies arrive only at EXEC.",
            "**WATCH key**: optimistic locking. If a watched key changes before `EXEC`, EXEC returns **nil** and nothing runs; the client retries.",
            "Clients often send MULTI/EXEC through a pipeline to get both atomicity and one round trip."
          ],
          table: {
            title: "Which tool for which job",
            head: ["", "Pipeline", "MULTI/EXEC", "WATCH + MULTI", "Lua / Function"],
            rows: [
              ["Fewer round trips", "Yes", "Yes if pipelined", "Partly", "Yes (one call)"],
              ["Isolation (no interleaving)", "No", "Yes", "Yes", "Yes"],
              ["Read then decide", "No", "No", "Yes, retry on conflict", "Yes, in the script"],
              ["Rollback on error", "No", "No", "No", "No (writes before the error stay)"],
              ["Cluster", "Any keys (client splits)", "Same slot", "Same slot", "Same slot"]
            ]
          },
          code: {
            title: "Transaction with optimistic locking (redis-cli session)",
            src: `# Transfer 30 credits only if balance is enough
WATCH wallet:alice
GET wallet:alice                 # "100"  (client checks 100 >= 30)
MULTI
DECRBY wallet:alice 30           # QUEUED
INCRBY wallet:bob 30             # QUEUED
EXEC                             # 1) 70  2) 130
# If another client changed wallet:alice after WATCH, EXEC returns (nil)
# and the client retries the whole read-check-write loop.

# Pipelining from the shell: many commands, one connection, no waiting
printf 'SET a 1\\r\\nINCR a\\r\\nGET a\\r\\n' | redis-cli --pipe`
          },
          tips: [
            "\"Redis transactions are not ACID\" is the expected answer: they are atomic in the sense of isolated, but there is no rollback and durability depends on persistence.",
            "High contention on a WATCHed key causes retry storms. Move the logic into a Lua script instead.",
            "Huge pipelines use server memory for queued replies; send in batches of, say, 1000 commands."
          ],
          qa: [
            ["Difference between pipelining and a transaction?", "**Pipelining** is a **network optimisation**: send many commands, read the replies later, one round trip. Other clients' commands can be interleaved. A **transaction** (`MULTI/EXEC`) is about **isolation**: queued commands run back-to-back with nothing in between. They are often combined."],
            ["Does Redis support rollback?", "**No**. If one command in `EXEC` fails at runtime (for example `INCR` on a list), the others still apply, and the error is returned in that slot of the result array. Redis's view is that such errors are programming bugs. Errors detected while queuing (unknown command, wrong arity) make `EXEC` discard the whole transaction."],
            ["How does WATCH work?", "`WATCH` marks keys; if any is modified by anyone before your `EXEC`, the transaction is **aborted** and `EXEC` returns nil. It is **optimistic concurrency control** (check-and-set): read, decide, then `MULTI/EXEC`, retrying on conflict. `UNWATCH`, `EXEC` and `DISCARD` clear the watches."],
            ["Why can't I use a GET result inside the same MULTI?", "Because inside MULTI every command just returns **QUEUED**; actual results arrive together at `EXEC`. To make a decision based on a read, either `WATCH` + read before `MULTI`, or use a **Lua script**, which can read and write in one atomic step."]
          ]
        },
        {
          id: "lua-functions", t: "Lua scripts & Redis Functions", level: "adv",
          tldr: "Scripts run server-side and atomically, so read-decide-write logic needs no locks or retries; Functions (Redis 7) are named, persisted scripts.",
          points: [
            "`EVAL script numkeys key… arg…` runs Lua on the server. The whole script is **atomic**: no other command runs until it finishes.",
            "Pass every key through **`KEYS[]`** and values through `ARGV[]`. Cluster routing and ACLs depend on declared keys.",
            "`SCRIPT LOAD` + `EVALSHA <sha1>` avoids resending the script; handle `NOSCRIPT` by falling back to `EVAL`.",
            "**Functions** (Redis 7+): `FUNCTION LOAD` a library with `redis.register_function`, call with `FCALL name numkeys …`. They are persisted and replicated like data, unlike the script cache.",
            "A long script **blocks the server**. After `busy-reply-threshold` (default 5 s) other clients get `BUSY`; `SCRIPT KILL` works only if the script has not written yet.",
            "Scripts should be **deterministic**: same inputs → same writes, because effects are replicated."
          ],
          code: [
            {
              title: "Safe lock release: delete only if I still own it",
              src: `EVAL "if redis.call('GET', KEYS[1]) == ARGV[1] then
        return redis.call('DEL', KEYS[1])
      else
        return 0
      end" 1 lock:order:9 7f3c-token-from-SET`
            },
            {
              title: "Fixed-window rate limit as a function (Redis 7+)",
              src: `cat <<'LUA' | redis-cli -x FUNCTION LOAD REPLACE
#!lua name=ratelimit
redis.register_function('hit', function(keys, args)
  local n = redis.call('INCR', keys[1])
  if n == 1 then redis.call('EXPIRE', keys[1], tonumber(args[1])) end
  return n
end)
LUA
redis-cli FCALL hit 1 rl:user:42:202612021926 60    # (integer) 1, 2, 3 …`
            }
          ],
          tips: [
            "Keep scripts short: no loops over big collections. A 200 ms script is 200 ms of downtime for every other client.",
            "Building key names inside the script (not via `KEYS`) breaks Cluster routing and is flagged as bad practice."
          ],
          qa: [
            ["Why use a Lua script instead of MULTI/EXEC?", "A script can **read, decide and write atomically** in one round trip. MULTI/EXEC cannot use results inside the transaction, so conditional logic needs WATCH and retries, which perform badly under contention. Typical script uses: compare-and-delete for lock release, token-bucket rate limiting, and atomic \"pop and move\" logic."],
            ["EVAL vs Redis Functions?", "**EVAL** scripts are sent by the application (or cached by SHA) and the server's script cache is not persisted, so clients must handle `NOSCRIPT`. **Functions** (Redis 7+) are **named libraries loaded once** with `FUNCTION LOAD`, stored in RDB/AOF and replicated, then called with `FCALL`. Functions behave like stored procedures and keep logic versioned on the server."],
            ["What happens if a Lua script runs for too long?", "It **blocks every other client** because scripts run on the main thread. After `busy-reply-threshold` (5 s by default), Redis starts accepting connections only to reply `BUSY`. You can `SCRIPT KILL` it if it has not written anything; otherwise only `SHUTDOWN NOSAVE` stops it, to avoid leaving partial writes."]
          ]
        },
        {
          id: "pubsub-streams", t: "Pub/Sub vs Streams", level: "mid",
          tldr: "Pub/Sub pushes messages to whoever is listening right now; Streams store messages in a log so consumer groups can read, acknowledge and replay them.",
          points: [
            "**Pub/Sub**: `PUBLISH channel msg`, `SUBSCRIBE` / `PSUBSCRIBE` (patterns). **At-most-once**: nothing is stored; offline or slow subscribers miss messages.",
            "Redis 7 added **sharded pub/sub** (`SSUBSCRIBE`, `SPUBLISH`) so messages in Cluster only go to the shard owning the channel's slot instead of every node.",
            "**Streams**: `XADD` appends entries with time-based IDs. `XRANGE`/`XREAD` read by ID; `MAXLEN`/`MINID` trims.",
            "**Consumer groups**: `XGROUP CREATE`, `XREADGROUP` gives each entry to one consumer; it stays in the **Pending Entries List** until `XACK`. `XAUTOCLAIM` reassigns stuck messages.",
            "Streams give **at-least-once** delivery, so consumers must be idempotent.",
            "Use Kafka or similar when you need long retention on disk, very high throughput or huge fan-out history; Streams are great for moderate, in-memory event flows."
          ],
          table: {
            title: "Pub/Sub vs Streams vs List queue",
            head: ["", "Pub/Sub", "Streams", "List (LPUSH/BRPOP)"],
            rows: [
              ["Stored?", "No", "Yes, until trimmed", "Yes, until popped"],
              ["Delivery", "At-most-once, live only", "At-least-once with ACK", "Once; lost if worker crashes (unless BLMOVE)"],
              ["Fan-out", "Every subscriber gets each message", "Every group gets each message", "Each item to one consumer"],
              ["Replay history", "No", "Yes, by ID", "No"],
              ["Use for", "Live notifications, cache invalidation broadcast", "Event log, job processing with groups", "Simple job queue"]
            ]
          },
          code: {
            title: "Stream with a consumer group",
            src: `XADD orders * id 9 total 120          # "1733147160000-0"
XGROUP CREATE orders billing $ MKSTREAM
XREADGROUP GROUP billing worker-1 COUNT 10 BLOCK 5000 STREAMS orders >
XACK orders billing 1733147160000-0
XPENDING orders billing                # unacked entries per consumer
XAUTOCLAIM orders billing worker-2 60000 0-0 COUNT 10   # take over stuck ones
XTRIM orders MAXLEN ~ 100000           # keep roughly the last 100k

# Pub/Sub for live notifications
SUBSCRIBE notifications:user:42        # in one terminal
PUBLISH notifications:user:42 "new message"   # (integer) 1 = receivers`
          },
          tips: [
            "A subscribed connection can only run (P|S)SUBSCRIBE-family commands, `PING` and `QUIT` in RESP2; use a dedicated connection.",
            "Streams without trimming grow forever in RAM. Always use `MAXLEN ~` or `MINID`."
          ],
          qa: [
            ["Pub/Sub vs Streams?", "**Pub/Sub** is **fire-and-forget**: messages go to currently connected subscribers and are not stored, so a disconnected consumer misses them. **Streams** are a **persisted append-only log**: consumers read by ID, consumer groups split work, entries stay pending until `XACK`, and you can replay history. Use Pub/Sub for live signals, Streams for anything you can't afford to lose."],
            ["How do consumer groups handle a crashed consumer?", "Each delivered entry sits in the group's **Pending Entries List** with its owner and delivery count until acknowledged. Another consumer can use `XPENDING` to find old entries and `XCLAIM` or `XAUTOCLAIM` to take them over and process them. Entries with high delivery counts can be moved to a dead-letter stream."],
            ["Redis Streams vs Kafka?", "Both are append-only logs with consumer groups. **Streams** live **in memory**, are simple to run and have low latency, but retention is limited by RAM and a stream lives on one shard. **Kafka** stores to disk with partitions across brokers, so it handles huge throughput and long retention. Pick Streams for moderate workloads when Redis is already there."]
          ]
        }
      ]
    },
    {
      g: "Caching patterns & problems",
      items: [
        {
          id: "caching-strategies", t: "Caching strategies", level: "basic",
          tldr: "Cache-aside is the default; read-through, write-through, write-behind and refresh-ahead move work into a cache layer in exchange for complexity or risk.",
          points: [
            "**Cache-aside (lazy loading)**: the app checks the cache; on a miss it reads the DB and stores the result with a TTL. Simple, and the cache only holds data that is actually read.",
            "**Read-through**: the app always asks the cache; the cache layer itself loads from the DB on a miss (a library or proxy, not Redis alone).",
            "**Write-through**: every write goes to the cache and the DB synchronously. Cache stays fresh, but writes are slower and may cache data nobody reads.",
            "**Write-behind (write-back)**: write to the cache now, flush to the DB asynchronously in batches. Fast writes, but data is lost if the cache dies before flushing.",
            "**Refresh-ahead**: refresh popular keys **before** they expire, so users never see the miss latency.",
            "Measure **hit ratio** (`keyspace_hits / (hits + misses)`). A cache with a low hit ratio adds latency and cost."
          ],
          table: {
            title: "Strategies compared",
            head: ["Strategy", "Read path", "Write path", "Risk"],
            rows: [
              ["Cache-aside", "App: cache → DB on miss → fill", "App writes DB, deletes key", "First read slow; stale if delete is missed"],
              ["Read-through", "Cache layer loads on miss", "Usually paired with write-through", "Needs a cache provider that knows the DB"],
              ["Write-through", "Always warm", "Cache + DB synchronously", "Slower writes; caches cold data"],
              ["Write-behind", "Always warm", "Cache now, DB later in batches", "Data loss on cache failure; ordering issues"],
              ["Refresh-ahead", "Hot keys never miss", "Background refresh near TTL", "Wasted refreshes if prediction is wrong"]
            ]
          },
          code: [
            {
              title: "Cache-aside in redis-py style (illustrative)",
              lang: "py",
              src: `import json

def get_product(r, db, pid):
    key = f"product:{pid}"
    cached = r.get(key)
    if cached is not None:
        return json.loads(cached)
    row = db.fetch_product(pid)                      # miss → source of truth
    r.set(key, json.dumps(row), ex=300)              # fill with a TTL
    return row

def update_product(r, db, pid, fields):
    db.update_product(pid, fields)                   # 1. write DB
    r.delete(f"product:{pid}")                       # 2. invalidate cache`
            },
            {
              title: "Runnable model: cache-aside + negative caching",
              lang: "py",
              src: `import time

db = {"user:1": {"name": "Asha", "plan": "pro"}}
cache = {}          # key -> (value, expires_at)
db_reads = 0

def db_get(key):
    global db_reads
    db_reads += 1
    return db.get(key)

def get_user(key, ttl=60):
    hit = cache.get(key)
    if hit and hit[1] > time.monotonic():
        return hit[0], "HIT"
    value = db_get(key)                 # miss: read the source of truth
    cache[key] = (value, time.monotonic() + ttl)   # None is cached too (negative caching)
    return value, "MISS"

def update_user(key, value):
    db[key] = value                     # 1. write the database
    cache.pop(key, None)                # 2. delete (not update) the cache entry

print(get_user("user:1"))
print(get_user("user:1"))
update_user("user:1", {"name": "Asha", "plan": "team"})
print(get_user("user:1"))
print(get_user("user:999"), get_user("user:999"))
print("db reads:", db_reads)`,
              out: `({'name': 'Asha', 'plan': 'pro'}, 'MISS')
({'name': 'Asha', 'plan': 'pro'}, 'HIT')
({'name': 'Asha', 'plan': 'team'}, 'MISS')
(None, 'MISS') (None, 'HIT')
db reads: 3`
            }
          ],
          tips: [
            "Cache **what is expensive and read often**, not everything. Cache computed results (rendered page fragments, aggregates), not just rows.",
            "Always set a TTL, even with perfect invalidation. It caps the damage of bugs.",
            "Serialize compactly (JSON, MessagePack) and version your key names (`v2:product:42`) so a format change does not break old readers."
          ],
          qa: [
            ["Explain cache-aside.", "The **application** owns the logic. On a read it checks Redis; on a hit it returns, on a miss it reads the DB, stores the value with a TTL and returns it. On a write it updates the DB and **deletes** the cache key. It is the most common pattern because it's simple, the cache holds only data that is used, and if Redis is down the app can still read the DB."],
            ["Write-through vs write-behind?", "**Write-through** writes to cache and DB **synchronously**, so both are consistent when the call returns but writes are slower. **Write-behind** writes to the cache and **flushes to the DB later**, which makes writes fast and batches DB load, but you can lose data if the cache fails before the flush and you must handle ordering and retries."],
            ["What is refresh-ahead and when is it worth it?", "The cache **reloads a key before its TTL expires** when it is accessed near expiry (for example in the last 10% of its TTL), so hot keys never produce a slow miss. Worth it for very hot, expensive keys like a home page feed; wasteful for long-tail keys."],
            ["How do you decide the TTL?", "Base it on **how stale the data may be** for the business (prices: seconds; product descriptions: hours), the cost of a miss, and memory. Add **jitter** to avoid mass expiry. With reliable invalidation you can use longer TTLs; without it the TTL is your consistency guarantee."]
          ]
        },
        {
          id: "invalidation", t: "Cache invalidation & consistency", level: "mid",
          tldr: "Write the DB first, then delete the cache key; add TTLs, and use delayed double delete, CDC or client-side tracking when races matter.",
          points: [
            "**Delete, don't update**: updating the cache on write races with concurrent writers and can leave the older value cached. Deleting lets the next read load fresh data.",
            "**DB first, then delete**: deleting first lets a concurrent reader refill the cache with the old DB value before your DB write commits.",
            "A rare race remains (reader loads old value, writer updates + deletes, reader then writes stale value). Mitigate with short TTLs or a **delayed double delete** (delete again after a few hundred ms).",
            "For reliability, drive invalidation from the DB's change log (**CDC**, e.g. Debezium → consumer → `DEL`) or an outbox, so a crash between DB write and delete is retried.",
            "Multiple app instances with local caches: broadcast invalidations via Pub/Sub, or use Redis 6+ **client-side caching** (`CLIENT TRACKING`), where Redis tells clients which keys changed.",
            "Versioned keys (`product:42:v17`) or generation counters avoid deletes entirely: bump the version, old entries expire."
          ],
          table: {
            title: "Write orderings and their failure mode",
            head: ["Order", "What can go wrong", "Verdict"],
            rows: [
              ["Update DB, then update cache", "Two writers interleave; cache ends with the older value", "Avoid"],
              ["Delete cache, then update DB", "Reader refills old value before DB commit; stale until TTL", "Avoid (or double delete)"],
              ["Update DB, then delete cache", "Rare race with a slow reader; small window", "Recommended default"],
              ["Update DB, CDC deletes cache", "Slight delay, but retried and ordered", "Best for strict needs"]
            ]
          },
          code: {
            title: "Invalidation tools",
            src: `# Delete one key (UNLINK frees memory in the background)
UNLINK product:42

# Delete by pattern safely: iterate with SCAN, never KEYS
redis-cli --scan --pattern 'product:42:*' | xargs -r -n 100 redis-cli UNLINK

# Broadcast to app instances holding in-process caches
PUBLISH cache:invalidate product:42

# Redis 6+ client-side caching: server tracks what this client read
CLIENT TRACKING ON BCAST PREFIX product:
# … the client now receives invalidation messages for product:* keys`
          },
          tips: [
            "\"There are only two hard things in computer science: cache invalidation and naming things.\" Interviewers like hearing the actual race conditions, not just the quote.",
            "If the delete fails (network error), retry it or push it to a queue. Silent failures mean stale data until TTL."
          ],
          qa: [
            ["Should you update or delete the cache on a write? Why?", "**Delete**. If two requests update the DB in order A then B but update the cache in order B then A, the cache keeps A's stale value forever (until TTL). Deleting is idempotent and order-independent: the next read loads whatever is in the DB. Updating also wastes work if the value isn't read again."],
            ["Why update the DB before deleting the cache?", "If you delete first, a concurrent reader can miss, read the **old** row (the write hasn't committed yet) and put it back in the cache, which then stays stale until TTL. Updating the DB first leaves only a much smaller race, which TTLs or a delayed second delete cover."],
            ["How do you keep cache and DB consistent across many services?", "Make the DB the **source of truth** and drive invalidation from its **change stream** (CDC via Debezium, or a transactional outbox). A consumer deletes or refreshes keys, with retries and ordering per key. Keep TTLs as a backstop, and accept **eventual consistency**; if a read must be fresh, bypass the cache."],
            ["What is Redis client-side caching?", "Since Redis 6, a client can keep values in **local memory** and enable `CLIENT TRACKING`. Redis remembers which keys the client read (or which prefixes it subscribed to in BCAST mode) and sends an **invalidation message** when they change, so the local copy is dropped. It removes the network hop for very hot keys."]
          ]
        },
        {
          id: "stampede-penetration-avalanche", t: "Stampede, penetration & avalanche", level: "adv",
          tldr: "Hot key expiry floods the DB (stampede), missing keys bypass the cache (penetration), mass expiry or cache outage hits everything at once (avalanche).",
          points: [
            "**Cache stampede / thundering herd / dogpile**: a hot key expires and thousands of requests miss at once and all hit the DB.",
            "Stampede fixes: **single-flight / mutex** (only one request rebuilds, using `SET lock NX PX`; others wait or serve stale), **refresh-ahead** or **probabilistic early expiration** (refresh slightly before TTL with rising probability), and **stale-while-revalidate** (keep a soft TTL and a hard TTL).",
            "**Cache penetration**: requests for keys that **don't exist** (often an attack: random IDs) always miss and go to the DB.",
            "Penetration fixes: **negative caching** (store a \"null\" marker with a short TTL), a **Bloom filter** of valid IDs in front, and input validation / rate limiting.",
            "**Cache avalanche**: many keys expire at the same moment (bulk loaded with the same TTL) or the cache cluster goes down.",
            "Avalanche fixes: **TTL jitter**, warming the cache before traffic, HA (replicas, Sentinel/Cluster), **circuit breakers** and request limiting in front of the DB, and a local in-process cache layer."
          ],
          table: {
            title: "Three classic failure modes",
            head: ["Problem", "Trigger", "Fixes"],
            rows: [
              ["Stampede (breakdown)", "One hot key expires", "Mutex/single-flight, refresh-ahead, early probabilistic expiry, serve stale"],
              ["Penetration", "Keys that exist nowhere", "Negative caching, Bloom filter, validation, rate limits"],
              ["Avalanche", "Many keys expire together or cache down", "TTL jitter, warm-up, HA, circuit breaker, local cache"]
            ]
          },
          code: [
            {
              title: "Single-flight: 100 concurrent misses → 1 DB call",
              lang: "js",
              src: `// Cache stampede fix: coalesce concurrent misses into ONE loader call
const cache = new Map();
const inflight = new Map();
let dbCalls = 0;

const loadFromDb = key => new Promise(r => setTimeout(() => { dbCalls++; r(\`value-of-\${key}\`); }, 50));

async function get(key) {
  if (cache.has(key)) return cache.get(key);
  if (inflight.has(key)) return inflight.get(key);        // wait for the leader
  const p = loadFromDb(key)
    .then(v => { cache.set(key, v); return v; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

(async () => {
  const results = await Promise.all(Array.from({ length: 100 }, () => get('home:feed')));
  console.log('requests:', results.length, 'unique values:', new Set(results).size);
  console.log('db calls:', dbCalls);
})();`,
              out: `requests: 100 unique values: 1
db calls: 1`
            },
            {
              title: "TTL jitter against avalanche",
              lang: "js",
              src: `// Avalanche fix: add random jitter so keys written together don't expire together
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // deterministic demo PRNG
const BASE = 3600;
const ttlWithJitter = (base, pct = 0.1) => Math.round(base + base * pct * (rand() * 2 - 1));

const ttls = Array.from({ length: 5 }, () => ttlWithJitter(BASE));
console.log(ttls.join(' '));
console.log('all within ±10%:', ttls.every(t => Math.abs(t - BASE) <= BASE * 0.1));`,
              out: `3240 3903 3448 3392 3765
all within ±10%: true`
            },
            {
              title: "Bloom filter in front of the DB (penetration)",
              lang: "py",
              src: `import hashlib

class Bloom:
    def __init__(self, bits=1024, hashes=3):
        self.bits, self.k, self.arr = bits, hashes, bytearray(bits)

    def _positions(self, item):
        for i in range(self.k):
            h = hashlib.sha256(f"{i}:{item}".encode()).digest()
            yield int.from_bytes(h[:4], "big") % self.bits

    def add(self, item):
        for p in self._positions(item):
            self.arr[p] = 1

    def might_contain(self, item):
        return all(self.arr[p] for p in self._positions(item))

ids = Bloom()
for pid in range(1, 101):              # load all real product ids at startup
    ids.add(f"product:{pid}")

def lookup(key):
    if not ids.might_contain(key):
        return "rejected (definitely not in DB)"   # no cache or DB hit at all
    return "check cache, then DB"

print(lookup("product:42"))
print(lookup("product:-1"))
fp = sum(ids.might_contain(f"product:{n}") for n in range(1000, 11000))
print("false positives in 10000 fake ids:", fp)`,
              out: `check cache, then DB
rejected (definitely not in DB)
false positives in 10000 fake ids: 188`
            },
            {
              title: "Rebuild lock across many app servers",
              src: `# Only the request that wins the lock rebuilds the hot key
SET rebuild:home:feed <random-token> NX PX 5000   # OK → rebuild; (nil) → serve stale or wait
# … load from DB, then:
SET home:feed '<json>' EX 600
EVAL "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0" \\
  1 rebuild:home:feed <random-token>`
            }
          ],
          tips: [
            "In-process single-flight only coalesces within one server. With 50 servers you still get 50 DB calls; add a Redis rebuild lock for global coalescing.",
            "Negative-cache entries need a **short** TTL, otherwise a newly created record stays \"not found\".",
            "A Bloom filter must be updated when new IDs are created, and it can't delete items (use a Cuckoo filter if you need deletes)."
          ],
          qa: [
            ["What is a cache stampede and how do you prevent it?", "When a **hot key expires**, many concurrent requests miss together and all hit the DB, which can collapse it. Prevent it with a **mutex / single-flight**: one request takes a lock (`SET NX PX`) and rebuilds while others wait briefly or get the stale value. Or avoid the expiry moment entirely with **refresh-ahead**, **probabilistic early expiration** (each reader may refresh early, more likely as TTL nears zero), or a soft TTL with stale-while-revalidate."],
            ["What is cache penetration?", "Requests for data that **doesn't exist** in the cache **or** the DB, so they always miss and hit the DB; attackers can exploit it with random IDs. Fix with **negative caching** (cache a null marker for a short TTL), a **Bloom filter** of valid keys checked first, and validation plus rate limiting."],
            ["What is a cache avalanche?", "A large share of the cache becomes unavailable **at the same time**: either many keys were written with the **same TTL** and expire together, or the **cache cluster fails**. The DB gets the full load. Fixes: **jitter** on TTLs, warm-up before switching traffic, Redis HA, and **circuit breakers / rate limits** to protect the DB, plus a small local cache."],
            ["How does probabilistic early expiration work?", "Each reader, on a hit, computes whether to **refresh early** with a probability that rises as the key approaches expiry and with how long a recompute takes (the \"XFetch\" idea). One unlucky reader refreshes a bit before the TTL, so there's no moment when everyone misses at once, and no lock is needed."]
          ]
        }
      ]
    },
    {
      g: "Patterns in practice",
      items: [
        {
          id: "distributed-locks", t: "Distributed locks & the Redlock debate", level: "adv",
          tldr: "`SET key token NX PX ttl` plus a compare-and-delete release is a good lock for efficiency; for correctness you also need fencing tokens, because TTL-based locks can expire under a paused holder.",
          points: [
            "Acquire: `SET lock:res <unique-token> NX PX 30000`. **NX** = only if absent, **PX** = auto-expire so a crashed holder doesn't block forever. One atomic command.",
            "Release: a **Lua compare-and-delete** (`GET` == my token → `DEL`). A plain `DEL` could remove a lock that expired and was taken by someone else.",
            "Long jobs: extend the TTL periodically while still holding it (a \"watchdog\", as Redisson does), again with a token check.",
            "**Redlock**: acquire the same lock on a majority (e.g. 3 of 5) of **independent** Redis primaries within a time limit; valid time = TTL − elapsed − clock drift.",
            "**Kleppmann's critique**: a GC pause, page fault or network delay can outlast the TTL, so two clients may both think they hold the lock; Redlock also assumes bounded clock drift. The fix is a **fencing token** (increasing number) checked by the storage.",
            "**Rule of thumb**: for **efficiency** (avoid duplicate work) a single-instance Redis lock is fine. For **correctness** (money, inventory), use fencing tokens or a consensus system (ZooKeeper, etcd) or DB constraints."
          ],
          code: [
            {
              title: "Acquire and release a lock",
              src: `# acquire (returns OK or nil)
SET lock:invoice:9 3f1a9c NX PX 30000

# release only if we still own it
EVAL "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end" \\
  1 lock:invoice:9 3f1a9c

# fencing token: increase on every successful acquire, pass it to storage
INCR fence:invoice:9                  # (integer) 34`
            },
            {
              title: "Why fencing tokens matter (simulation)",
              lang: "py",
              src: `# Why a lock alone is not enough: fencing tokens stop a "zombie" lock holder.
class LockService:                      # stands in for Redis: SET lock NX PX + INCR fence
    def __init__(self):
        self.owner, self.fence = None, 0
    def acquire(self, client):
        if self.owner is None:
            self.owner, self.fence = client, self.fence + 1
            return self.fence
        return None
    def expire(self):                   # TTL ran out while the holder was paused
        self.owner = None

class Storage:                          # the protected resource checks tokens
    def __init__(self):
        self.max_token, self.value = 0, None
    def write(self, token, value):
        if token < self.max_token:
            return f"rejected {value!r} (token {token} < {self.max_token})"
        self.max_token, self.value = token, value
        return f"accepted {value!r} (token {token})"

locks, store = LockService(), Storage()
t1 = locks.acquire("A")                 # A gets token 1, then a long GC pause...
locks.expire()
t2 = locks.acquire("B")                 # B gets token 2 and writes
print(store.write(t2, "from B"))
print(store.write(t1, "from A"))        # A wakes up and tries to write late
print("final:", store.value)`,
              out: `accepted 'from B' (token 2)
rejected 'from A' (token 1 < 2)
final: from B`
            }
          ],
          tips: [
            "Never use `SETNX` + `EXPIRE` as two commands; a crash in between leaves a lock with no TTL. Use `SET ... NX PX`.",
            "The token must be unique per acquisition (UUID or random bytes), not the hostname; the same host can run two workers.",
            "With async replication, a lock written to a primary that fails before replicating can be acquired again on the promoted replica. That is the gap Redlock tries to close."
          ],
          qa: [
            ["How do you implement a distributed lock with Redis?", "Acquire with **`SET lock:<res> <random-token> NX PX <ttl>`**: atomic, only if absent, with an expiry so a dead client can't hold it forever. Do the work within the TTL (or extend it with a watchdog). Release with a **Lua script that deletes only if the value equals my token**, so I never delete a lock someone else now holds."],
            ["Why must lock release check the token?", "Because my lock may have **expired** while I was slow, and another client may have acquired it. A blind `DEL` would delete **their** lock and let a third client in. The compare-and-delete must be **atomic** (Lua), since a separate `GET` then `DEL` has the same race."],
            ["What is Redlock and why is it controversial?", "**Redlock** acquires the lock on a **majority of N independent Redis nodes** to survive a node failure. Martin Kleppmann argued it is unsafe for correctness: a process pause or network delay longer than the TTL lets two clients hold the lock, and it relies on timing assumptions about clocks. antirez replied that with reasonable clock behaviour it's safe enough. The practical takeaway: use it for **efficiency**; for **correctness** add **fencing tokens** or use a consensus store like etcd or ZooKeeper."],
            ["What is a fencing token?", "A **monotonically increasing number** issued with each lock acquisition (e.g. `INCR`). The client sends it with every write, and the **storage rejects** writes with a token lower than the highest it has seen. So a client that lost its lock during a pause can't overwrite newer data. It requires the resource to check the token."]
          ],
          hood: {
            impl: "TTL-based locks assume the holder finishes before expiry; a pause breaks that, and only the resource can reliably detect it.",
            diagram: `time ───────────────────────────────────────────────────────────►
Client A  [acquire tok=33]──[ GC pause ....................]──[write tok=33]
Redis      lock=A ───── TTL expires ─┐                             │
Client B                             └[acquire tok=34]─[write tok=34]
Storage                                                 accept 34   reject 33 ✓
Without fencing: both writes are accepted and A overwrites B's newer data ✗`,
            points: [
              "Redlock does not produce fencing tokens by itself, which is the core of Kleppmann's argument.",
              "Consensus systems give a natural fencing number (etcd revision, ZooKeeper zxid / znode version)."
            ]
          }
        },
        {
          id: "rate-limiting", t: "Rate limiting with Redis", level: "mid",
          tldr: "Redis counters with TTLs give fixed windows, sorted sets give exact sliding windows, and a Lua script gives atomic token buckets shared by every app server.",
          points: [
            "Redis is a natural fit: it is shared by all app instances, fast, atomic per command, and TTLs clean up old counters.",
            "**Fixed window**: `INCR rl:<user>:<minute>` + `EXPIRE` on first hit. Cheap, but allows up to 2× bursts at window edges.",
            "**Sliding log**: a sorted set of request timestamps per user. `ZREMRANGEBYSCORE` old ones, `ZCARD` to count, `ZADD` the new one. Exact, but memory grows with the limit.",
            "**Sliding window counter**: weight the previous window's count by overlap. Close to exact with two counters.",
            "**Token bucket**: store `tokens` and `last_refill` in a hash; refill based on elapsed time, take one token per request. Allows controlled bursts. Must be a Lua script for atomicity.",
            "Return `429 Too Many Requests` with `Retry-After` and `RateLimit-*` headers."
          ],
          table: {
            title: "Rate limiting algorithms",
            head: ["Algorithm", "Redis structure", "Accuracy", "Memory"],
            rows: [
              ["Fixed window", "String counter + TTL", "Bursts at window edges", "O(1) per user"],
              ["Sliding log", "Sorted set of timestamps", "Exact", "O(limit) per user"],
              ["Sliding window counter", "Two counters", "Close approximation", "O(1)"],
              ["Token bucket", "Hash (tokens, last) + Lua", "Smooth with bursts", "O(1)"],
              ["Leaky bucket", "List/queue or counter + Lua", "Constant output rate", "O(1) to O(queue)"]
            ]
          },
          code: [
            {
              title: "Sliding log with a sorted set (run atomically in MULTI or Lua)",
              src: `# limit: 100 requests per 60 s for user 42; now = 1733147160000 ms
MULTI
ZREMRANGEBYSCORE rl:42 0 1733147100000      # drop entries older than 60 s
ZADD rl:42 1733147160000 1733147160000-8f2a # member must be unique per request
ZCARD rl:42                                 # count in window → reject if > 100
PEXPIRE rl:42 60000
EXEC`
            },
            {
              title: "Token bucket logic (what the Lua script computes)",
              lang: "js",
              src: `// Token bucket: capacity = burst size, refillRate = steady requests/sec.
// In Redis this state lives in a hash and the logic runs in one Lua script (atomic).
function makeBucket(capacity, refillPerSec) {
  let tokens = capacity, last = 0;
  return function allow(nowMs) {
    tokens = Math.min(capacity, tokens + ((nowMs - last) / 1000) * refillPerSec);
    last = nowMs;
    if (tokens >= 1) { tokens -= 1; return true; }
    return false;
  };
}
const allow = makeBucket(3, 1);                 // burst of 3, then 1 req/sec
const times = [0, 100, 200, 300, 400, 1400, 1500, 3500, 3600, 3700, 3800];
console.log(times.map(t => \`\${t}ms:\${allow(t) ? 'ok' : '429'}\`).join(' '));`,
              out: `0ms:ok 100ms:ok 200ms:ok 300ms:429 400ms:429 1400ms:ok 1500ms:429 3500ms:ok 3600ms:ok 3700ms:429 3800ms:429`
            }
          ],
          tips: [
            "In the sliding log above the request is added even when rejected; decide whether rejected requests should count (often they should not; use Lua to add only if allowed).",
            "Use the server's time (`TIME` in Lua) or one clock source; app servers with skewed clocks break time-based limits.",
            "Key by the right identity: API key or user ID, with IP as a fallback. Behind proxies, read the real client IP carefully."
          ],
          qa: [
            ["How would you build a rate limiter shared by 20 API servers?", "Store the state in **Redis** so all servers see the same counts. For a simple limit, **fixed window**: `INCR rl:{user}:{minute}` and set `EXPIRE` on the first hit, reject above N. For smoother limits, a **token bucket** in a **Lua script** (hash with tokens and last-refill time) so read-modify-write is atomic. Return 429 with Retry-After. If Redis is down, decide fail-open or fail-closed per endpoint."],
            ["What is the problem with a fixed-window limiter?", "**Boundary bursts**: with 100/minute, a client can send 100 requests at 12:00:59 and 100 more at 12:01:00, so 200 in two seconds. A **sliding log** (sorted set) or **sliding window counter** fixes this, and a token bucket bounds bursts explicitly."],
            ["Why must the token bucket be a Lua script?", "Each request **reads** tokens and last-refill time, **computes** the refill, then **writes** the new state. If two servers do that concurrently with separate commands, both read the same token count and both allow the request. A Lua script runs atomically on the Redis thread, so there is no race and only one round trip."]
          ]
        },
        {
          id: "leaderboards-sessions", t: "Leaderboards, sessions & counters", level: "basic",
          tldr: "Sorted sets make live leaderboards trivial, hashes with TTL make shared sessions easy, and INCR gives atomic counters.",
          points: [
            "**Leaderboard**: `ZINCRBY board <points> <player>`, `ZRANGE board 0 9 REV WITHSCORES` for the top 10, `ZREVRANK` for a player's rank, `ZSCORE` for points.",
            "Ties are ordered by member name (lexicographically), so encode a tie-breaker (like time) into the score if order matters.",
            "Time-boxed boards: one key per period (`board:2026-w49`) with a TTL; `ZUNIONSTORE` to combine periods.",
            "**Sessions**: `HSET session:<id> user 42 role admin` + `EXPIRE session:<id> 1800`. Refresh the TTL on each request for a **sliding expiry**. Shared by every app instance, so no sticky sessions.",
            "**Counters**: `INCR`/`INCRBY`/`HINCRBY` are atomic, so concurrent page views or likes never lose updates.",
            "Session IDs must be long random values; store only what you need, and delete the key on logout."
          ],
          code: [
            {
              title: "Leaderboard and session commands",
              src: `ZINCRBY game:board 50 ana
ZINCRBY game:board 70 ben
ZRANGE game:board 0 9 REV WITHSCORES    # top 10
ZREVRANK game:board ana                  # 0-based rank from the top
ZSCORE game:board ana

HSET session:9f8e7d user_id 42 role admin csrf 1a2b
EXPIRE session:9f8e7d 1800               # 30 min idle timeout
HGETALL session:9f8e7d
EXPIRE session:9f8e7d 1800               # on each request: sliding expiry
DEL session:9f8e7d                       # logout`
            },
            {
              title: "Model of sorted-set ordering (score desc, ties by member desc)",
              lang: "py",
              src: `# Model of a sorted-set leaderboard: ZINCRBY, ZRANGE ... REV WITHSCORES, ZREVRANK
scores = {}

def zincrby(member, inc):
    scores[member] = scores.get(member, 0) + inc
    return scores[member]

def ranking():
    # REV order: highest score first; equal scores in reverse lexicographic order
    return sorted(scores.items(), key=lambda kv: (kv[1], kv[0]), reverse=True)

def zrevrank(member):
    return [m for m, _ in ranking()].index(member)

for player, pts in [("ana", 50), ("ben", 70), ("cy", 30), ("ana", 40), ("dee", 70)]:
    zincrby(player, pts)

print("top 3:", ranking()[:3])
print("rank of cy (0-based):", zrevrank("cy"))`,
              out: `top 3: [('ana', 90), ('dee', 70), ('ben', 70)]
rank of cy (0-based): 3`
            }
          ],
          tips: [
            "A sorted set with 10 million players is fine: rank lookups are O(log N). For \"my rank and neighbours\", use `ZREVRANK` then `ZRANGE` around it.",
            "Don't store large blobs in sessions; every request reads them."
          ],
          qa: [
            ["Design a real-time game leaderboard.", "Use a **sorted set** per board (global, daily, weekly). On each score event: `ZINCRBY board:daily <pts> <player>`. Top N with `ZRANGE ... REV WITHSCORES`, a player's rank with `ZREVRANK`, nearby players with a ZRANGE around that rank. Expire period boards with TTLs. For huge boards, shard by region and merge the top K from each, and keep player details in hashes."],
            ["Why store sessions in Redis instead of server memory?", "With many app instances behind a load balancer, in-memory sessions force **sticky sessions** and are lost on restart or deploy. Redis gives a **shared, fast** store with **TTL-based expiry** built in, so any instance can serve any request. Enable persistence or replication if losing sessions (forcing logins) is not acceptable."],
            ["How do you count page views accurately under heavy concurrency?", "`INCR page:<id>:views` is **atomic** on the single Redis thread, so no updates are lost. For very high traffic, batch counts in the app and `INCRBY` periodically, or shard the counter across keys and sum. For unique viewers, use a HyperLogLog."]
          ]
        },
        {
          id: "hot-big-keys", t: "Hot keys, big keys & production tuning", level: "adv",
          tldr: "A hot key overloads one shard and a big key blocks the thread and skews memory; find them with redis-cli tools and fix them by splitting, replicating or caching locally.",
          points: [
            "**Big key**: a value that is very large (multi-MB string, collections with millions of members). Reading, deleting, migrating or expiring it blocks the main thread and spikes network.",
            "Find big keys: `redis-cli --bigkeys` (largest per type), `redis-cli --memkeys`, `MEMORY USAGE key`. Delete them with `UNLINK` (background free) or incrementally with `HSCAN` + `HDEL`.",
            "Fix big keys by **splitting** (shard a hash into `user:42:part:0..N`), paging, or storing blobs in object storage with only a pointer in Redis.",
            "**Hot key**: one key receives a huge share of traffic. In Cluster it lives on **one shard**, so that node's CPU or network saturates while others idle.",
            "Find hot keys: `redis-cli --hotkeys` (requires an LFU policy), `MONITOR` briefly (expensive), client-side metrics, or proxy stats.",
            "Fix hot keys: a **local in-process cache** with a short TTL, **read replicas**, or **key replication** (`feed:home:{1..N}`, pick one at random for reads)."
          ],
          code: {
            title: "Diagnosis toolkit",
            src: `redis-cli --bigkeys                 # largest key per type (uses SCAN, safe-ish)
redis-cli --memkeys                 # largest keys by memory
redis-cli MEMORY USAGE user:42:events
redis-cli --hotkeys                 # needs maxmemory-policy *-lfu
redis-cli SLOWLOG GET 10            # slowest recent commands
redis-cli LATENCY DOCTOR
redis-cli INFO memory | grep -E 'used_memory_human|mem_fragmentation_ratio'
redis-cli UNLINK user:42:events     # free a big key in a background thread

# redis.conf: free memory lazily in background threads
lazyfree-lazy-eviction yes
lazyfree-lazy-expire yes
lazyfree-lazy-user-del yes`
          },
          tips: [
            "Rule of thumb from many teams: keep strings under ~1 MB and collections under ~10k elements unless you only access them by member.",
            "High `mem_fragmentation_ratio` (much above 1.5) wastes RAM; `activedefrag yes` can reclaim it with jemalloc.",
            "Use connection pools and timeouts in clients; most \"Redis is slow\" incidents are client-side connection storms or big keys."
          ],
          qa: [
            ["What is a hot key and how do you handle it?", "A **single key with disproportionate traffic**, such as a celebrity profile or flash-sale item. In Cluster it sits on one shard, so that node saturates. Fixes: a **local in-memory cache** with a few seconds' TTL in each app instance, **read from replicas**, or **split the key** into N copies (`item:9:{0..N}`) and read a random one. Detect it with `--hotkeys`, client metrics or proxy stats."],
            ["What is a big key and why is it a problem?", "A key with a **very large value**, like a 50 MB string or a hash with millions of fields. Because commands run on one thread, `HGETALL`, `DEL` or expiry on it can **block the server** for a long time; it also causes network spikes, uneven memory in Cluster and slow migrations. Split it, read it incrementally with `*SCAN`, and delete with `UNLINK`."],
            ["`DEL` vs `UNLINK`?", "`DEL` frees memory **synchronously**, which for a huge collection can block for a long time. `UNLINK` removes the key from the keyspace immediately and **frees the memory in a background thread**, so it returns fast. The `lazyfree-*` settings apply the same idea to eviction, expiry and server-side deletes."],
            ["Your Redis latency suddenly spiked. How do you investigate?", "Check `SLOWLOG` and `LATENCY DOCTOR` for **slow commands** (KEYS, big HGETALL, Lua). Look at `INFO` for **fork time** (`latest_fork_usec`) during BGSAVE/AOF rewrite, **swap** or memory near maxmemory with heavy eviction, and `connected_clients` for connection storms. Check for big or hot keys with `--bigkeys`/`--hotkeys`, and rule out network and client pool issues."]
          ]
        }
      ]
    },
    {
      g: "Ecosystem & choices",
      items: [
        {
          id: "redis-vs-memcached", t: "Redis vs Memcached", level: "basic",
          tldr: "Memcached is a simple, multi-threaded string cache; Redis is a data-structure server with persistence, replication, scripting and messaging.",
          points: [
            "**Memcached**: key → opaque bytes, multi-threaded, slab allocator, LRU eviction, no persistence, no built-in replication. Default max item size is 1 MB.",
            "**Redis**: rich data types, TTL per key (and per hash field), persistence, replication, Sentinel/Cluster, transactions, Lua, Pub/Sub and Streams.",
            "Memcached scales across cores in one process; Redis scales by running more shards (or with I/O threads).",
            "Choose Memcached for a very simple, large, volatile object cache where multi-threaded throughput per node matters. Choose Redis for almost everything else.",
            "Both are in-memory and both are usually put **beside** a database, not instead of it."
          ],
          table: {
            title: "Redis vs Memcached",
            head: ["Feature", "Redis", "Memcached"],
            rows: [
              ["Data types", "Strings, hashes, lists, sets, sorted sets, streams, …", "Strings (bytes) only"],
              ["Threading", "Single-threaded execution + I/O threads", "Multi-threaded"],
              ["Persistence", "RDB, AOF", "None"],
              ["Replication / HA", "Replicas, Sentinel, Cluster", "None built in (client-side sharding)"],
              ["Max value size", "512 MB string", "1 MB default (configurable)"],
              ["Eviction", "8+ policies (LRU, LFU, TTL, random…)", "LRU per slab class"],
              ["Atomic ops / scripting", "INCR, MULTI, Lua, Functions", "incr/decr, CAS"],
              ["Messaging", "Pub/Sub, Streams", "No"]
            ]
          },
          code: {
            title: "Same operation in both",
            src: `# Redis
redis-cli SET user:1 '{"name":"Asha"}' EX 300
redis-cli GET user:1

# Memcached text protocol: set <key> <flags> <ttl> <bytes>
printf 'set user:1 0 300 15\\r\\n{"name":"Asha"}\\r\\nget user:1\\r\\n' | nc localhost 11211`
          },
          tips: [
            "Don't claim \"Memcached is faster\" without context. Per core they're similar; Memcached uses more cores per process out of the box.",
            "If an interviewer asks \"why not just Memcached?\", mention data structures, persistence and replication."
          ],
          qa: [
            ["Redis vs Memcached: when would you pick each?", "**Memcached** for a plain, **multi-threaded key → blob cache** where you don't need persistence, replication or data types; it is simple and uses all cores in one process. **Redis** when you need **data structures** (counters, sorted sets, lists), **TTL control, persistence, replication/failover**, transactions, scripting or messaging. Most teams default to Redis because it covers cache plus many other uses."]
          ]
        },
        {
          id: "license-valkey", t: "Licensing, Valkey & Redis 8", level: "basic",
          tldr: "Redis left BSD in 2024 (7.4: RSALv2/SSPLv1), the community forked Valkey from 7.2.4, and Redis 8 (2025) added AGPLv3 as an open-source option.",
          points: [
            "Up to **7.2**, Redis was **BSD-3-Clause** licensed.",
            "In March 2024, starting with **Redis 7.4**, Redis Ltd moved to a dual **source-available** licence: **RSALv2** or **SSPLv1**. Neither is OSI-approved open source; the aim was to stop cloud providers selling Redis as a service without contributing.",
            "Days later, the **Linux Foundation** launched **Valkey**, a BSD-licensed fork of Redis **7.2.4**, backed by AWS, Google Cloud, Oracle and others. Managed services such as ElastiCache and Memorystore now offer Valkey.",
            "In **May 2025**, **Redis 8** added **AGPLv3** as a third licence option (RSALv2 / SSPLv1 / AGPLv3), making it OSI open source again. Redis 8 also merged Stack features (JSON, search, time series, probabilistic) into core and added vector sets.",
            "Valkey stays wire-compatible with Redis 7.2 clients and has added its own features (for example improved multi-threaded I/O in Valkey 8). Feature sets diverge from Redis 7.4/8 onward.",
            "Other compatible options: **KeyDB** (multi-threaded fork), **Dragonfly** (new multi-threaded engine, Redis-protocol compatible)."
          ],
          table: {
            title: "Timeline",
            head: ["When", "What", "Licence"],
            rows: [
              ["2009 – 2024", "Redis up to 7.2", "BSD-3-Clause"],
              ["Mar 2024", "Redis 7.4 licence change announced", "RSALv2 / SSPLv1 (source-available)"],
              ["Mar–Apr 2024", "Valkey forked from 7.2.4 under the Linux Foundation", "BSD-3-Clause"],
              ["May 2025", "Redis 8 GA; Stack features in core", "RSALv2 / SSPLv1 / AGPLv3"]
            ]
          },
          tips: [
            "AGPL matters if you modify Redis and offer it over a network: you must publish your changes. Simply calling an unmodified Redis from your app is generally not considered to make your app AGPL, but check with your legal team.",
            "If asked \"which would you pick?\", tie it to needs: managed-service availability, licence policy of your company, and whether you need Redis 8-only features."
          ],
          qa: [
            ["What happened with the Redis licence and why does Valkey exist?", "Redis was BSD until 7.2. In 2024, Redis 7.4 switched to **RSALv2/SSPLv1**, source-available licences meant to stop cloud vendors from offering it as a service without a deal. In response the **Linux Foundation** created **Valkey**, a BSD fork of Redis 7.2.4 backed by AWS, Google and others. In 2025 **Redis 8 added AGPLv3** as an OSI-approved option, so Redis is open source again, but Valkey continues as a separate project."],
            ["Is Valkey a drop-in replacement for Redis?", "For **Redis 7.2-era features, yes**: same protocol, commands, RDB/AOF formats and client libraries. Differences grow after that: Redis 7.4+ and 8 added their own features (for example built-in JSON, search and vector sets in Redis 8), and Valkey adds its own improvements on a separate roadmap. Check the features you use before switching."]
          ]
        }
      ]
    }
  ]
});
