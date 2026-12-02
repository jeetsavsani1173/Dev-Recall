/* Dev Recall — Cassandra & DynamoDB interview cheat sheet.
   Sources consulted: Apache Cassandra 5.0/6.0 documentation (architecture, storage engine, compaction,
   CQL, "New features"), the Amazon DynamoDB Developer Guide (core components, read/write capacity,
   secondary indexes, transactions, TTL, Streams, DAX, global tables), the 2007 Amazon Dynamo paper,
   and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "cassandra-dynamodb",
  module: "databases",
  title: "Cassandra & DynamoDB",
  sub: "Wide-column and key-value design, partitioning, tunable consistency and capacity",
  lang: "text",
  intro: "Interviewers use Cassandra and DynamoDB to test whether you can **design for scale without joins**. Expect questions on how data is spread (partition keys, consistent hashing), how writes stay fast (commit log, memtable, SSTables), what consistency you get (quorums, `R + W > N`, eventual vs strong reads) and how to model tables **from the queries backwards**. For DynamoDB, be ready to do RCU/WCU math and explain GSIs, single-table design and hot partitions. Read the 15-minute list, then quiz yourself section by section.",
  quick: [
    "Both are **partitioned, replicated, masterless-style** stores built for huge write throughput and predictable latency. Neither does joins; you **model per query** and denormalize.",
    "Cassandra is a **wide-column** store: a partition key picks the node, and **clustering columns** sort rows inside that partition. DynamoDB is **key-value/document**: partition key (+ optional sort key) per item.",
    "Cassandra places data with **consistent hashing** on a token ring (Murmur3). **Vnodes** (`num_tokens`, default 16 since 4.0) give each node many small ranges for even load and faster rebuilds.",
    "**Replication factor (RF)** = copies per DC. Use `NetworkTopologyStrategy` in production; `SimpleStrategy` is for single-DC dev only. A **snitch** tells Cassandra the rack/DC layout; **gossip** spreads node state.",
    "Any node can be the **coordinator**. It forwards the request to replicas and waits for as many acks as the **consistency level** asks for.",
    "Write path: **commit log** (durability) → **memtable** (memory) → ack. Memtables flush to **immutable SSTables**; **compaction** merges them later. Writes never read before writing.",
    "Read path: memtable + SSTables, filtered by per-SSTable **bloom filters** and partition indexes, merged by newest **timestamp** (last write wins).",
    "Strong consistency rule: **`R + W > RF`**. `QUORUM` = `floor(RF/2) + 1`; with RF 3, QUORUM writes + QUORUM reads are strong and tolerate one down replica. Use `LOCAL_QUORUM` in multi-DC.",
    "Repair trio: **hinted handoff** (store missed writes for a down node, default 3h window), **read repair** (fix replicas seen to differ during a read), **anti-entropy repair** (`nodetool repair`, Merkle trees). Run repair within `gc_grace_seconds` (default 10 days).",
    "Deletes write **tombstones**. Too many tombstones slow reads (warn at 1,000, fail at 100,000 per query by default). Missing repair before gc_grace expires can **resurrect** deleted data.",
    "**Lightweight transactions** (`IF NOT EXISTS`, `IF col = x`) use Paxos, cost about 4 round trips and give linearizable single-partition updates. Cassandra **6.0** adds **Accord** multi-partition ACID transactions; 5.0 does not have it.",
    "Avoid **hot and huge partitions**: add a time bucket or shard suffix to the partition key; keep partitions well under ~100 MB. `ALLOW FILTERING` on a big table is a red flag.",
    "DynamoDB capacity: **1 RCU** = one strongly consistent read/s of up to 4 KB (or two eventual reads). **1 WCU** = one write/s of up to 1 KB. Transactions cost **2×**. Max item size is **400 KB**.",
    "**LSI**: same partition key, different sort key, created with the table, can be strongly consistent, 10 GB per item collection. **GSI**: any keys, added any time, **eventually consistent only**, own capacity.",
    "Modes: **on-demand** (pay per request, spiky or unknown load) vs **provisioned** (+ auto scaling, steady load, cheaper at high utilization). One partition tops out at about 3,000 RCU / 1,000 WCU.",
    "DynamoDB extras: **Streams** (24h change log → Lambda), **TTL** (free expiry deletes, within a few days), **transactions** (up to 100 items / 4 MB), **DAX** (microsecond cache), **global tables** (multi-Region; MREC default, MRSC for strong consistency)."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "data-models", t: "Wide-column vs key-value & the Dynamo heritage", level: "basic",
          tldr: "Cassandra stores sorted rows inside partitions; DynamoDB stores items by key; both descend from Amazon's Dynamo ideas.",
          points: [
            "**Key-value store**: you get and put a value by key. DynamoDB extends this into a **key-value + document** model: each item is a set of typed attributes (strings, numbers, maps, lists, sets) and only the key is fixed.",
            "**Wide-column store** (Cassandra, HBase, Bigtable): a table has a **partition key** that groups many rows, and **clustering columns** that keep those rows sorted on disk. Think of it as a distributed `Map<partitionKey, SortedMap<clusteringKey, row>>`.",
            "Cassandra (Facebook, 2008, now Apache) mixes **Dynamo's** distribution (consistent hashing, gossip, hinted handoff, tunable quorums) with **Bigtable's** storage engine (memtable + SSTables + compaction).",
            "The **Dynamo paper** (Amazon, 2007) described a leaderless, always-writeable key-value store using consistent hashing, sloppy quorums, vector clocks and Merkle-tree repair. **DynamoDB** (2012) is a managed service inspired by it, but internally it uses leader-based replication per partition with Paxos, not the paper's leaderless design.",
            "In **CAP** terms both default to **AP** behaviour (available during partitions, eventually consistent), but you can ask for stronger consistency per request: Cassandra via consistency levels, DynamoDB via `ConsistentRead`.",
            "Pick these stores for **massive scale, high write rates, simple known access patterns and multi-region availability**. Avoid them for ad-hoc queries, reporting and heavy multi-row transactions."
          ],
          table: {
            title: "Data model at a glance",
            head: ["Aspect", "Cassandra", "DynamoDB"],
            rows: [
              ["Model", "Wide-column (partitions of sorted rows)", "Key-value + document items"],
              ["Primary key", "`((partition key), clustering cols)`", "Partition key, optional sort key"],
              ["Schema", "Typed columns declared in CQL", "Only key attributes are declared"],
              ["Query language", "CQL (SQL-like, no joins)", "API calls (GetItem, Query, Scan) + PartiQL"],
              ["Hosting", "Self-run or managed (Astra, Amazon Keyspaces)", "Fully managed AWS service only"],
              ["Replication", "Leaderless, tunable per request", "Managed; 3 AZ copies, leader per partition"]
            ]
          },
          tips: [
            "Do not say DynamoDB \"is\" the Dynamo paper. Say it was **inspired by** Dynamo but has a different, leader-based architecture.",
            "\"Wide-column\" does not mean \"column-oriented analytics\" like Redshift or Parquet. Cassandra stores data **row by row inside a partition**."
          ],
          qa: [
            ["What is a wide-column store?", "A **wide-column store** groups rows into partitions by a partition key, and keeps rows inside a partition **sorted by clustering columns**. Each partition can hold many rows, so it is \"wide\".\nIt is like a distributed map of sorted maps: the partition key finds the node, and the clustering key finds the row within the partition with an ordered scan."],
            ["How is Cassandra related to the Dynamo paper and Bigtable?", "Cassandra takes **distribution from Dynamo**: consistent hashing, gossip, hinted handoff, tunable quorums and Merkle-tree repair. It takes the **storage model from Bigtable**: column families, memtables, SSTables and compaction.\nOne difference from Dynamo: Cassandra resolves conflicts with **last-write-wins timestamps**, not vector clocks."],
            ["Is DynamoDB the same as the Dynamo described in Amazon's 2007 paper?", "No. **DynamoDB is inspired by Dynamo** (partitioning, high availability, key-based access) but is a managed service with a different design: each partition has a **leader replica** elected with Paxos, data is stored in three Availability Zones, and strongly consistent reads go to the leader. The paper described a leaderless system with sloppy quorums and vector clocks."]
          ]
        },
        {
          id: "ring-hashing", t: "Ring, consistent hashing & vnodes", level: "basic",
          tldr: "The partition key is hashed to a token; each node owns ranges of the token ring, so adding a node moves only a slice of data.",
          points: [
            "The **partitioner** hashes the partition key into a **token**. The default `Murmur3Partitioner` produces 64-bit tokens from −2^63 to 2^63−1, arranged as a **ring**.",
            "Each node owns the range of tokens up to its own token. A key belongs to the **first node clockwise** from its token; replicas are the next distinct nodes clockwise (adjusted for racks/DCs).",
            "**Consistent hashing** means adding or removing a node only moves the keys in the affected ranges. With plain `hash % N`, changing N moves most keys.",
            "**Virtual nodes (vnodes)**: each physical node holds many tokens (`num_tokens`). This spreads load evenly, lets a new node stream from many peers at once, and avoids manual token assignment. Default `num_tokens` is **16** since Cassandra 4.0 (it was 256), paired with a smarter token allocation algorithm.",
            "Data is spread **by partition**, not by row. All rows of one partition live on the same replicas, which is why partition key choice matters so much.",
            "DynamoDB does the same idea internally: it hashes the partition key to pick a **physical partition**, and splits partitions automatically as data or traffic grows."
          ],
          code: {
            title: "Consistent hashing with vnodes (simulation)",
            lang: "js",
            src: `const crypto = require('crypto');
// 32-bit token from MD5 (old RandomPartitioner idea; Cassandra now uses Murmur3)
const token = s => crypto.createHash('md5').update(s).digest().readUInt32BE(0);

function buildRing(nodes, vnodes) {
  const ring = [];
  for (const n of nodes)
    for (let v = 0; v < vnodes; v++) ring.push({ t: token(n + '#' + v), node: n });
  return ring.sort((a, b) => a.t - b.t);
}
// Owner = first token clockwise at or after the key's token (wraps around)
function owner(ring, key) {
  const t = token(key);
  return (ring.find(e => e.t >= t) || ring[0]).node;
}

const keys = Array.from({ length: 10000 }, (_, i) => 'user:' + i);
for (const vnodes of [1, 16, 256]) {
  const before = buildRing(['A', 'B', 'C'], vnodes);
  const after = buildRing(['A', 'B', 'C', 'D'], vnodes);
  let moved = 0;
  const load = { A: 0, B: 0, C: 0, D: 0 };
  for (const k of keys) {
    const o = owner(after, k);
    load[o]++;
    if (owner(before, k) !== o) moved++;
  }
  console.log(\`vnodes=\${vnodes} moved=\${moved}\`, load);
}
let modMoved = 0;
for (const k of keys) if (token(k) % 3 !== token(k) % 4) modMoved++;
console.log('hash % N moved =', modMoved);`,
            out: `vnodes=1 moved=5490 { A: 309, B: 124, C: 4077, D: 5490 }
vnodes=16 moved=3091 { A: 1808, B: 3196, C: 1905, D: 3091 }
vnodes=256 moved=2239 { A: 2718, B: 2362, C: 2681, D: 2239 }
hash % N moved = 7391`
          },
          tips: [
            "With **one token per node**, load is badly skewed (see vnodes=1 above). More vnodes even it out; the ideal move when going from 3 to 4 nodes is 25%.",
            "Many vnodes (256) make repair and availability worse because each node shares ranges with almost every other node. That is why the default dropped to 16."
          ],
          qa: [
            ["What is consistent hashing and why does Cassandra use it?", "**Consistent hashing** maps both keys and nodes onto the same hash ring. A key belongs to the next node clockwise. When a node joins or leaves, only the keys in its neighbouring ranges move, instead of almost all keys as with `hash % N`.\nThat makes scaling out and replacing nodes cheap, which is essential for a cluster that grows online."],
            ["What are vnodes and what problem do they solve?", "**Vnodes** give each physical node many small token ranges instead of one big one. Benefits: **even data spread** without manual token planning, a joining or rebuilding node **streams from many peers in parallel**, and heterogeneous hardware can take more tokens.\nThe trade-off: too many vnodes hurt repair and availability, so Cassandra 4.0+ defaults to `num_tokens: 16` with a token allocation algorithm."],
            ["What is a token and which partitioner is the default?", "A **token** is the hash of the partition key and decides which node owns the partition. The default is `Murmur3Partitioner` (64-bit tokens). `RandomPartitioner` (MD5) is legacy, and `ByteOrderedPartitioner` keeps keys ordered but causes hot spots, so it is discouraged."]
          ],
          hood: {
            impl: "Tokens sit on a ring; a key goes to the first node clockwise, and RF−1 more distinct nodes clockwise hold replicas.",
            diagram: `          0 ── A(10) ── B(40) ──┐
          │                     ▼ ◄── token("alice") = 42
        D(90)                 C(60)
          │                     │     RF = 3, walk clockwise:
          └─────── E(75) ───────┘     primary  = C (first token ≥ 42)
                                      replicas = E, then D`,
            points: [
              "With NetworkTopologyStrategy, the walk clockwise **skips nodes on the same rack** until replicas span racks.",
              "The client driver is usually **token-aware**: it hashes the key itself and sends the request straight to a replica, saving a network hop."
            ]
          }
        },
        {
          id: "replication", t: "Replication, gossip, snitch & coordinator", level: "basic",
          tldr: "RF copies per data center, placed by the replication strategy and snitch; any node can coordinate a request.",
          points: [
            "**Replication factor (RF)** is set per keyspace and per DC. RF 3 is the usual production choice: it survives one replica down at QUORUM.",
            "**SimpleStrategy** places replicas on the next nodes clockwise and ignores racks and DCs; use it only for single-DC test clusters. **NetworkTopologyStrategy** sets RF per DC and spreads replicas across racks.",
            "The **snitch** tells each node which rack and DC every node is in. `GossipingPropertyFileSnitch` (each node reads its own rack/DC from a file and gossips it) is the common production choice; cloud-specific snitches exist for AWS, GCP and Azure.",
            "**Gossip** is a peer-to-peer protocol: every second each node exchanges state with up to three others. It spreads membership, liveness, schema versions and load. The **phi accrual failure detector** turns heartbeat gaps into an up/down suspicion level.",
            "**Seed nodes** are just contact points for new nodes to join gossip. They are not masters, and there is **no single point of failure**.",
            "The **coordinator** is whichever node the client talked to. It finds the replicas for the token, sends them the request, waits for the number of responses required by the consistency level, and replies."
          ],
          code: {
            title: "Keyspace with per-DC replication (CQL)",
            lang: "sql",
            src: `-- Production: 3 copies in each data center, spread across racks
CREATE KEYSPACE shop
  WITH replication = {
    'class': 'NetworkTopologyStrategy',
    'eu-west': 3,
    'us-east': 3
  };

-- Dev only: ignores racks and DCs
CREATE KEYSPACE scratch
  WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};

-- After changing RF, stream data to the new replicas
-- $ nodetool repair --full shop`
          },
          tips: [
            "Changing RF does **not** move data by itself. Run a full repair afterwards, or reads at higher consistency may miss data.",
            "Keep **racks = AZs** in the cloud so that an AZ outage takes out at most one replica of each partition."
          ],
          qa: [
            ["Difference between SimpleStrategy and NetworkTopologyStrategy?", "**SimpleStrategy** has one RF for the whole cluster and places replicas on the next nodes clockwise, with no idea of racks or DCs. **NetworkTopologyStrategy** takes an RF per data center and places replicas on different racks, using the snitch.\nAlways use NetworkTopologyStrategy in production, even with one DC, so you can add a DC later."],
            ["What does the snitch do?", "The **snitch** maps each node to a **rack and data center**. Replication uses it to spread copies across failure domains, and the coordinator uses it (with the dynamic snitch, which tracks latency) to route reads to the closest or fastest replicas."],
            ["How does gossip work and what are seed nodes?", "**Gossip** is an epidemic protocol: each node periodically swaps versioned state (status, load, schema, tokens) with a few random peers, so information reaches the whole cluster quickly without a central server.\n**Seed nodes** are bootstrap contact points that help new nodes find the cluster. They have no special role in serving data."]
          ]
        }
      ]
    },
    {
      g: "Cassandra storage engine",
      items: [
        {
          id: "write-path", t: "Write path: commit log, memtable, SSTables", level: "mid",
          tldr: "Append to the commit log, update the memtable, ack; later flush to immutable SSTables. No read-before-write.",
          points: [
            "Each replica first **appends** the mutation to the **commit log** on disk for crash recovery. Sequential appends are cheap.",
            "Then it writes into the **memtable**, an in-memory sorted structure per table. Cassandra 5.0 adds a **trie memtable** that uses less memory and GC.",
            "The replica acks the coordinator. The write is now durable (subject to the `commitlog_sync` setting, `periodic` by default) and readable.",
            "When a memtable is full or old, it is **flushed** to a new **SSTable** (Sorted String Table): an immutable file set with data, partition index, bloom filter, compression info and statistics. The matching commit log segments are then freed.",
            "Because SSTables are immutable, **updates and deletes are just newer writes** (with timestamps or tombstones). There is no read-before-write, so an `INSERT` and an `UPDATE` are both **upserts**.",
            "Many SSTables pile up over time, so background **compaction** merges them, keeps the newest version of each cell and drops expired tombstones."
          ],
          tips: [
            "Put the commit log on a different disk from data files (or use fast SSDs) so its sequential writes are not disturbed by compaction I/O.",
            "Because writes are blind upserts, `INSERT` will silently overwrite an existing row. Use `IF NOT EXISTS` (a lightweight transaction) when you really need insert-only semantics."
          ],
          qa: [
            ["Walk me through Cassandra's write path.", "Client → **coordinator** → each replica. On each replica: append to the **commit log**, write to the **memtable**, ack. The coordinator replies once enough replicas ack for the consistency level.\nLater the memtable is **flushed** to an immutable **SSTable**, and **compaction** merges SSTables in the background."],
            ["Why are Cassandra writes so fast?", "Writes are **sequential appends** to the commit log plus an **in-memory** memtable update. There is no read-before-write, no in-place update and no locking of on-disk pages. Disk writes happen later in big sequential flushes. This is the **LSM-tree** design."],
            ["What is the difference between INSERT and UPDATE in Cassandra?", "Almost none: both are **upserts**. `INSERT` creates the row if missing and overwrites columns if present; `UPDATE` does the same. One detail: `INSERT` also writes a row marker (so the row exists even if all regular columns are null), and only `UPDATE` can do counter increments or collection appends."]
          ],
          hood: {
            impl: "Cassandra is an LSM tree: fast in-memory writes, periodic sorted flushes, and background merges.",
            diagram: `  write ──► ┌──────────────┐   1. append (durability)
            │ commit log   │◄──────────────────┐
            └──────────────┘                   │
            ┌──────────────┐   2. insert       │
            │  memtable    │◄─────────────── mutation
            │ (sorted, RAM)│
            └──────┬───────┘   3. ack client
                   │ flush when full
                   ▼
   ┌──────────┐ ┌──────────┐ ┌──────────┐
   │ SSTable1 │ │ SSTable2 │ │ SSTable3 │   immutable files
   └────┬─────┘ └────┬─────┘ └────┬─────┘
        └────────────┼────────────┘
                     ▼ compaction (merge, drop old)
               ┌───────────────┐
               │  SSTable 4    │
               └───────────────┘`,
            points: [
              "On restart, Cassandra **replays the commit log** into memtables to recover writes that were never flushed.",
              "Flushing frees commit log segments, which bounds replay time."
            ]
          }
        },
        {
          id: "compaction", t: "Compaction strategies: STCS, LCS, TWCS, UCS", level: "adv",
          tldr: "Compaction merges SSTables; the strategy trades write amplification against read amplification and disk space.",
          points: [
            "Compaction merges SSTables, keeps only the **newest version** of each cell (by timestamp), removes data shadowed by tombstones and drops tombstones older than `gc_grace_seconds`.",
            "**STCS (Size-Tiered)**: merges SSTables of similar size. Low write amplification, good for write-heavy loads. Downsides: a partition can be spread over many SSTables (slower reads), and a big compaction may temporarily need lots of free disk.",
            "**LCS (Leveled)**: SSTables are organised in levels of small, non-overlapping files; each level is about 10× bigger. Most reads touch one SSTable. Higher write amplification, so best for **read-heavy, update-heavy** tables.",
            "**TWCS (Time-Window)**: groups SSTables by write time window (for example 1 day) and never mixes windows. Ideal for **time series with TTL**: whole old SSTables expire and are dropped cheaply. Avoid out-of-order writes and explicit deletes.",
            "**UCS (Unified Compaction Strategy)**, new in **Cassandra 5.0**, uses a density-based sharded design with a tunable scaling parameter, so one strategy can behave like STCS (tiered) or LCS (leveled) and can be retuned without rewriting data. It is the recommended choice for new tables.",
            "Watch `nodetool compactionstats` for pending compactions. A growing backlog means reads touch more SSTables and latency rises."
          ],
          table: {
            title: "Choosing a strategy",
            head: ["Strategy", "Best for", "Read cost", "Write amplification", "Watch out"],
            rows: [
              ["STCS", "Write-heavy, few updates", "Higher (many SSTables)", "Low", "Needs free disk for big merges"],
              ["LCS", "Read-heavy, frequent updates", "Low (≈1 SSTable/read)", "High", "Heavy I/O on write-heavy tables"],
              ["TWCS", "Time series with TTL", "Low for recent windows", "Low", "Out-of-order writes, manual deletes"],
              ["UCS (5.0)", "General purpose, tunable", "Tunable", "Tunable", "Newer; learn its scaling parameter"]
            ]
          },
          code: {
            title: "Setting compaction per table (CQL)",
            lang: "sql",
            src: `-- Time series: one SSTable window per day, rows expire after 30 days
CREATE TABLE metrics.cpu (
  host text, day date, ts timestamp, value double,
  PRIMARY KEY ((host, day), ts)
) WITH CLUSTERING ORDER BY (ts DESC)
  AND default_time_to_live = 2592000
  AND compaction = {'class': 'TimeWindowCompactionStrategy',
                    'compaction_window_unit': 'DAYS',
                    'compaction_window_size': 1};

-- Read-heavy profile table
ALTER TABLE shop.users
  WITH compaction = {'class': 'LeveledCompactionStrategy'};

-- Cassandra 5.0+: unified strategy
ALTER TABLE shop.orders
  WITH compaction = {'class': 'UnifiedCompactionStrategy'};`
          },
          tips: [
            "Read amplification, write amplification and space amplification cannot all be minimal at once. Name the trade-off when you pick a strategy.",
            "With TWCS, a single row updated across many days ends up in many windows, which defeats the strategy."
          ],
          qa: [
            ["Why does Cassandra need compaction?", "SSTables are **immutable**, so updates and deletes create new versions in new files. Without merging, reads would check more and more files and disk would fill with old versions and tombstones.\n**Compaction** merges SSTables, keeps the newest cell values, purges eligible tombstones and reduces the number of files per read."],
            ["STCS vs LCS: when do you choose each?", "**STCS** for write-heavy, insert-mostly tables: it rewrites data fewer times but a partition may be spread across many SSTables. **LCS** for read-heavy or frequently updated tables: data is kept in non-overlapping levels so a read usually touches one SSTable, at the cost of much more compaction I/O."],
            ["Why is TWCS a good fit for time-series data?", "**TWCS** compacts only within a time window, so each window ends up as one SSTable. With a **TTL**, a whole old SSTable expires together and is simply dropped, without merging tombstones. It works best when data is written in time order and never updated or deleted manually."],
            ["What is UCS in Cassandra 5.0?", "The **Unified Compaction Strategy** is a single, configurable strategy that can act tiered (like STCS) or leveled (like LCS) via a scaling parameter, and splits work into shards for parallel compaction. It aims to replace choosing between STCS and LCS and lets you change the behaviour without a major rewrite."]
          ]
        },
        {
          id: "read-path", t: "Read path: bloom filters, indexes & caches", level: "mid",
          tldr: "Check memtable and the SSTables that might hold the partition, then merge cells by timestamp.",
          points: [
            "The coordinator sends a **full data read** to the closest replica and **digest reads** (hashes) to the others needed for the consistency level. If digests disagree, it fetches full data and runs **read repair**.",
            "On each replica: check the **row cache** (off by default), then the **memtable**, then each SSTable whose **bloom filter** says the partition might be there.",
            "A **bloom filter** is a small in-memory bit array per SSTable. It can say \"definitely not here\" or \"maybe here\" (false positives, never false negatives). Tune with `bloom_filter_fp_chance` (default 0.01; LCS tables default to 0.1).",
            "For SSTables that pass: the **key cache** (on by default) or the **partition index** finds the partition's byte offset; **compression offsets** map it to the compressed chunk. Cassandra 5.0's **trie-indexed SSTables (BTI format)** make this lookup faster and smaller.",
            "Rows from all sources are **merged by write timestamp** (last write wins per cell), tombstones hide older data, and the result goes back to the coordinator.",
            "Reads are more expensive than writes. Keep the number of SSTables per read low (compaction) and keep partitions small."
          ],
          code: {
            title: "Bloom filter: no false negatives, ~1% false positives",
            lang: "py",
            src: `import hashlib

class BloomFilter:
    def __init__(self, m_bits, k_hashes):
        self.m, self.k, self.bits = m_bits, k_hashes, 0

    def _positions(self, key):
        for i in range(self.k):
            h = hashlib.sha256(f"{i}:{key}".encode()).digest()
            yield int.from_bytes(h[:8], "big") % self.m

    def add(self, key):
        for p in self._positions(key):
            self.bits |= 1 << p

    def might_contain(self, key):
        return all(self.bits >> p & 1 for p in self._positions(key))

# One filter per SSTable: "is partition key X possibly in this file?"
sstable = BloomFilter(m_bits=10_000, k_hashes=7)
for i in range(1000):
    sstable.add(f"user:{i}")

print("user:42 ->", sstable.might_contain("user:42"))       # always True
print("false negatives:", sum(not sstable.might_contain(f"user:{i}") for i in range(1000)))
fp = sum(sstable.might_contain(f"ghost:{i}") for i in range(10_000))
print(f"false positive rate: {fp / 10_000:.2%}")             # ~1% at 10 bits/key`,
            out: `user:42 -> True
false negatives: 0
false positive rate: 0.95%`
          },
          tips: [
            "Bloom filters only help **partition-key lookups**. A range scan over many partitions cannot use them.",
            "The row cache stores whole partitions and is rarely worth it; prefer the key cache plus OS page cache."
          ],
          qa: [
            ["Walk me through Cassandra's read path.", "Coordinator sends a data read to one replica and **digest reads** to others. Each replica checks the row cache, the **memtable**, then for each SSTable the **bloom filter** → key cache or **partition index** → compression offsets → data. Cells are merged by **timestamp** and tombstones applied.\nIf digests mismatch, the coordinator reconciles and performs **read repair**."],
            ["What is a bloom filter and why does Cassandra use it?", "A **bloom filter** is a compact probabilistic set. It answers \"definitely not present\" or \"maybe present\". Cassandra keeps one per SSTable in memory so a read can **skip SSTables** that cannot contain the partition, avoiding disk seeks. False positives only cost an extra lookup; false negatives never happen."],
            ["Why are reads slower than writes in Cassandra?", "A write is one append plus a memory update. A read may have to **look in the memtable and several SSTables**, then merge versions and skip tombstones, and at higher consistency levels it waits for several replicas. Compaction, small partitions and good bloom filters keep it fast."]
          ],
          hood: {
            impl: "Each SSTable lookup is a cascade of cheap in-memory checks before any disk read.",
            diagram: `read(pk) ─► row cache? ──hit──► return
              │ miss
              ▼
           memtable ──────────────────────────┐
              │                               │
   for each SSTable (newest first):           │
   ┌──────────────┐  no   skip                │
   │ bloom filter │──────► next SSTable       │
   └──────┬───────┘                           │
          │ maybe                             │
   ┌──────▼───────┐  ┌──────────────┐         │
   │ key cache /  │─►│ compression  │─► data ─┤
   │ partition idx│  │ offsets      │         │
   └──────────────┘  └──────────────┘         ▼
                                 merge by timestamp,
                                 apply tombstones`,
            points: [
              "SSTable statistics (min/max timestamps, clustering bounds) let Cassandra skip more files for some queries.",
              "A partition spread over 10 SSTables costs roughly 10 lookups; that is why compaction matters for reads."
            ]
          }
        }
      ]
    },
    {
      g: "Consistency & repair",
      items: [
        {
          id: "tunable-consistency", t: "Tunable consistency & R + W > N", level: "basic",
          tldr: "Choose per request how many replicas must answer; overlapping read and write sets give strong consistency.",
          points: [
            "The **consistency level (CL)** says how many replicas must acknowledge a write or answer a read before the coordinator replies. Writes are still sent to **all** replicas.",
            "Common levels: `ONE`, `TWO`, `THREE`, `QUORUM` (majority of all replicas across DCs), `LOCAL_QUORUM` (majority in the coordinator's DC), `EACH_QUORUM` (majority in every DC, writes), `ALL`, `LOCAL_ONE`, and `ANY` (writes only; a hint is enough).",
            "**Quorum** = `floor(RF / 2) + 1`. With RF 3, quorum is 2.",
            "If **R + W > RF**, every read set overlaps every write set, so a read sees the latest acknowledged write. `QUORUM`/`QUORUM` is the classic choice. `ONE`/`ONE` is fastest but eventually consistent.",
            "Use **`LOCAL_QUORUM`** for multi-DC apps: strong within the local DC without paying cross-DC latency. Plain `QUORUM` across DCs needs replicas in more than one DC.",
            "Availability trade-off: higher CL means fewer node failures tolerated. `ALL` fails if any replica is down.",
            "Serial levels `SERIAL` / `LOCAL_SERIAL` are used for the Paxos phase of lightweight transactions."
          ],
          table: {
            title: "RF = 3",
            head: ["Write CL", "Read CL", "R + W", "Result", "Down replicas tolerated"],
            rows: [
              ["ONE", "ONE", "2", "Eventual", "2 (for both)"],
              ["QUORUM", "QUORUM", "4", "Strong", "1"],
              ["ONE", "ALL", "4", "Strong (slow reads)", "Reads: 0"],
              ["ALL", "ONE", "4", "Strong (fragile writes)", "Writes: 0"],
              ["LOCAL_QUORUM", "LOCAL_QUORUM", "4 per DC", "Strong within DC", "1 per DC"]
            ]
          },
          code: {
            title: "Quorum math (simulation)",
            lang: "js",
            src: `const quorum = rf => Math.floor(rf / 2) + 1;
const levels = { ONE: () => 1, QUORUM: quorum, ALL: rf => rf };
const N = 3;
for (const [w, fw] of Object.entries(levels))
  for (const [r, fr] of Object.entries(levels)) {
    const W = fw(N), R = fr(N);
    if (w === r || w === 'ONE' || r === 'ONE')
      console.log(\`W=\${w.padEnd(6)} R=\${r.padEnd(6)} \${W}+\${R}=\${W + R} > \${N}? \${W + R > N ? 'strong' : 'eventual'}\`);
  }
// LOCAL_QUORUM with RF 3 in each of 2 DCs
console.log('LOCAL_QUORUM (RF 3 per DC):', quorum(3), 'replicas in the local DC');
console.log('QUORUM across 2 DCs (RF 6 total):', quorum(6), 'replicas, so it must cross DCs');
// Node failures a level can tolerate
for (const rf of [3, 5]) console.log(\`RF=\${rf}: QUORUM survives \${rf - quorum(rf)} down replica(s)\`);`,
            out: `W=ONE    R=ONE    1+1=2 > 3? eventual
W=ONE    R=QUORUM 1+2=3 > 3? eventual
W=ONE    R=ALL    1+3=4 > 3? strong
W=QUORUM R=ONE    2+1=3 > 3? eventual
W=QUORUM R=QUORUM 2+2=4 > 3? strong
W=ALL    R=ONE    3+1=4 > 3? strong
W=ALL    R=ALL    3+3=6 > 3? strong
LOCAL_QUORUM (RF 3 per DC): 2 replicas in the local DC
QUORUM across 2 DCs (RF 6 total): 4 replicas, so it must cross DCs
RF=3: QUORUM survives 1 down replica(s)
RF=5: QUORUM survives 2 down replica(s)`
          },
          tips: [
            "RF 2 is a trap: QUORUM is 2, so one node down blocks QUORUM. Use RF 3.",
            "A failed write at QUORUM is **not rolled back**. It may have reached some replicas and can show up later. Make writes idempotent and retry.",
            "Clock skew matters: last-write-wins uses client or coordinator timestamps, so keep NTP healthy."
          ],
          qa: [
            ["Explain R + W > N.", "N is the replication factor, W the replicas that must ack a write, R the replicas that must answer a read. If **R + W > N**, any read set and any successful write set **share at least one replica**, so the read sees the latest write (the newest timestamp wins in the merge). With N = 3, QUORUM writes (2) + QUORUM reads (2) = 4 > 3."],
            ["QUORUM vs LOCAL_QUORUM?", "**QUORUM** needs a majority of **all** replicas across all DCs, so with two DCs it waits on remote replicas and fails if a DC is cut off. **LOCAL_QUORUM** needs a majority only in the coordinator's DC: low latency and resilient to a remote DC outage, but consistency across DCs is eventual."],
            ["A client wrote at ONE and immediately read at ONE but got old data. Why?", "With RF 3, W = 1 and R = 1 gives **R + W = 2, not > 3**. The read may hit a replica that has not received the write yet. Fix: write and read at QUORUM (or LOCAL_QUORUM), or read at ALL if writes must stay at ONE."],
            ["Does a QUORUM write that times out mean the write failed?", "No. A **timeout is not a rollback**. The write may have been applied on one replica and will spread via hints, read repair or repair. The client must treat it as unknown and **retry idempotently**, or use a lightweight transaction if it needs certainty."]
          ]
        },
        {
          id: "repair", t: "Hinted handoff, read repair & anti-entropy", level: "mid",
          tldr: "Three layers keep replicas in sync: hints for short outages, read repair on reads, and full repair with Merkle trees.",
          points: [
            "**Hinted handoff**: if a replica is down during a write, the coordinator stores a **hint** and replays it when the node returns. Hints are kept only for `max_hint_window` (default **3 hours**); a longer outage needs repair.",
            "Hints help availability, but a hint does **not count** towards the consistency level (except with `ANY`).",
            "**Read repair**: when a read at CL > ONE sees replicas disagree, the coordinator writes the newest data to the stale replicas **before** answering (blocking read repair). The old background `read_repair_chance` option was removed in Cassandra 4.0.",
            "**Anti-entropy repair** (`nodetool repair`) compares replicas with **Merkle trees** (hash trees over token ranges) and streams only the ranges that differ.",
            "**Incremental repair** only repairs data written since the last repair (SSTables are marked repaired). **Full repair** checks everything. Use `-pr` (primary range) to avoid repairing the same range on every replica.",
            "Rule: repair every node at least once every **`gc_grace_seconds`** (default 10 days), or deleted data can come back. Tools like **Cassandra Reaper** schedule this."
          ],
          table: {
            title: "Which mechanism fixes what",
            head: ["Mechanism", "Trigger", "Fixes", "Limit"],
            rows: [
              ["Hinted handoff", "Write while a replica is down", "Short outages", "Only within `max_hint_window` (3h)"],
              ["Read repair", "Read sees mismatching replicas", "Data that is actually read", "Never-read data stays stale"],
              ["Anti-entropy repair", "Operator or scheduler (nodetool, Reaper)", "Everything", "Expensive I/O and network"]
            ]
          },
          tips: [
            "Hints are best effort. If the coordinator also dies, or the outage exceeds the window, only repair will fix the replica.",
            "Read repair only runs when reads use more than one replica, so `ONE` reads do not trigger it."
          ],
          qa: [
            ["What is hinted handoff?", "When a replica is down, the coordinator **stores the missed write as a hint** locally and replays it once gossip says the node is back. It keeps replicas closer to in-sync after short outages. Hints expire after `max_hint_window` (3 hours by default), so longer outages need repair."],
            ["What is read repair?", "**Read repair** fixes inconsistencies found during a read. The coordinator compares digests from the replicas it queried; if they differ it fetches full data, merges by timestamp, **writes the winning version back** to the stale replicas and then returns the result. Since 4.0 this is blocking repair only for the replicas involved in the read."],
            ["How does anti-entropy repair use Merkle trees?", "Each replica builds a **Merkle tree**: leaves are hashes of small token ranges, parents are hashes of their children. Replicas compare trees top-down; matching hashes mean the subtree is identical, so only mismatched leaf ranges are streamed. This finds differences without sending all the data."],
            ["A node was down for 2 days. What do you do when it comes back?", "Hints only cover 3 hours, so the node is missing writes. Bring it up and run **`nodetool repair`** on it (full or incremental) before relying on it for low-CL reads. If it was down longer than `gc_grace_seconds`, **do not just restart it**: replace or wipe and rebuild it, otherwise it can resurrect deleted data."]
          ],
          hood: {
            impl: "Merkle trees let two replicas find differing ranges by comparing a few hashes instead of all rows.",
            diagram: `  Replica A                     Replica B
     H(root)a  ≠  H(root)b    → go down
     ┌──┴──┐                     ┌──┴──┐
    H1    H2                    H1    H2'     H1 equal, skip
   ┌┴┐   ┌┴┐                   ┌┴┐   ┌┴┐
  r1 r2 r3 r4                 r1 r2 r3 r4'   only r4 differs

  ► stream token range r4 between A and B`,
            points: [
              "Building a Merkle tree requires a **validation compaction** that reads all data in the range, which is why repair is I/O heavy.",
              "Tree resolution is limited, so one bad row can cause a whole leaf range to be streamed (overstreaming)."
            ]
          }
        },
        {
          id: "tombstones", t: "Tombstones, TTL & gc_grace_seconds", level: "adv",
          tldr: "Deletes are written as markers; they must outlive repair or deleted data can resurrect, and too many slow reads.",
          points: [
            "A delete writes a **tombstone**: a marker with a timestamp that hides older data. It cannot delete data in place because SSTables are immutable and other replicas must learn about the delete.",
            "Tombstone kinds: cell, row, **range** (delete a slice of clustering keys), **partition**, and **TTL** expiry. Setting a column to `null` also writes a tombstone.",
            "Compaction can drop a tombstone only after **`gc_grace_seconds`** (default 864000 = **10 days**) and only when it no longer shadows data in other SSTables.",
            "**Zombie data**: if a replica missed the delete and the tombstone is purged elsewhere before repair, the old value on that replica wins during repair and **comes back**. Hence repair within gc_grace.",
            "Reads must scan tombstones. Defaults: **warn at 1,000** and **fail at 100,000** tombstones per query (`tombstone_warn_threshold`, `tombstone_failure_threshold`).",
            "Common causes: queue-like tables (insert then delete), inserting `null` values from drivers, frequent collection overwrites, and range deletes inside huge partitions."
          ],
          code: {
            title: "Ways to create tombstones (CQL)",
            lang: "sql",
            src: `-- Expires automatically: becomes a tombstone after 1 day
INSERT INTO sessions (id, user_id) VALUES (uuid(), 42) USING TTL 86400;

-- Explicit deletes
DELETE FROM orders WHERE customer_id = 42 AND order_ts = '2026-01-01';   -- row
DELETE FROM orders WHERE customer_id = 42 AND order_ts < '2025-01-01';   -- range
DELETE FROM orders WHERE customer_id = 42;                               -- partition

-- Hidden tombstone: writing null deletes the cell
INSERT INTO users (id, email, phone) VALUES (7, 'a@b.com', null);

-- Lower grace only if repair reliably runs more often than this
ALTER TABLE sessions WITH gc_grace_seconds = 86400;`
          },
          tips: [
            "Use **unset** values (prepared statements that skip the column) instead of binding `null`.",
            "Do not model a **queue** in Cassandra. Reading the head of a queue scans all the tombstones of consumed items.",
            "Setting `gc_grace_seconds = 0` is only safe for tables that never delete across replicas (for example RF 1) or that rely purely on TTL with TWCS and no repair needs; know the risk."
          ],
          qa: [
            ["What is a tombstone in Cassandra?", "A **tombstone** is a deletion marker written like a normal write, with a timestamp. During reads it hides older values; during compaction, once older than `gc_grace_seconds`, it is purged along with the data it shadows. It exists because SSTables are immutable and deletes must replicate to all replicas."],
            ["What is gc_grace_seconds and why does it matter?", "It is how long a tombstone must be kept before compaction may remove it (default **10 days**). It gives repair time to spread the delete to every replica. If a replica misses the delete and repair does not run within that window, the old value can **resurrect** (zombie data)."],
            ["A query started failing with TombstoneOverwhelmingException. How do you fix it?", "The query scanned more than the **failure threshold** (100,000) tombstones. Short term: narrow the query or page smaller slices. Real fix: change the **data model** so reads do not scan deleted data, for example time-bucket partitions so old buckets are never read, use TWCS with TTL to drop whole SSTables, stop writing `null`s, and make sure compaction and repair keep up."]
          ]
        },
        {
          id: "lwt", t: "Lightweight transactions, batches & Accord", level: "adv",
          tldr: "LWTs give compare-and-set on one partition via Paxos; batches give atomicity, not isolation; Accord brings ACID in 6.0.",
          points: [
            "A **lightweight transaction (LWT)** is a conditional write: `INSERT ... IF NOT EXISTS`, `UPDATE ... IF balance = 100`. It returns an `[applied]` column.",
            "LWTs use **Paxos** among the replicas of one partition: prepare/promise, read, propose/accept, commit. That is about **4 round trips**, so use them sparingly (unique usernames, leader election, idempotency keys).",
            "The Paxos phase uses `SERIAL` or `LOCAL_SERIAL`; the commit phase uses the normal CL. Cassandra **4.1** added **Paxos v2** (`paxos_variant: v2`) which cuts round trips and improves performance.",
            "LWTs are **linearizable for a single partition**. Mixing LWT and non-LWT writes on the same data breaks the guarantee.",
            "**Logged BATCH**: guarantees all statements **eventually** apply (batchlog), but gives **no isolation** and is slower. Use it to keep denormalized tables in sync, not for bulk loading. **Unlogged batch** to a **single partition** is applied as one mutation and is efficient.",
            "**Accord** (CEP-15) brings general-purpose **multi-partition ACID transactions** (`BEGIN TRANSACTION ... COMMIT TRANSACTION`). It is part of **Cassandra 6.0**, not 5.0 (5.0 shipped SAI, vector search, UCS, trie memtables/SSTables and JDK 17)."
          ],
          code: {
            title: "LWT and batch examples (CQL)",
            lang: "sql",
            src: `-- Claim a username only if nobody has it
INSERT INTO usernames (name, user_id) VALUES ('jeet', 42) IF NOT EXISTS;
--  [applied] | name | user_id
--  False     | jeet | 17        <- returned when someone already owns it

-- Optimistic concurrency with a version column
UPDATE accounts SET balance = 70, version = 6
 WHERE id = 42 IF version = 5;

-- Keep two denormalized tables in sync (atomic, not isolated)
BEGIN BATCH
  INSERT INTO videos_by_user (user_id, video_id, title) VALUES (42, 9, 'Intro');
  INSERT INTO videos_by_tag  (tag, video_id, title)     VALUES ('db', 9, 'Intro');
APPLY BATCH;`
          },
          tips: [
            "Do not use a multi-partition logged batch as a **bulk-load** optimisation; it puts load on the coordinator. Use async individual writes instead.",
            "LWT contention on a hot key causes timeouts and retries; design so few clients race for the same partition."
          ],
          qa: [
            ["What is a lightweight transaction in Cassandra?", "A **conditional write** (`IF NOT EXISTS`, `IF col = value`) that is **linearizable** for one partition. Cassandra runs a **Paxos** round among the partition's replicas so only one competing proposal wins. It costs several round trips, so it is used for rare uniqueness or compare-and-set cases."],
            ["Does a Cassandra BATCH give you a transaction?", "Not a full one. A **logged batch** guarantees that if any statement applies, all will eventually apply (via the batchlog), so it gives **atomicity** but **no isolation**: other clients can see partial results. There is no rollback. Only a **single-partition** batch is applied as one isolated mutation."],
            ["Does Cassandra 5.0 support ACID transactions via Accord?", "No. **Accord** (CEP-15), the leaderless protocol for multi-partition ACID transactions, lands in **Cassandra 6.0**. In 5.0 your options are still single-partition **LWTs** (Paxos, with the faster Paxos v2 from 4.1) and logged batches."]
          ]
        }
      ]
    },
    {
      g: "Cassandra data modelling",
      items: [
        {
          id: "query-first-modeling", t: "Query-first modelling: partition & clustering keys", level: "basic",
          tldr: "Design one table per query; the partition key decides where data lives, the clustering key decides order inside it.",
          points: [
            "Start from the **access patterns** (the queries the app runs), not from entities. Each query should be served by **one partition read** of one table.",
            "**Primary key** = partition key + clustering columns. `PRIMARY KEY ((a, b), c, d)`: `(a, b)` is a **composite partition key**; `c, d` are clustering columns.",
            "**Partition key**: hashed to pick replicas; queries must give it with `=` (or `IN`). **Clustering columns**: sort rows inside the partition, allow range filters (`>`, `<`) and ordering, in declared order only.",
            "**Denormalize**: the same data is written to several tables, one per query (`videos_by_user`, `videos_by_tag`). Disk is cheap; cross-node joins are not.",
            "Clustering order is fixed at table creation (`WITH CLUSTERING ORDER BY (ts DESC)`), so pick the order your query needs, for example newest first.",
            "Columns outside the primary key cannot be filtered efficiently. Add a table, a materialized view (experimental) or an **SAI index** (5.0) instead."
          ],
          code: {
            title: "One table per query (CQL)",
            lang: "sql",
            src: `-- Q1: latest orders of a customer
CREATE TABLE orders_by_customer (
  customer_id uuid,
  order_ts    timestamp,
  order_id    uuid,
  total       decimal,
  status      text,
  PRIMARY KEY ((customer_id), order_ts, order_id)
) WITH CLUSTERING ORDER BY (order_ts DESC, order_id ASC);

SELECT * FROM orders_by_customer
 WHERE customer_id = 1b4e28ba-2fa1-11d2-883f-0016d3cca427
   AND order_ts >= '2026-11-01'
 LIMIT 20;

-- Q2: orders by status per day (same data, different key)
CREATE TABLE orders_by_status (
  status   text,
  day      date,
  order_ts timestamp,
  order_id uuid,
  customer_id uuid,
  PRIMARY KEY ((status, day), order_ts, order_id)
);`
          },
          tips: [
            "You cannot filter on a clustering column while skipping an earlier one (for example filter on `order_id` without `order_ts`).",
            "Add a unique column (like `order_id`) to the clustering key so two rows with the same timestamp do not overwrite each other."
          ],
          qa: [
            ["Difference between partition key and clustering key?", "The **partition key** is hashed to decide **which nodes** store the data and groups rows into a partition; you must supply it with equality to query efficiently. **Clustering columns** decide the **sort order of rows inside** the partition and allow range queries and ordering on them."],
            ["What does query-first (query-driven) data modelling mean?", "You list the application's **queries first**, then design **one table per query** so each is answered by reading a single partition in order. Data is **denormalized** and duplicated across tables. This is the opposite of relational modelling, where you normalize entities and join at read time."],
            ["What is the difference between PRIMARY KEY (a, b, c) and PRIMARY KEY ((a, b), c)?", "In `(a, b, c)` only **a** is the partition key and b, c are clustering columns, so all rows with the same a live in one partition. In `((a, b), c)` the **composite partition key** is (a, b): rows are spread by both, giving smaller partitions, but every query must provide both a and b."],
            ["How do you model a messaging app's 'latest messages in a conversation' query?", "Table `messages_by_conversation` with `PRIMARY KEY ((conversation_id, month), sent_at, message_id)` and `CLUSTERING ORDER BY (sent_at DESC)`. A read is one partition slice with `LIMIT`. The **month bucket** keeps partitions bounded for very active chats; the app reads the previous bucket when it needs older messages."]
          ]
        },
        {
          id: "partition-design", t: "Hot partitions, partition size & bucketing", level: "mid",
          tldr: "Spread load across many partitions and keep each one bounded in size and traffic.",
          points: [
            "A **hot partition** gets far more traffic than others (a celebrity user, today's date as key, a status flag). Its replicas saturate while the rest of the cluster idles.",
            "A **large partition** (hundreds of MB, millions of rows) slows reads, compaction and repair, and stresses the heap. Keep partitions well **under ~100 MB** and ideally far smaller; Cassandra logs a warning for large partitions during compaction.",
            "**Bucketing**: add a time component (`day`, `month`) or a **shard number** (`hash(id) % N`) to the partition key to bound size and spread writes. Readers query all buckets they need.",
            "Choose **high-cardinality** partition keys (user id, device id). Low-cardinality keys like `country` or `gender` create a few giant partitions.",
            "Estimate size: rows per partition × row size. Plan for growth over the data's lifetime, not today's volume.",
            "Find problems with `nodetool tablehistograms`, `nodetool tablestats`, and the 5.0 `sstablepartitions` tool."
          ],
          code: {
            title: "Bucketing a hot partition key (simulation)",
            lang: "py",
            src: `import hashlib
from collections import Counter

NODES = ["n1", "n2", "n3", "n4", "n5", "n6"]

def node_for(partition_key):
    token = int.from_bytes(hashlib.md5(partition_key.encode()).digest()[:8], "big")
    return NODES[token % len(NODES)]   # simplified placement

# 60,000 sensor readings in one day, all from one very busy sensor
events = [("sensor-7", "2026-12-02", i) for i in range(60_000)]

# Bad: PRIMARY KEY ((sensor_id), ts) -> one huge, hot partition
bad = Counter(node_for(s) for s, _, _ in events)
print("sensor_id only      :", dict(bad))

# Better: PRIMARY KEY ((sensor_id, day, bucket), ts) with 12 buckets
buckets = 12
good = Counter(node_for(f"{s}|{d}|{i % buckets}") for s, d, i in events)
print("sensor+day+bucket   :", dict(sorted(good.items())))
print("partitions used     :", len({f"{s}|{d}|{i % buckets}" for s, d, i in events}))`,
            out: `sensor_id only      : {'n6': 60000}
sensor+day+bucket   : {'n1': 5000, 'n2': 10000, 'n3': 15000, 'n4': 10000, 'n6': 20000}
partitions used     : 12`
          },
          tips: [
            "More buckets spread load better but make reads fan out to more partitions. Pick the smallest N that removes the hot spot.",
            "Using `day` as the whole partition key makes **today's** partition hot for every writer. Combine it with an entity id."
          ],
          qa: [
            ["What is a hot partition and how do you fix it?", "A **hot partition** receives a disproportionate share of reads or writes, so its few replicas become the bottleneck. Fix it by changing the partition key: use a higher-cardinality key, add a **time bucket**, or add a **shard suffix** (`id#0..N-1`) and fan reads out across shards. Caching hot reads also helps."],
            ["How big should a Cassandra partition be?", "As a rule of thumb, keep partitions **well under 100 MB** and around the low hundreds of thousands of rows at most; smaller is better. Large partitions hurt read latency, heap, compaction and repair. Bound them with time or shard buckets."],
            ["Design a table for IoT sensor readings at 1,000 readings per second per sensor.", "Use `PRIMARY KEY ((sensor_id, day, bucket), ts)` with `CLUSTERING ORDER BY (ts DESC)`, TWCS compaction and a TTL. `day` bounds partition growth, `bucket` (for example `ts_seconds % 8`) splits a busy sensor's writes over several partitions and nodes. Queries for a time range read the relevant days and buckets in parallel."]
          ]
        },
        {
          id: "cql-limits", t: "CQL limits: no joins, ALLOW FILTERING, indexes", level: "mid",
          tldr: "CQL looks like SQL but only supports queries that map to efficient partition reads.",
          points: [
            "**No joins, no subqueries, no foreign keys.** `GROUP BY` works only on primary key columns, and aggregates (`COUNT`, `SUM`) run on the coordinator, so use them only on small partitions.",
            "A `WHERE` clause must restrict the **full partition key** (or the query becomes a cluster-wide scan) and clustering columns **in order**.",
            "**`ALLOW FILTERING`** tells Cassandra to read data and discard non-matching rows. Within one partition it can be fine; across the table it is a **full scan** of every node.",
            "**Secondary indexes** (legacy 2i) are local to each node, so a query fans out to all nodes. They suit low-to-medium cardinality columns queried together with the partition key.",
            "**SAI (Storage-Attached Index)**, new in **5.0**, is attached to SSTables and memtables, supports multiple-column filters, numeric ranges and **vector search** (ANN on the `vector` type). It is the recommended index type now, but still fans out when no partition key is given.",
            "**Materialized views** auto-maintain a second table but are marked **experimental** (disabled by default) because of consistency issues. Prefer application-managed denormalized tables.",
            "**Counters** live in separate counter-only tables, cannot be set or TTL'd, and increments are not idempotent on retry."
          ],
          table: {
            title: "SQL habit vs Cassandra approach",
            head: ["You want", "In SQL", "In Cassandra"],
            rows: [
              ["Data from two entities", "`JOIN`", "Denormalize into one table at write time"],
              ["Filter on any column", "`WHERE col = ?`", "New query table, or SAI index"],
              ["Unique constraint", "`UNIQUE`", "LWT `IF NOT EXISTS` on a lookup table"],
              ["Count all rows", "`SELECT COUNT(*)`", "Counter table or analytics job (Spark)"],
              ["Multi-row transaction", "`BEGIN ... COMMIT`", "Single-partition batch / LWT; Accord in 6.0"]
            ]
          },
          code: {
            title: "Filtering options (CQL)",
            lang: "sql",
            src: `-- Rejected without the partition key:
SELECT * FROM orders_by_customer WHERE status = 'SHIPPED';
-- InvalidRequest: ... use ALLOW FILTERING

-- Works, but scans every partition on every node: avoid in OLTP
SELECT * FROM orders_by_customer WHERE status = 'SHIPPED' ALLOW FILTERING;

-- Acceptable: filtering inside one known partition
SELECT * FROM orders_by_customer
 WHERE customer_id = 1b4e28ba-2fa1-11d2-883f-0016d3cca427
   AND status = 'SHIPPED' ALLOW FILTERING;

-- Cassandra 5.0: storage-attached index
CREATE INDEX orders_status_idx ON orders_by_customer (status) USING 'sai';
SELECT * FROM orders_by_customer WHERE status = 'SHIPPED' LIMIT 50;`
          },
          tips: [
            "`IN` on the partition key with many values makes the coordinator hit many partitions; prefer parallel async single-partition queries.",
            "`SELECT COUNT(*)` on a big table often times out. It is a full scan."
          ],
          qa: [
            ["Why doesn't Cassandra support joins?", "Data for different tables lives on **different nodes** chosen by hash. A join would need scatter-gather across the cluster, which breaks Cassandra's goal of **predictable, single-partition** latency at any scale. Instead you **denormalize at write time** so each query reads one table."],
            ["What does ALLOW FILTERING do and when is it acceptable?", "It lets Cassandra run a query that must **read rows and throw away non-matches** instead of seeking directly. Without a partition key that is a **full cluster scan**. It is acceptable when restricted to a single partition of bounded size, or for rare admin queries on tiny tables."],
            ["Secondary index vs SAI vs a new table: which do you use?", "For a hot, latency-critical query: a **dedicated denormalized table**. For occasional filtering on extra columns, especially combined with the partition key: an **SAI index** (5.0), which is more efficient and flexible than legacy 2i and supports ranges and vectors. Legacy secondary indexes are mostly superseded by SAI."],
            ["Why are materialized views discouraged?", "They are flagged **experimental** and disabled by default. The view is updated asynchronously from the base table and can **drift out of sync** with no simple way to detect or repair it. Teams usually maintain the extra tables themselves, often with a logged batch."]
          ]
        }
      ]
    },
    {
      g: "DynamoDB",
      items: [
        {
          id: "dynamodb-basics", t: "Tables, items, keys & operations", level: "basic",
          tldr: "A table holds items addressed by a partition key and optional sort key; Query reads one partition, Scan reads everything.",
          points: [
            "A **table** holds **items** (rows); an item holds **attributes**. Apart from the key, items in the same table can have different attributes. Max item size is **400 KB** (names + values).",
            "**Simple primary key**: partition key only (one item per key). **Composite primary key**: partition key + **sort key**; items with the same partition key form an **item collection** sorted by sort key.",
            "The partition key is hashed to choose a **physical partition**. Each partition holds up to about 10 GB and serves up to about 3,000 RCU and 1,000 WCU.",
            "Operations: `GetItem` (one item by full key), `Query` (one partition key, optional sort key conditions like `begins_with` and `BETWEEN`), `Scan` (whole table), `PutItem`, `UpdateItem`, `DeleteItem`, `BatchGetItem` (up to 100), `BatchWriteItem` (up to 25).",
            "**Query** and **Scan** return up to **1 MB** per call; use `LastEvaluatedKey` → `ExclusiveStartKey` to page. A `FilterExpression` is applied **after** reading, so it does not save capacity.",
            "**Condition expressions** (`attribute_not_exists(pk)`, `version = :v`) make writes conditional, which enables idempotent creates and optimistic locking."
          ],
          code: [
            {
              title: "CreateTable request (JSON)",
              lang: "json",
              src: `{
  "TableName": "Orders",
  "AttributeDefinitions": [
    { "AttributeName": "customerId", "AttributeType": "S" },
    { "AttributeName": "orderDate",  "AttributeType": "S" }
  ],
  "KeySchema": [
    { "AttributeName": "customerId", "KeyType": "HASH" },
    { "AttributeName": "orderDate",  "KeyType": "RANGE" }
  ],
  "BillingMode": "PAY_PER_REQUEST"
}`
            },
            {
              title: "Query and conditional put (AWS SDK for JavaScript v3)",
              lang: "js",
              src: `import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand, PutCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// All 2026 orders of one customer, newest first
const { Items, LastEvaluatedKey } = await ddb.send(new QueryCommand({
  TableName: "Orders",
  KeyConditionExpression: "customerId = :c AND begins_with(orderDate, :y)",
  ExpressionAttributeValues: { ":c": "C#42", ":y": "2026" },
  ScanIndexForward: false,
  Limit: 20
}));

// Create only if the key does not exist yet (idempotent create)
await ddb.send(new PutCommand({
  TableName: "Orders",
  Item: { customerId: "C#42", orderDate: "2026-12-02#O-981", total: 120 },
  ConditionExpression: "attribute_not_exists(customerId)"
}));`
            }
          ],
          tips: [
            "`Limit` caps items **evaluated**, not items returned after filtering, so a filtered page can come back empty while `LastEvaluatedKey` is still set.",
            "Avoid `Scan` in request paths. Use it for exports or backfills, ideally with parallel scan (`Segment`/`TotalSegments`)."
          ],
          qa: [
            ["What is the difference between a partition key and a sort key in DynamoDB?", "The **partition key** is hashed to pick the physical partition and must be given with equality in every Query. The **sort key** orders items **within** that partition key and supports range conditions (`<`, `BETWEEN`, `begins_with`). Together they form the composite primary key and must be unique."],
            ["Query vs Scan?", "**Query** reads items for **one partition key value**, optionally narrowed by sort key conditions, so it reads only what it needs. **Scan** reads **every item in the table** (or index) and then filters, consuming capacity for everything read. Use Query in applications; Scan only for batch jobs."],
            ["Does a FilterExpression reduce read cost?", "No. The **filter runs after** items are read, so you pay RCUs for all items the Query or Scan read, not just the ones returned. To reduce cost, design the key (or a GSI) so the key condition itself selects the data."]
          ]
        },
        {
          id: "dynamodb-indexes", t: "LSI vs GSI", level: "mid",
          tldr: "LSIs give another sort key on the same partition; GSIs give a whole new key and are eventually consistent.",
          points: [
            "A **Local Secondary Index (LSI)** keeps the **same partition key** but uses a different **sort key**. It must be created **with the table**, and you can have up to **5**.",
            "LSIs share the base table's partitions and capacity and support **strongly consistent** reads. A table with LSIs limits each **item collection** (all items with one partition key) to **10 GB**.",
            "A **Global Secondary Index (GSI)** can use **any partition key and sort key**. It can be added or removed anytime; the default quota is **20** per table.",
            "GSIs are stored separately and updated **asynchronously**, so reads are **eventually consistent only**. Key values need not be unique.",
            "A GSI has its **own throughput** (provisioned mode). If a GSI is under-provisioned, writes to the **base table get throttled** (back-pressure).",
            "**Projection**: `KEYS_ONLY`, `INCLUDE` (chosen attributes) or `ALL`. Project only what the query needs; every write to a projected attribute also costs a write on the index.",
            "**Sparse index**: items without the index key attribute are not in the index. Great for \"only open orders\" style queries."
          ],
          table: {
            title: "LSI vs GSI",
            head: ["Property", "LSI", "GSI"],
            rows: [
              ["Partition key", "Same as table", "Any attribute"],
              ["Sort key", "Different attribute", "Any attribute (optional)"],
              ["When created", "Only at table creation", "Any time"],
              ["Max per table", "5", "20 (default quota)"],
              ["Read consistency", "Eventual or strong", "Eventual only"],
              ["Capacity", "Shares the table's", "Its own"],
              ["Size limit", "10 GB per partition key value", "None per key"]
            ]
          },
          tips: [
            "Default to GSIs. Use an LSI only when you need strongly consistent reads on an alternate sort order and can live with the 10 GB item-collection limit.",
            "A GSI on a low-cardinality key (like `status`) becomes a hot partition. Shard the GSI key (`status#0..9`)."
          ],
          qa: [
            ["LSI vs GSI: what are the key differences?", "**LSI**: same partition key, alternate sort key, must be defined at table creation, max 5, shares table capacity, supports **strongly consistent reads**, imposes a **10 GB limit** per partition key value. **GSI**: any partition and sort key, can be added later, max 20 by default, separate capacity, **eventually consistent only**."],
            ["Why can my base table get throttled because of a GSI?", "Every base-table write that touches indexed attributes must also be written to the GSI. If the GSI lacks write capacity (or has a hot key), DynamoDB applies **back-pressure** and throttles the base table writes. Give GSIs enough capacity and avoid low-cardinality GSI keys."],
            ["What is a sparse index and when is it useful?", "A GSI only contains items that **have the index's key attribute**. If you set `openOrderDate` only on open orders and remove it when the order closes, the GSI holds just the open orders. Querying it is cheap and fast, like a filtered view."]
          ]
        },
        {
          id: "dynamodb-capacity", t: "Capacity modes, RCU/WCU math & adaptive capacity", level: "mid",
          tldr: "Reads are billed per 4 KB, writes per 1 KB; choose on-demand for unpredictable load and provisioned for steady load.",
          points: [
            "**1 RCU** = one strongly consistent read per second of up to **4 KB**, or **two** eventually consistent reads. A transactional read costs **2 RCUs** per 4 KB.",
            "**1 WCU** = one write per second of up to **1 KB**. A transactional write costs **2 WCUs** per 1 KB. Sizes **round up**: a 1.5 KB write costs 2 WCUs.",
            "**On-demand** mode bills per request (read/write request units), scales instantly to previously seen peaks and beyond, and needs no planning. AWS cut on-demand prices by 50% in late 2024, so it is the default choice for many workloads.",
            "**Provisioned** mode: you set RCU/WCU (optionally with **auto scaling**). Cheaper for steady, predictable traffic, and can use **reserved capacity**. Over the limit, requests are **throttled** (`ProvisionedThroughputExceededException`).",
            "Per-partition limits (about **3,000 RCU / 1,000 WCU**) apply in **both** modes. A single hot key can be throttled even if the table has spare capacity.",
            "**Adaptive capacity** automatically lends unused throughput to hot partitions and can **split** a partition that gets steady heavy traffic (**split for heat**). **Burst capacity** saves up to 5 minutes of unused capacity for short spikes. Neither fixes a single extremely hot item."
          ],
          code: {
            title: "RCU / WCU calculator",
            lang: "js",
            src: `// Read units: per 4 KB (rounded up). Write units: per 1 KB (rounded up).
function rcu(itemKB, mode) {
  const units = Math.ceil(itemKB / 4);
  return { eventual: units * 0.5, strong: units, transactional: units * 2 }[mode];
}
function wcu(itemKB, mode) {
  const units = Math.ceil(itemKB / 1);
  return mode === 'transactional' ? units * 2 : units;
}
console.log('6 KB read  :', ['eventual', 'strong', 'transactional'].map(m => \`\${m}=\${rcu(6, m)}\`).join(' '));
console.log('2.5 KB write: standard =', wcu(2.5, 'standard'), ' transactional =', wcu(2.5, 'transactional'));

// Provisioned sizing: 500 strong reads/s of 6 KB items + 200 writes/s of 2.5 KB items
console.log('needed RCU =', 500 * rcu(6, 'strong'), ' needed WCU =', 200 * wcu(2.5, 'standard'));

// One physical partition tops out at 3,000 RCU and 1,000 WCU
const hotKeyWritesPerSec = 1500;
console.log('1 KB writes to one key at', hotKeyWritesPerSec, '/s ->',
  hotKeyWritesPerSec * wcu(1) > 1000 ? 'throttled: shard the key' : 'ok');`,
            out: `6 KB read  : eventual=1 strong=2 transactional=4
2.5 KB write: standard = 3  transactional = 6
needed RCU = 1000  needed WCU = 600
1 KB writes to one key at 1500 /s -> throttled: shard the key`
          },
          table: {
            title: "On-demand vs provisioned",
            head: ["", "On-demand", "Provisioned"],
            rows: [
              ["Billing", "Per request unit", "Per RCU/WCU-hour (reserved possible)"],
              ["Best for", "New, spiky or unpredictable traffic", "Steady, forecastable traffic"],
              ["Scaling", "Automatic, instant", "Auto scaling reacts in minutes"],
              ["Throttling", "Above per-partition limits or sudden jumps far past previous peak", "Above provisioned or partition limits"],
              ["Switching", "Can switch modes (with limits on how often)", "Same"]
            ]
          },
          tips: [
            "Query and Scan sizes are summed across returned items then rounded up per 4 KB, so reading many small items in one Query is cheaper than many GetItems.",
            "Throttled requests are retried by the SDK with backoff. Persistent throttling on one key is a **data model** problem, not a capacity problem."
          ],
          qa: [
            ["How many RCUs do you need for 100 strongly consistent reads per second of 9 KB items? And eventual?", "Each 9 KB read rounds up to **3 × 4 KB = 3 RCUs** strongly consistent, so **300 RCUs**. Eventually consistent reads cost half: **150 RCUs**. Transactional reads would cost double: 600 RCUs."],
            ["How many WCUs for 50 writes per second of 3.5 KB items?", "Each write rounds up to **4 KB = 4 WCUs**, so **200 WCUs**. As transactional writes it would be 400 WCUs."],
            ["On-demand vs provisioned capacity: how do you choose?", "**On-demand** for new apps, unpredictable or spiky traffic, or low average use: no planning, pay per request. **Provisioned** with auto scaling for **steady, predictable** traffic where high utilization makes it cheaper, plus reserved capacity for further savings. You can switch modes later."],
            ["What is adaptive capacity?", "**Adaptive capacity** lets DynamoDB shift unused throughput to partitions that are busier, and **split hot partitions** so load spreads over more storage nodes. It reduces throttling from uneven access, but a single item still cannot exceed one partition's limits (about 3,000 RCU / 1,000 WCU), so a single hot key needs write sharding or caching."]
          ],
          hood: {
            impl: "Table capacity is spread over physical partitions; a key can only use what its partition can serve.",
            diagram: `             table: 4,000 WCU provisioned
   ┌────────────┬────────────┬────────────┬────────────┐
   │ partition1 │ partition2 │ partition3 │ partition4 │
   │  ≤1000 WCU │  ≤1000 WCU │  ≤1000 WCU │  ≤1000 WCU │
   └────────────┴─────▲──────┴────────────┴────────────┘
                      │ 1,500 WCU to key "LIVE#match42"
                      └─► throttled even though the table has room

   fix: write-shard the key  LIVE#match42#0 … LIVE#match42#9
        → spread over many partitions, read all shards and merge`,
            points: [
              "Partitions also split when they exceed about 10 GB of data.",
              "Split for heat only helps if the traffic is spread across many keys in that partition, not one item."
            ]
          }
        },
        {
          id: "dynamodb-consistency", t: "Read consistency, conditional writes & transactions", level: "mid",
          tldr: "Reads are eventual by default; strong reads cost double; transactions give ACID across up to 100 items.",
          points: [
            "Each item is stored on **three replicas in different AZs**. A write is acknowledged once a **quorum** (two of three, including the leader) has it durably.",
            "**Eventually consistent reads** (default) may hit any replica and can be slightly stale (usually caught up within a second). **Strongly consistent reads** (`ConsistentRead: true`) go to the leader and cost **2×**.",
            "Strong reads are available on tables and **LSIs**, not on **GSIs** or **Streams**, and they can have higher latency or fail during a network problem.",
            "**Conditional writes** check a condition atomically on one item: `attribute_not_exists` for create-once, `version = :expected` for **optimistic locking**.",
            "**Transactions**: `TransactWriteItems` groups up to **100 actions** (Put, Update, Delete, ConditionCheck) on distinct items, across tables in one account and Region, up to **4 MB** total; all succeed or none do. `TransactGetItems` reads up to 100 items as a consistent snapshot. Both cost **2×** capacity.",
            "Transactions are **serializable** with respect to other writes on those items and can fail with `TransactionCanceledException` on conflict. A `ClientRequestToken` makes `TransactWriteItems` **idempotent** for 10 minutes.",
            "`BatchWriteItem` is **not** a transaction: some items can succeed while others come back in `UnprocessedItems`."
          ],
          code: {
            title: "Transfer with a transaction (AWS SDK for JavaScript v3)",
            lang: "js",
            src: `import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

await ddb.send(new TransactWriteCommand({
  ClientRequestToken: "transfer-7f3a",          // safe to retry for 10 minutes
  TransactItems: [
    { Update: {
        TableName: "Accounts", Key: { pk: "ACC#1" },
        UpdateExpression: "SET balance = balance - :amt",
        ConditionExpression: "balance >= :amt",   // no overdraft
        ExpressionAttributeValues: { ":amt": 50 } } },
    { Update: {
        TableName: "Accounts", Key: { pk: "ACC#2" },
        UpdateExpression: "SET balance = balance + :amt",
        ExpressionAttributeValues: { ":amt": 50 } } },
    { Put: {
        TableName: "Ledger",
        Item: { pk: "TX#7f3a", from: "ACC#1", to: "ACC#2", amount: 50 },
        ConditionExpression: "attribute_not_exists(pk)" } }
  ]
}));`
          },
          tips: [
            "Do not put the same item in a transaction twice (for example a ConditionCheck and an Update on it); DynamoDB rejects it.",
            "Stream consumers may see a transaction's changes at different times; streams do not preserve transaction atomicity."
          ],
          qa: [
            ["Eventually consistent vs strongly consistent reads in DynamoDB?", "**Eventually consistent** (default) reads may return data that is a moment stale but cost half (0.5 RCU per 4 KB) and are highly available. **Strongly consistent** reads (`ConsistentRead: true`) always return the latest acknowledged write, cost 1 RCU per 4 KB, and are not available on GSIs or across Regions in a default global table."],
            ["How do you implement optimistic locking in DynamoDB?", "Store a **version** attribute. Read the item, then update with `ConditionExpression: version = :read` and `SET version = version + 1`. If someone else wrote first, the condition fails with `ConditionalCheckFailedException` and you re-read and retry. The Java DynamoDB Enhanced Client supports this with a `@DynamoDbVersionAttribute` annotation."],
            ["What are the limits and costs of DynamoDB transactions?", "Up to **100 actions on distinct items**, **4 MB** total, same account and Region, no index targets. Each item costs **two** reads or writes (prepare and commit). They can fail on conflicts with other writes, so use them only where atomicity across items is really needed."],
            ["BatchWriteItem vs TransactWriteItems?", "**BatchWriteItem** sends up to 25 puts/deletes for efficiency; each item succeeds or fails on its own and failures come back as `UnprocessedItems`. **TransactWriteItems** is **all-or-nothing** with conditions, up to 100 items, at double the capacity cost."]
          ]
        },
        {
          id: "single-table-design", t: "Single-table design & access patterns", level: "adv",
          tldr: "Store several entity types in one table with generic PK/SK values so related data comes back in one Query.",
          points: [
            "List **every access pattern first** (\"get customer and recent orders\", \"orders by status\"), then design keys to serve each with a `GetItem` or `Query`.",
            "Use generic key names (`PK`, `SK`) and **prefixed values** (`CUSTOMER#42`, `ORDER#2026-12-02#981`). Different entity types share one table.",
            "**Pre-joining**: put related items under the **same partition key** (an item collection), so one Query returns the customer profile plus their orders, like a join done at write time.",
            "**Hierarchical sort keys** (`COUNTRY#IN#STATE#GJ#CITY#...`) support `begins_with` queries at each level.",
            "**GSI overloading**: one GSI with generic `GSI1PK`/`GSI1SK` attributes serves different access patterns for different entity types.",
            "Trade-offs: very efficient and cheap at scale, but harder to read, hard to change when access patterns change, and awkward for analytics (export to S3 / Athena). Many teams use **a few tables** when patterns are simple or evolving."
          ],
          table: {
            title: "Example: e-commerce single table",
            head: ["Entity", "PK", "SK", "GSI1PK", "GSI1SK"],
            rows: [
              ["Customer", "`CUST#42`", "`PROFILE`", "`EMAIL#a@b.com`", "`CUST#42`"],
              ["Order", "`CUST#42`", "`ORDER#2026-12-02#981`", "`STATUS#SHIPPED`", "`2026-12-02#981`"],
              ["Order item", "`ORDER#981`", "`ITEM#SKU-7`", "`SKU#SKU-7`", "`ORDER#981`"],
              ["Address", "`CUST#42`", "`ADDR#home`", "-", "-"]
            ]
          },
          code: {
            title: "Customer + latest orders in one Query (request JSON)",
            lang: "json",
            src: `{
  "TableName": "Shop",
  "KeyConditionExpression": "PK = :pk AND SK BETWEEN :from AND :to",
  "ExpressionAttributeValues": {
    ":pk":   { "S": "CUST#42" },
    ":from": { "S": "ORDER#2026-11-01" },
    ":to":   { "S": "PROFILE" }
  },
  "ScanIndexForward": false
}`
          },
          tips: [
            "Sort-key ranges rely on string ordering: `ORDER#...` < `PROFILE`, so one range can return orders plus the profile. Design prefixes on purpose.",
            "Status-based GSI keys like `STATUS#SHIPPED` are low-cardinality; shard them if write volume is high."
          ],
          qa: [
            ["What is single-table design and why use it?", "Storing **multiple entity types in one table** with generic `PK`/`SK` keys, arranged so related items share a partition key. One **Query** then fetches an entity and its related items, replacing joins. Benefits: fewer requests, lower latency and cost at scale, one table to manage. Costs: harder to understand and to evolve."],
            ["How do you model a one-to-many relationship in DynamoDB?", "Put the children in the **parent's item collection**: `PK = CUST#42`, `SK = ORDER#<date>#<id>`. A Query on `CUST#42` with `begins_with(SK, 'ORDER#')` returns the customer's orders sorted by date. For large or independently accessed children, use a **GSI** keyed by parent id instead."],
            ["How do you handle a many-to-many relationship?", "Use an **adjacency list**: store an item for each edge, `PK = STUDENT#1, SK = COURSE#9`, and a **GSI that inverts the key** (`GSI1PK = SK`, `GSI1SK = PK`). The table answers \"courses of a student\" and the GSI answers \"students in a course\"."],
            ["When would you NOT use single-table design?", "When access patterns are **not yet known or change often**, when the team needs simple analytics and readability, or when entities are unrelated and never fetched together. Then a table per entity (with GSIs) is easier and still fast."]
          ]
        },
        {
          id: "dynamodb-features", t: "Streams, TTL, DAX & global tables", level: "adv",
          tldr: "Streams feed change events, TTL expires items for free, DAX caches reads, and global tables replicate across Regions.",
          points: [
            "**DynamoDB Streams**: an ordered (per item) log of item changes kept for **24 hours**. View types: `KEYS_ONLY`, `NEW_IMAGE`, `OLD_IMAGE`, `NEW_AND_OLD_IMAGES`. Usually consumed by **Lambda** for events, aggregations, search indexing or the outbox pattern. You can also stream to **Kinesis Data Streams** for longer retention and more consumers.",
            "**TTL**: pick a Number attribute holding an **epoch-seconds** timestamp. Expired items are deleted in the background **within a few days**, with **no WCU cost**. Until then they can still appear in reads, so filter them out. TTL deletes appear in Streams as service deletions.",
            "**DAX (DynamoDB Accelerator)**: an in-memory, write-through cache cluster in your VPC with an API-compatible client. Gives **microsecond** reads for eventually consistent `GetItem`/`Query`; strongly consistent reads pass through to DynamoDB.",
            "**Global tables**: multi-Region, multi-active replicas of a table. Default **MREC** (multi-Region eventual consistency): async replication, usually under a second, **last writer wins** conflicts.",
            "**MRSC** (multi-Region strong consistency): writes replicate synchronously to another Region before success, strongly consistent reads see the latest version in any Region. Needs exactly **three Regions** (three replicas, or two plus a witness), the table must be empty when converted, and TTL and LSIs are not supported.",
            "Also know: **PITR** (point-in-time recovery, continuous backups), on-demand backups, **export to S3** without using table capacity, and **PartiQL** for SQL-like access."
          ],
          table: {
            title: "Which feature for which problem",
            head: ["Problem", "Feature", "Note"],
            rows: [
              ["React to every change", "Streams + Lambda", "24h retention, at-least-once delivery"],
              ["Expire sessions or old data", "TTL", "Free deletes, but not exact timing"],
              ["Read-heavy hot items, μs latency", "DAX", "Eventual reads only; adds cost"],
              ["Multi-Region active-active", "Global tables (MREC)", "Last writer wins"],
              ["Multi-Region with zero RPO", "Global tables (MRSC)", "3 Regions, higher write latency"],
              ["Undo a bad deploy", "PITR", "Restore to any second in the window"]
            ]
          },
          code: {
            title: "Stream consumer (AWS Lambda, Node.js)",
            lang: "js",
            src: `// Triggered by a DynamoDB Streams event source mapping
export const handler = async (event) => {
  for (const record of event.Records) {
    const { eventName, dynamodb } = record;        // INSERT | MODIFY | REMOVE
    const isTtlDelete = record.userIdentity?.principalId === "dynamodb.amazonaws.com";
    if (eventName === "INSERT") {
      await publishOrderCreated(dynamodb.NewImage); // e.g. to EventBridge
    } else if (eventName === "REMOVE" && isTtlDelete) {
      await archive(dynamodb.OldImage);             // expired by TTL
    }
  }
};`
          },
          tips: [
            "Stream processing is **at-least-once**; make Lambda handlers idempotent.",
            "With MREC global tables, concurrent writes to the same item in two Regions silently lose one. Route writes for an item to one \"home\" Region if that matters."
          ],
          qa: [
            ["What are DynamoDB Streams used for?", "**Streams** capture an ordered per-item log of inserts, updates and deletes for 24 hours. Typical uses: triggering **Lambda** for event-driven workflows, keeping a search index or cache in sync, maintaining aggregates, auditing, and implementing the **transactional outbox** pattern without dual writes."],
            ["How does TTL work and what are its caveats?", "You enable TTL on a Number attribute holding **epoch seconds**. A background process deletes expired items **within a few days**, at **no write cost**. Caveats: expired items can still be read until deleted (filter on the attribute), deletion timing is not exact, and TTL is not supported on MRSC global tables."],
            ["When would you use DAX instead of ElastiCache?", "Use **DAX** when you want a cache in front of DynamoDB **without changing application logic**: it is API-compatible and write-through, and gives microsecond reads for eventually consistent access. Use **ElastiCache/Redis** when you need to cache computed results, mix data sources, or use rich data structures."],
            ["How do global tables handle conflicts?", "In the default **MREC** mode, replication is asynchronous and conflicts are resolved per item by **last writer wins** on an internal timestamp. In **MRSC** mode, writes are synchronously replicated and a concurrent write to an item being changed in another Region fails with `ReplicatedWriteConflictException`, which you retry."]
          ]
        }
      ]
    },
    {
      g: "Choosing & comparing",
      items: [
        {
          id: "compare", t: "Cassandra vs DynamoDB vs MongoDB", level: "basic",
          tldr: "Cassandra for self-managed write-heavy scale, DynamoDB for serverless AWS key-value, MongoDB for flexible documents and rich queries.",
          points: [
            "**Cassandra**: open source, runs anywhere, leaderless, linear write scaling, tunable consistency, strong multi-DC support. You (or a vendor like DataStax Astra / Amazon Keyspaces) operate it: repair, compaction, tuning.",
            "**DynamoDB**: fully managed and serverless on AWS, pay per request, single-digit millisecond latency, built-in Streams, TTL, backups and global tables. Vendor lock-in and strict item/partition limits.",
            "**MongoDB**: document store with **rich queries**, secondary indexes, aggregation pipeline and multi-document ACID transactions. Replica sets have a **single primary** per shard; sharding is optional.",
            "All three need you to think about the **shard/partition key**; a poor key causes hot spots everywhere.",
            "Scenario picks: IoT/time-series ingestion across DCs → Cassandra. Serverless app on AWS with known patterns → DynamoDB. Product catalog or content with varied queries → MongoDB."
          ],
          table: {
            title: "Side by side",
            head: ["Aspect", "Cassandra", "DynamoDB", "MongoDB"],
            rows: [
              ["Data model", "Wide-column", "Key-value + document", "Document (BSON)"],
              ["Replication", "Leaderless, RF per DC", "Managed, 3 AZs, leader per partition", "Replica set, one primary"],
              ["Consistency", "Tunable per query", "Eventual or strong reads", "Tunable read/write concerns"],
              ["Query power", "CQL, partition-key queries", "Get/Query/Scan, PartiQL", "Rich queries, aggregation"],
              ["Secondary indexes", "SAI (5.0), legacy 2i", "LSI (5), GSI (20)", "Many index types"],
              ["Transactions", "LWT (1 partition); Accord in 6.0", "Up to 100 items", "Multi-document ACID"],
              ["Multi-region", "Native multi-DC", "Global tables", "Global clusters (Atlas), zone sharding"],
              ["Operations", "Self-managed or vendor", "Fully managed (AWS only)", "Self-managed or Atlas"],
              ["Cost model", "Servers/VMs", "Per request or provisioned units", "Servers or Atlas tiers"]
            ]
          },
          tips: [
            "**Amazon Keyspaces** is a managed, Cassandra-compatible (CQL) service on AWS; mention it when asked how to run Cassandra workloads without operating clusters.",
            "Avoid absolute claims like \"MongoDB is CP, Cassandra is AP\"; both have tunable settings. Explain the defaults and the knobs."
          ],
          qa: [
            ["Cassandra vs DynamoDB: how do you choose?", "Choose **DynamoDB** when you are on AWS and want **zero operations**, serverless pricing and built-in features (Streams, TTL, global tables), and can live with its limits and lock-in. Choose **Cassandra** when you need **portability or on-prem/multi-cloud**, very high sustained write volume where owning hardware is cheaper, fine-grained consistency control, or features like CQL wide partitions and SAI."],
            ["Cassandra vs MongoDB?", "**Cassandra** is leaderless and optimized for **high write throughput and multi-DC availability** with query-first tables. **MongoDB** uses a primary per replica set and shines with **flexible documents and rich ad-hoc queries**, aggregations and multi-document transactions. Pick Cassandra for massive write-heavy, known-pattern workloads; MongoDB for general application data with varied queries."],
            ["Design question: store 1 billion chat messages a day, readable by conversation. Which database and why?", "**Cassandra** (or DynamoDB if fully on AWS). The access pattern is simple and known: latest messages by conversation. Table keyed by `((conversation_id, month_bucket), sent_at, message_id)`, `LOCAL_QUORUM` writes and reads, TWCS if old messages expire. Writes scale linearly by adding nodes; there are no joins to miss. In DynamoDB: `PK = CONV#id`, `SK = MSG#<timestamp>#<id>`, on-demand capacity."]
          ]
        }
      ]
    }
  ]
});
