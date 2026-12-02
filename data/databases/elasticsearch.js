/* Dev Recall — Elasticsearch interview cheat sheet.
   Sources consulted: elastic.co reference docs (shard sizing, near real-time search, translog,
   analysis, mapping, Query DSL, aggregations, paginate search results, kNN search, RRF, ILM,
   data tiers, aliases, reindex), Lucene BM25Similarity docs, opensearch.org, and common question
   lists (GeeksforGeeks, InterviewBit, roadmap.sh, GitHub interview repos). Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "elasticsearch",
  module: "databases",
  title: "Elasticsearch",
  sub: "Inverted index, analyzers, mappings, Query DSL, scoring, shards & scaling",
  lang: "json",
  intro: "Elasticsearch questions show up in backend, data and system design rounds. Interviewers check that you understand **why search is fast** (the inverted index and analysis), how data is **distributed** (shards, replicas, routing), why it is **near real-time** (refresh, segments, translog), and how to write correct queries (text vs keyword, query vs filter context, BM25). Senior rounds add mapping changes without downtime, deep pagination, ILM and vector search. REST examples use JSON; the small JS/Python programs rebuild the core ideas and are verified.",
  quick: [
    "Elasticsearch is a **distributed search and analytics engine** built on **Apache Lucene**. Data is JSON documents in indices, queried over a REST API. It is usually a **secondary store** fed from a primary database.",
    "Cluster → nodes → indices → **shards** (each shard is a full Lucene index) → segments. A **replica** is a copy of a primary shard on a different node, used for failover and read throughput.",
    "Primary shard count is **fixed at index creation** (change it with reindex, split or shrink). Replica count can change any time. Aim for **10–50 GB per shard** and under 200M docs.",
    "The **inverted index** maps each term to a posting list of doc IDs (plus frequencies and positions). Search = look up terms and combine posting lists, not scan documents.",
    "Writes go to an in-memory buffer and the **translog**. A **refresh** (default every 1s) writes a new searchable **segment**, which is why search is **near real-time**. A **flush** is a Lucene commit that lets the translog be trimmed. **Merges** combine small segments and purge deleted docs.",
    "An **analyzer** = 0+ char filters → exactly 1 tokenizer → 0+ token filters. The same analysis must apply at index time and query time, or terms won't match.",
    "`text` is analyzed for full-text search. `keyword` is stored as one exact term for filters, sorting and aggregations. Dynamic mapping maps a JSON string to `text` + a `.keyword` sub-field.",
    "`term` does **no analysis** (use it on keyword, numbers, dates). `match` analyzes the input (use it on text). `term` on a text field is a classic bug.",
    "`bool`: `must` (scores), `should` (optional, boosts), `filter` (must match, **no scoring, cacheable**), `must_not` (excludes, filter context). Put exact constraints in `filter`.",
    "Default similarity is **BM25** (k1 = 1.2, b = 0.75): term frequency **saturates** and length normalization is tunable. Classic TF-IDF grew without limit.",
    "Aggregations: **bucket** (terms, date_histogram, range), **metric** (avg, sum, cardinality, percentiles), **pipeline** (work on other aggs' output, e.g. derivative, max_bucket).",
    "`from + size` is capped at **10,000** (`index.max_result_window`). For deep paging use `search_after` + a **point in time (PIT)**. Scroll is no longer recommended for deep pagination.",
    "Search is **query then fetch**: every shard returns top doc IDs + scores, the coordinating node merges them, then fetches `_source` only for the final page.",
    "Change a mapping with **reindex into a new index + atomic alias swap**. Apps should always read and write through aliases.",
    "**ILM** moves time-series indices through hot → warm → cold → frozen → delete, with rollover by size/age. **Data streams** are the standard for logs and metrics.",
    "Vector search: `dense_vector` field + `knn` (approximate HNSW, `k` and `num_candidates`). **Hybrid** search combines BM25 and kNN, often with **RRF**. OpenSearch is the Apache-2.0 fork of ES 7.10."
  ],
  groups: [
    {
      g: "Foundations & Architecture",
      items: [
        {
          id: "what-is-es", t: "What Elasticsearch is & when to use it", level: "basic",
          tldr: "A distributed, Lucene-based search and analytics engine; great for search and logs, risky as the only source of truth.",
          points: [
            "Elasticsearch wraps **Apache Lucene** (a single-node search library) and adds distribution, replication, a JSON REST API, aggregations and cluster management.",
            "Data is stored as **JSON documents** in **indices**. Each field is indexed with a structure suited to its type: inverted index for text, BKD trees for numbers/dates/geo, doc values for sorting and aggregations.",
            "Common uses: **full-text search** (site, product, docs search), **log and metrics analytics** (ELK / observability), **security analytics (SIEM)**, autocomplete, geo search, and now **vector/semantic search**.",
            "It is **eventually consistent for search** (near real-time), has **no multi-document transactions**, no joins in the SQL sense, and mapping changes often need a reindex.",
            "Typical design: a relational or document DB is the **source of truth**, and changes flow to ES via CDC (Debezium, Kafka), an outbox, or a sync job. ES is rebuildable from the primary store."
          ],
          table: {
            title: "Elasticsearch vs a relational database",
            head: ["Aspect", "Elasticsearch", "Relational DB (e.g. PostgreSQL)"],
            rows: [
              ["Data model", "JSON documents in indices, denormalized", "Rows in normalized tables with foreign keys"],
              ["Schema", "Mapping (dynamic or explicit); field types hard to change", "DDL; `ALTER TABLE` for most changes"],
              ["Core index", "Inverted index + doc values + BKD trees", "B-tree indexes"],
              ["Best at", "Full-text relevance, fuzzy matching, aggregations over huge data", "Transactions, joins, constraints, exact OLTP queries"],
              ["Transactions", "Per-document atomicity only; no ACID across docs", "Full ACID across rows and tables"],
              ["Consistency of reads", "Near real-time (after refresh, ~1s)", "Read-your-writes immediately"],
              ["Joins", "None (use denormalization, `nested`, `join` field, or app-side)", "Native SQL joins"],
              ["Scaling", "Built-in sharding and replication", "Mostly vertical; sharding via extensions/tools"],
              ["Query language", "Query DSL (JSON), plus ES|QL and SQL", "SQL"]
            ]
          },
          code: {
            title: "Index a document and search it (REST)",
            src: `PUT /products/_doc/1
{
  "name": "Wireless Noise Cancelling Headphones",
  "brand": "Acme",
  "price": 199.99,
  "in_stock": true,
  "created_at": "2026-01-15T10:00:00Z"
}

GET /products/_search
{
  "query": { "match": { "name": "noise headphones" } }
}`
          },
          tips: [
            "Don't say “ES is a NoSQL database, so use it instead of Postgres.” Say it is a **search engine** that you usually pair with a system of record.",
            "Indexing a doc and searching for it in the same test fails intermittently unless you refresh (`?refresh=wait_for`) — a classic flaky-test cause."
          ],
          qa: [
            ["What is Elasticsearch?", "A **distributed search and analytics engine** built on **Apache Lucene**. It stores JSON documents, indexes every field with a type-specific structure (mainly the inverted index for text), and exposes a REST API with a JSON Query DSL.\nIt adds what Lucene lacks: sharding, replication, cluster coordination, aggregations and a network API."],
            ["Would you use Elasticsearch as your primary database?", "Usually **no**. It has no multi-document transactions, search visibility is near real-time, mapping changes often need a full reindex, and historically it has had weaker durability guarantees than a mature RDBMS.\nI keep a **system of record** (Postgres, MySQL, DynamoDB) and sync changes into ES via CDC or an outbox. Then ES can always be rebuilt. For append-only logs where losing a little data is acceptable, ES alone is common."],
            ["Why is search in ES faster than `LIKE '%term%'` in SQL?", "`LIKE` with a leading wildcard can't use a B-tree, so the DB **scans every row**. ES has already analyzed the text into terms at index time and built an **inverted index**, so a search is a dictionary lookup plus posting-list merges.\nIt also ranks results by **relevance** (BM25), handles stemming, synonyms and typos, which `LIKE` cannot."],
            ["How do you keep Elasticsearch in sync with your main database?", "Options: **dual writes** from the app (simple but can diverge on partial failure), the **transactional outbox** pattern, or **CDC** (e.g. Debezium reading the DB log into Kafka, then a sink into ES).\nCDC/outbox is preferred because it is ordered and retryable. Use the source row's version (external versioning) so out-of-order updates don't overwrite newer data, and keep a full reindex job for recovery."]
          ]
        },
        {
          id: "cluster-architecture", t: "Cluster, nodes, roles, indices & documents", level: "basic",
          tldr: "A cluster is a set of nodes with roles; an index is a logical collection of documents split into shards spread over data nodes.",
          points: [
            "**Cluster**: one or more nodes sharing a `cluster.name`. One **elected master** manages cluster state (indices, mappings, shard allocation).",
            "**Node roles** are set with `node.roles`. A node with an empty list is a **coordinating-only** node. Every node can coordinate (route requests and merge results).",
            "**Index**: a logical namespace of documents with one mapping. Since 8.0 there are **no mapping types** (one index = one kind of document).",
            "**Document**: a JSON object with a unique `_id` inside an index. It is the unit of indexing; updates are **delete + reindex** of the whole doc internally.",
            "Run **3 master-eligible nodes** in production so the cluster can elect a master after losing one (a voting quorum is a majority). Since 7.0 ES manages quorum itself; `minimum_master_nodes` is gone.",
            "Data tiers are roles too: `data_hot`, `data_warm`, `data_cold`, `data_frozen`, plus `data_content` for non-time-series data."
          ],
          table: {
            title: "Main node roles",
            head: ["Role", "What it does", "Sizing hint"],
            rows: [
              ["`master`", "Elects master; manages cluster state, index creation, shard allocation", "Small, stable, dedicated nodes in big clusters"],
              ["`data` / `data_hot` etc.", "Stores shards, runs indexing, search and aggregations", "CPU, RAM, fast disk"],
              ["`ingest`", "Runs ingest pipelines (parse, enrich, transform) before indexing", "CPU"],
              ["`ml`", "Runs machine learning jobs and models", "CPU/RAM"],
              ["`remote_cluster_client`", "Connects to remote clusters (cross-cluster search/replication)", "—"],
              ["`[]` (coordinating only)", "Only routes requests and merges results", "Useful as a smart load balancer for heavy aggregations"]
            ]
          },
          code: {
            title: "Create an index with explicit settings",
            src: `PUT /orders-v1
{
  "settings": {
    "number_of_shards": 3,
    "number_of_replicas": 1
  },
  "mappings": {
    "properties": {
      "customer": { "type": "keyword" },
      "total":    { "type": "scaled_float", "scaling_factor": 100 },
      "notes":    { "type": "text" }
    }
  }
}

GET /_cat/nodes?v&h=name,node.role,master
GET /_cluster/health`
          },
          tips: [
            "Cluster health: **green** = all shards allocated, **yellow** = all primaries allocated but some replicas not (normal on a 1-node cluster), **red** = at least one primary is unassigned.",
            "Two master-eligible nodes is worse than one for availability: losing either one breaks quorum."
          ],
          qa: [
            ["What are the main components of an Elasticsearch cluster?", "A **cluster** of **nodes**. Each node has roles: master-eligible, data (hot/warm/cold/frozen/content), ingest, ml, and coordinating. Data lives in **indices**, each split into **primary shards** with **replica** copies. Each shard is a **Lucene index** made of immutable **segments**."],
            ["What is a coordinating node?", "The node that receives a client request. It **routes** writes to the right primary shard, **fans out** searches to one copy of each shard, then **merges** results. Every node can do it; a node with `node.roles: []` does only that, which helps offload heavy aggregation merges from data nodes."],
            ["Why do you need 3 master-eligible nodes?", "Master election needs a **majority quorum** of voting nodes to avoid **split brain** (two masters). With 3, you can lose 1 and still have a majority of 2. With 2, losing either leaves 1 of 2, which is not a majority, so the cluster can't elect a master."]
          ],
          hood: {
            impl: "Each index is split into primary shards; replicas of each primary are never placed on the same node as that primary.",
            diagram: `┌───────────────────────── cluster: prod ─────────────────────────┐
│                                                                 │
│ ┌─ node-1 (master,data) ┐ ┌─ node-2 (data) ─┐ ┌─ node-3 (data) ┐│
│ │  P0      R1           │ │  P1      R2     │ │  P2      R0    ││
│ └───────────────────────┘ └─────────────────┘ └────────────────┘│
│                                                                 │
│ index "orders": 3 primaries (P0..P2) + 1 replica each (R0..R2)  │
│ each shard = 1 Lucene index = many immutable segments           │
└─────────────────────────────────────────────────────────────────┘`,
            points: [
              "If node-2 dies, R1 on node-1 is **promoted** to primary and a new replica is rebuilt elsewhere.",
              "Cluster state (mappings, shard table) is owned by the master and published to every node."
            ]
          }
        },
        {
          id: "shards-replicas", t: "Primary vs replica shards & shard sizing", level: "basic",
          tldr: "Primaries split the data for scale; replicas copy it for availability and read throughput; size shards at roughly 10–50 GB.",
          points: [
            "A **primary shard** owns a subset of documents; every write goes to the primary first. A **replica shard** is a full copy of one primary, kept on a different node.",
            "`number_of_shards` (default **1** since 7.0) is **fixed** after creation because routing depends on it. `number_of_replicas` (default **1**) can be changed live.",
            "Replicas give **high availability** (promoted when a primary fails) and **read scaling** (searches can hit any copy). They do not speed up writes; each write is done on every copy.",
            "Sizing guidance from Elastic: aim for **10–50 GB per shard** and keep each shard **under 200 million docs**. Each search uses one thread per shard, and each shard/segment/field has heap overhead.",
            "**Oversharding** (thousands of tiny shards) wastes heap and slows the master. **Huge shards** slow recovery and rebalancing.",
            "To change primary count: `_split` (multiply), `_shrink` (divide), or reindex. For time-series data, **rollover** creates new indices so each one stays well sized."
          ],
          table: {
            head: ["", "Primary shard", "Replica shard"],
            rows: [
              ["Purpose", "Holds and owns a partition of the data", "Copy for failover and read capacity"],
              ["Receives writes", "First, then forwards to replicas", "From its primary"],
              ["Serves searches", "Yes", "Yes"],
              ["Count changeable later", "No (needs split/shrink/reindex)", "Yes, any time"],
              ["Same node as its primary", "—", "Never allowed"]
            ]
          },
          code: {
            src: `PUT /orders-v1/_settings
{ "index": { "number_of_replicas": 2 } }

GET /_cat/shards/orders-v1?v&h=index,shard,prirep,state,docs,store,node

POST /orders-v1/_split/orders-v2
{ "settings": { "index.number_of_shards": 6 } }`
          },
          tips: [
            "Before `_split`/`_shrink` the source index must be made read-only (`index.blocks.write: true`); shrink also needs a copy of every shard on one node.",
            "During a big bulk load, set replicas to 0 and `refresh_interval` to `-1`, then restore them. Re-adding replicas copies segments, which is cheaper than indexing twice."
          ],
          qa: [
            ["What is the difference between a primary and a replica shard?", "A **primary** is the authoritative copy of a data partition; all writes go there first. A **replica** is a copy on another node. Replicas are promoted if the primary fails and also serve searches, so they add **availability and read throughput**, but not write throughput."],
            ["Why can't you change the number of primary shards after index creation?", "Because the target shard is computed as roughly `hash(_routing) % number_of_primary_shards`. Changing the count would move most documents to different shards, so existing docs would not be found.\nYou either `_split` (to a multiple), `_shrink` (to a factor), or reindex into a new index."],
            ["How many shards should an index have?", "Work back from data size: aim for **10–50 GB per shard** and under 200M docs per shard, then benchmark with real queries.\nFor small indices, **1 primary** is often best. For time-series, use **rollover** (e.g. at 50 GB primary shard size) instead of guessing a huge shard count up front. Avoid thousands of tiny shards."]
          ]
        }
      ]
    },
    {
      g: "Storage & Indexing Internals",
      items: [
        {
          id: "inverted-index", t: "The inverted index", level: "basic",
          tldr: "A map from each term to the sorted list of documents (and positions) that contain it.",
          points: [
            "Built per field at index time: text → **analyzer** → terms → for each term a **posting list** of doc IDs, with term frequency and positions.",
            "The **term dictionary** is sorted and has a compact prefix index (an FST) in memory, so finding a term is very fast.",
            "A multi-word AND query **intersects** posting lists; OR **unions** them. Positions make **phrase** and proximity queries possible.",
            "Exact-match fields (`keyword`) are indexed as one term per value. Numbers, dates and geo use **BKD trees** instead, which are good for ranges.",
            "**Doc values** are the opposite, column-oriented structure (doc → value) stored on disk. They power **sorting, aggregations and scripts**.",
            "Segments are **immutable**, so the inverted index is never edited in place; updates and deletes create new data plus a deletion marker."
          ],
          code: {
            title: "Build a tiny inverted index with positions (JS)",
            lang: "js",
            src: `const docs = {
  1: 'The quick brown fox',
  2: 'Quick brown dogs bark',
  3: 'The lazy dog sleeps',
};
const analyze = s => s.toLowerCase().split(/\\W+/).filter(Boolean);

const index = new Map();               // term -> Map(docId -> positions)
for (const [id, text] of Object.entries(docs)) {
  analyze(text).forEach((term, pos) => {
    if (!index.has(term)) index.set(term, new Map());
    const postings = index.get(term);
    if (!postings.has(id)) postings.set(id, []);
    postings.get(id).push(pos);
  });
}
for (const term of [...index.keys()].sort()) {
  const p = [...index.get(term)].map(([id, pos]) => \`\${id}@\${pos.join(',')}\`);
  console.log(term.padEnd(7), p.join(' '));
}

// AND query = intersect posting lists
const search = q => analyze(q)
  .map(t => new Set(index.has(t) ? index.get(t).keys() : []))
  .reduce((a, b) => new Set([...a].filter(x => b.has(x))));
console.log('quick brown ->', [...search('quick brown')]);
console.log('dog ->', [...search('dog')]);`,
            out: `bark    2@3
brown   1@2 2@1
dog     3@2
dogs    2@2
fox     1@3
lazy    3@1
quick   1@1 2@0
sleeps  3@3
the     1@0 3@0
quick brown -> [ '1', '2' ]
dog -> [ '3' ]`
          },
          tips: [
            "Notice `dog` does not find doc 2 (`dogs`). That is what a **stemmer** token filter fixes — analysis decides what can match.",
            "Inverted index answers “which docs contain X?”. Doc values answer “what is the value of field F in doc D?”. Aggregating on a `text` field fails because it has no doc values (`fielddata` is off by default)."
          ],
          qa: [
            ["What is an inverted index?", "A data structure that maps each **term** to a **posting list** of the documents containing it, usually with term frequency and positions. It is “inverted” because a normal (forward) index maps document → words.\nSearch becomes: analyze the query into terms, look them up in the sorted term dictionary, and merge posting lists."],
            ["What are doc values and why do they exist?", "**Doc values** are an on-disk, **columnar** store built at index time: for each doc, the field's value. The inverted index is bad at “give me the value of field X for these 1M docs”, which sorting and aggregations need.\nThey are on by default for keyword, numeric, date, boolean, geo; not available for analyzed `text`."],
            ["How does a phrase query use the inverted index?", "It finds docs that contain **all** the terms (posting list intersection), then checks the stored **positions**: the terms must appear at consecutive positions in order (or within `slop` moves). That's why positions are indexed for `text` fields by default."]
          ],
          hood: {
            impl: "Lucene stores a sorted term dictionary with an in-memory FST prefix index that points to compressed posting lists on disk.",
            diagram: `  field "title"                 posting lists (docId: tf, [positions])
┌───────────────┐
│ term dict     │     ┌──────────────────────────────────────┐
│  (sorted)     │     │                                      │
│  bark   ──────┼────►│ 2:1 [3]                              │
│  brown  ──────┼────►│ 1:1 [2]   2:1 [1]                    │
│  dog    ──────┼────►│ 3:1 [2]                              │
│  quick  ──────┼────►│ 1:1 [1]   2:1 [0]                    │
│  the    ──────┼────►│ 1:1 [0]   3:1 [0]                    │
└───────────────┘     └──────────────────────────────────────┘
  FST in heap           doc IDs delta-encoded & compressed on disk`,
            points: [
              "Posting lists are sorted by doc ID, so intersection uses skip lists and leapfrogging instead of full scans.",
              "Doc IDs are delta-encoded (store gaps, not absolute IDs) and bit-packed, which keeps them small and cache-friendly."
            ]
          }
        },
        {
          id: "segments-nrt", t: "Segments, refresh, flush, merge & translog", level: "mid",
          tldr: "Writes become searchable when a refresh creates a new segment (~1s), durable via the translog, and tidy via background merges.",
          points: [
            "A shard is a Lucene index made of **immutable segments**. New docs go to an **in-memory indexing buffer** and are appended to the **translog**.",
            "**Refresh** (default every **1s**) writes the buffer into a new segment (in the OS file cache) and opens it for search. That gap is why ES is **near real-time (NRT)**.",
            "If `refresh_interval` is not set explicitly, a shard that hasn't been searched for 30s (`index.search.idle.after`) goes **search idle** and skips scheduled refreshes until the next search.",
            "**Flush** = a Lucene **commit** (fsync segments to disk) plus starting a new translog generation, so old translog can be trimmed. ES triggers it automatically based on translog size.",
            "**Translog** (write-ahead log): by default (`index.translog.durability: request`) it is **fsynced before the write is acknowledged**, so acked writes survive a crash and are replayed on recovery.",
            "**Merge**: background process that combines small segments into larger ones and **physically removes deleted docs**. Deletes and updates only mark old versions as deleted until then."
          ],
          table: {
            title: "Refresh vs flush vs merge",
            head: ["Operation", "What happens", "Gives you", "Default trigger"],
            rows: [
              ["Refresh", "Buffer → new segment, opened for search (no fsync)", "Visibility", "Every 1s (if not search idle)"],
              ["Flush", "Lucene commit: fsync segments, roll translog", "Durability of segments; shorter recovery", "Translog size threshold"],
              ["Merge", "Many small segments → fewer big ones; drop deleted docs", "Fewer segments, faster search, reclaimed disk", "Continuous merge policy"],
              ["Translog fsync", "Append + fsync the operation log", "Crash safety for acked writes", "Every request (default)"]
            ]
          },
          code: {
            title: "Tune visibility vs throughput",
            src: `// Bulk load: no refresh, no replicas, then restore
PUT /logs-load/_settings
{ "index": { "refresh_interval": "-1", "number_of_replicas": 0 } }

PUT /logs-load/_settings
{ "index": { "refresh_interval": "30s", "number_of_replicas": 1 } }

// Make one write visible before returning (prefer wait_for over true)
PUT /products/_doc/42?refresh=wait_for
{ "name": "USB-C cable" }

// Read-only index: merge down to 1 segment
POST /logs-2026.01/_forcemerge?max_num_segments=1`
          },
          tips: [
            "`?refresh=true` forces a tiny segment on every call and hurts throughput. `?refresh=wait_for` waits for the next scheduled refresh instead.",
            "Only `_forcemerge` indices that **no longer receive writes**. Force-merging a live index can create huge segments that normal merging won't touch.",
            "`GET /index/_doc/id` is **real-time**: it can read a doc that isn't searchable yet (it refreshes the shard if needed)."
          ],
          qa: [
            ["Why is Elasticsearch called near real-time?", "A new document is only visible to search after a **refresh** writes the in-memory buffer into a new **segment** and opens it. By default that happens every **1 second**, so there is a short delay between indexing and searchability. `GET` by ID is real-time though."],
            ["What is the difference between refresh and flush?", "**Refresh** makes recent writes **searchable** by creating a new segment in the file-system cache; it does not fsync. **Flush** makes segments **durable** with a Lucene commit (fsync) and lets the translog be trimmed.\nRefresh is about visibility, flush is about durability and recovery time."],
            ["What is the translog and why is it needed?", "A per-shard **write-ahead log**. Lucene commits are expensive, so they are rare. Between commits, every acknowledged operation is in the translog, which by default is **fsynced before the client gets a 200**. After a crash, ES replays the translog on top of the last commit, so no acked write is lost.\nSetting `durability: async` (fsync every 5s by default) is faster but can lose recent writes."],
            ["Why doesn't deleting documents free disk space immediately?", "Segments are **immutable**. A delete just sets a bit in the segment's **live-docs** bitmap; an update is delete + new doc. Space is reclaimed only when **merging** rewrites segments without the deleted docs. For time-series data, **delete whole indices** instead of documents."]
          ],
          hood: {
            impl: "Indexing path inside one shard: buffer + translog → refresh → segment in OS cache → flush/commit → merged segments on disk.",
            diagram: `  index request
       │
       ▼
┌──────────────┐  append+fsync  ┌───────────────┐
│  in-memory   │───────────────►│   translog    │ (crash replay)
│  buffer      │                └───────┬───────┘
└──────┬───────┘                        │ trimmed after flush
       │ refresh (1s)                   ▼
       ▼
┌──────────────────────────┐ flush (commit, fsync) ┌──────────────┐
│ new segment, searchable  │──────────────────────►│ segments on  │
│ (OS file cache)          │                       │ disk         │
└──────────────────────────┘                       └──────┬───────┘
                                                          │ merge
                                          ┌───────────────▼──────┐
                                          │ fewer, larger segs;  │
                                          │ deleted docs dropped │
                                          └──────────────────────┘`,
            points: [
              "Each search runs against a **point-in-time set of segments** (a searcher), which is why results are consistent within one request.",
              "Many tiny segments mean more file handles, more heap and slower searches; merges keep the count low."
            ]
          }
        },
        {
          id: "write-read-path", t: "Write path & read path (query then fetch)", level: "adv",
          tldr: "Writes go coordinator → primary → in-sync replicas; searches scatter to one copy of each shard, then gather and fetch.",
          points: [
            "**Write**: the coordinating node computes the shard from `_routing`, forwards to the **primary**; the primary validates and indexes, then forwards to all **in-sync replicas** in parallel and acks once they respond.",
            "`wait_for_active_shards` (default 1) is only a **pre-check** before writing; it doesn't make the write quorum-based. Replicas that fail are removed from the in-sync set by the master.",
            "**Search – query phase**: the coordinator sends the query to **one copy of every shard** (primary or replica, chosen by adaptive replica selection). Each shard returns only the top `from + size` **doc IDs and sort values/scores**.",
            "**Search – fetch phase**: the coordinator merges all shard results into a global order, picks the requested page, and asks only the owning shards for those docs' `_source`.",
            "Scores use **shard-local** term statistics. With few docs or uneven shards this skews ranking; `search_type=dfs_query_then_fetch` gathers global stats first at extra cost.",
            "`GET` by ID skips the scatter: it goes straight to one copy of the shard that owns the routing value."
          ],
          code: {
            title: "Simulate query then fetch over 3 shards (JS)",
            lang: "js",
            src: `// Query-then-fetch across 3 shards for from=2, size=2
const shards = [
  [{ id: 'a', score: 9.1 }, { id: 'b', score: 4.0 }, { id: 'c', score: 1.2 }],
  [{ id: 'd', score: 7.5 }, { id: 'e', score: 6.3 }, { id: 'f', score: 0.4 }],
  [{ id: 'g', score: 8.8 }, { id: 'h', score: 2.2 }]
];
const from = 2, size = 2;

// QUERY phase: each shard returns only (id, score) for its top from+size
const perShard = shards.map(s =>
  [...s].sort((x, y) => y.score - x.score).slice(0, from + size));
console.log('candidates sent to coordinator:', perShard.flat().length);

// coordinator merges into a global order and picks the requested page
const page = perShard.flat().sort((x, y) => y.score - x.score).slice(from, from + size);
console.log('page ids:', page.map(h => h.id).join(','));

// FETCH phase: only these docs' _source is loaded
const source = id => ({ id, title: \`Doc \${id.toUpperCase()}\` });
console.log(page.map(h => source(h.id)));`,
            out: `candidates sent to coordinator: 8
page ids: d,e
[ { id: 'd', title: 'Doc D' }, { id: 'e', title: 'Doc E' } ]`
          },
          tips: [
            "Deep paging cost = `shards × (from + size)` entries on the coordinator. That's the reason for the 10,000 hit limit.",
            "Seeing different scores on the same query between requests? Replicas can have different deleted-doc counts. Use `preference` (e.g. a session ID) to stick a user to the same shard copies."
          ],
          qa: [
            ["Walk me through what happens when you index a document.", "1) Any node receives it and acts as **coordinator**. 2) It computes the shard: `hash(_routing) % primaries` (`_routing` defaults to `_id`). 3) It forwards to the node holding that **primary**. 4) The primary validates against the mapping, indexes into its buffer, and writes the **translog**. 5) It forwards the operation to all **in-sync replicas** in parallel. 6) When they've all acked, the primary acks to the coordinator, which replies to the client. The doc becomes searchable at the next **refresh**."],
            ["Explain query then fetch.", "Search runs in two phases. **Query**: every shard (one copy each) runs the query locally and returns a small priority queue of the top `from + size` doc IDs with scores/sort values. The coordinator **merges** them into the global top N.\n**Fetch**: the coordinator requests the full `_source` only for the docs on the final page. This avoids shipping full documents that won't be returned."],
            ["Why might the same document get different scores in different shards, and how do you fix it?", "BM25 uses **term statistics** (doc frequency, avg field length) that are **local to each shard** by default. A rare term on one shard looks common on another.\nFixes: more data (stats even out), fewer shards for small indices, or `dfs_query_then_fetch`, which first collects global term stats from all shards before scoring."],
            ["Is an Elasticsearch write consistent across replicas?", "The primary waits for **all in-sync replicas** to apply the operation before acking, so an acked write is on every in-sync copy. If a replica fails, the master removes it from the **in-sync set** so it can't be promoted with stale data. Visibility to search still depends on refresh, so reads are near real-time, not linearizable."]
          ],
          hood: {
            impl: "The coordinating node does scatter-gather for search and simple forwarding for writes.",
            diagram: `WRITE                                 SEARCH (query then fetch)
client                                client
  │ PUT /orders/_doc/7                  │ GET /orders/_search
  ▼                                     ▼
┌─────────────┐ hash(_routing)%3     ┌─────────────┐
│ coordinator │──────┐               │ coordinator │── query ──┐
└─────────────┘      ▼               └──┬──────────┘           │
              ┌─────────────┐   ①query  │  ▲ top N ids+scores  │
              │ primary P1  │       ┌───▼──┴┐ ┌──────┐ ┌──────┐◄┘
              └──┬───────┬──┘       │P0/R0  │ │P1/R1 │ │P2/R2 │
        parallel │       │          └───────┘ └──────┘ └──────┘
                 ▼       ▼          ② merge global top N
           ┌────────┐ ┌────────┐    ③ fetch _source for the
           │replica │ │replica │      final page only
           └────────┘ └────────┘
        ack after all in-sync copies`,
            points: [
              "Adaptive replica selection picks the shard copy with the best recent response time and queue size.",
              "Aggregations follow the same scatter-gather: shards compute partial results, the coordinator reduces them."
            ]
          }
        },
        {
          id: "routing", t: "Routing & custom routing", level: "mid",
          tldr: "`shard = hash(_routing) % primaries`; custom routing co-locates related docs so queries hit one shard.",
          points: [
            "By default `_routing` = `_id`, hashed with **Murmur3**. This spreads docs evenly and is why primary count can't change freely.",
            "**Custom routing** (`?routing=tenant42`) puts all docs with the same value on the **same shard**. Searches that pass the same routing value hit **only that shard**.",
            "Use it for **multi-tenant** data, or to keep parent and child docs together (the `join` field requires it).",
            "Risk: **hot shards**. A huge tenant makes one shard much bigger and busier. `index.routing_partition_size` spreads a routing value over a subset of shards.",
            "With custom routing, `_id` is unique only **per shard**; you must pass the same routing for GET, update and delete. Set `_routing: { required: true }` to enforce it."
          ],
          code: [
            {
              title: "Why primaries are fixed, and what custom routing does (JS)",
              lang: "js",
              src: `// Simplified routing: shard = hash(_routing) % number_of_primary_shards
// (Elasticsearch uses Murmur3 on _routing, which defaults to _id)
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const shardFor = (routing, primaries) => hash(routing) % primaries;

const ids = ['order-1', 'order-2', 'order-3', 'order-4', 'order-5'];
console.log('3 shards:', ids.map(id => shardFor(id, 3)).join(' '));
console.log('4 shards:', ids.map(id => shardFor(id, 4)).join(' '));

// custom routing: all of one tenant's docs land on one shard
const docs = [['t42', 'a'], ['t42', 'b'], ['t7', 'c'], ['t42', 'd']];
for (const [tenant, id] of docs) console.log(\`\${id} (tenant \${tenant}) -> shard \${shardFor(tenant, 3)}\`);`,
              out: `3 shards: 0 1 2 0 1
4 shards: 3 0 1 2 3
a (tenant t42) -> shard 0
b (tenant t42) -> shard 0
c (tenant t7) -> shard 1
d (tenant t42) -> shard 0`
            },
            {
              title: "Custom routing in REST",
              src: `PUT /tickets/_doc/1001?routing=tenant42
{ "tenant": "tenant42", "subject": "Login fails" }

GET /tickets/_search?routing=tenant42
{
  "query": {
    "bool": {
      "filter": [ { "term": { "tenant": "tenant42" } } ],
      "must":   [ { "match": { "subject": "login" } } ]
    }
  }
}`
            }
          ],
          tips: [
            "Routing narrows **which shards** are searched, it does not filter documents. Other tenants on the same shard still match, so keep the `term` filter on tenant.",
            "Every doc moved shard when going from 3 to 4 primaries in the demo above — which is exactly why ES refuses to change it in place (`_split` uses a compatible scheme)."
          ],
          qa: [
            ["How does Elasticsearch decide which shard a document goes to?", "It hashes the **routing value** (the `_id` by default) with Murmur3 and takes it modulo the number of primary shards (internally via `number_of_routing_shards`, which allows `_split`). The same formula is used for GET, so no lookup table is needed."],
            ["When would you use custom routing?", "When queries are almost always scoped to one key, e.g. **tenant ID** or user ID. Routing by that key stores related docs on one shard, so searches with `?routing=` touch **one shard instead of all**, which cuts latency and load.\nThe trade-off is uneven shards if some keys are much bigger; `routing_partition_size` or a dedicated index for big tenants can help."],
            ["What breaks if you forget the routing value on GET or delete?", "ES computes the shard from the `_id` instead, which is probably the **wrong shard**, so GET returns not found and delete silently misses. Worse, indexing the same `_id` with different routing creates **duplicates** on different shards. Mark `_routing` as required in the mapping."]
          ]
        }
      ]
    },
    {
      g: "Text Analysis & Mappings",
      items: [
        {
          id: "analyzers", t: "Analyzers: char filters, tokenizers, token filters", level: "mid",
          tldr: "Analysis turns raw text into the terms that are indexed and searched; the pipeline is char filters → 1 tokenizer → token filters.",
          points: [
            "**Character filters** edit the raw string first: `html_strip`, `mapping` (e.g. `&` → `and`), `pattern_replace`.",
            "A **tokenizer** (exactly one) splits text into tokens with positions and offsets: `standard` (Unicode word boundaries), `whitespace`, `keyword` (whole input), `pattern`, `ngram`, `edge_ngram`, `path_hierarchy`.",
            "**Token filters** change, remove or add tokens: `lowercase`, `stop`, `stemmer`/`porter_stem`, `synonym`/`synonym_graph`, `asciifolding`, `edge_ngram`.",
            "Built-in analyzers: `standard` (default: standard tokenizer + lowercase), `simple`, `whitespace`, `keyword`, `stop`, `pattern`, and language analyzers like `english`.",
            "Analysis runs at **index time** and at **search time**. Use `search_analyzer` when they should differ, e.g. edge n-grams at index time for autocomplete but not on the query.",
            "Test with the `_analyze` API before you index real data."
          ],
          code: [
            {
              title: "Analyzer pipeline, step by step (JS)",
              lang: "js",
              src: `// A custom analyzer = char filters -> one tokenizer -> token filters
const charFilters = [s => s.replace(/<[^>]+>/g, ' '), s => s.replace(/&/g, ' and ')];
const tokenizer = s => s.split(/[^A-Za-z0-9']+/).filter(Boolean);
const STOP = new Set(['the', 'a', 'an', 'and', 'of']);
const SYN = { laptops: 'notebook', laptop: 'notebook' };
const tokenFilters = [
  ts => ts.map(t => t.toLowerCase()),
  ts => ts.filter(t => !STOP.has(t)),
  ts => ts.map(t => SYN[t] || t),
  ts => ts.map(t => (t.length > 3 && t.endsWith('s') ? t.slice(0, -1) : t)), // toy stemmer
];
function analyze(text) {
  let s = charFilters.reduce((acc, f) => f(acc), text);
  return tokenFilters.reduce((ts, f) => f(ts), tokenizer(s));
}
console.log(analyze('<p>The FAST Laptops & Chargers</p>'));
console.log(analyze('fast laptop charger'));
// keyword analyzer: whole input is one token, unchanged
const keyword = text => [text];
console.log(keyword('The FAST Laptops'));`,
              out: `[ 'fast', 'notebook', 'charger' ]
[ 'fast', 'notebook', 'charger' ]
[ 'The FAST Laptops' ]`
            },
            {
              title: "Custom analyzer + autocomplete with edge n-grams",
              src: `PUT /catalog
{
  "settings": {
    "analysis": {
      "filter": {
        "autocomplete_filter": { "type": "edge_ngram", "min_gram": 2, "max_gram": 15 }
      },
      "analyzer": {
        "product_text": {
          "type": "custom",
          "char_filter": ["html_strip"],
          "tokenizer": "standard",
          "filter": ["lowercase", "asciifolding", "stop", "porter_stem"]
        },
        "autocomplete": {
          "type": "custom",
          "tokenizer": "standard",
          "filter": ["lowercase", "autocomplete_filter"]
        }
      }
    }
  },
  "mappings": {
    "properties": {
      "description": { "type": "text", "analyzer": "product_text" },
      "name": {
        "type": "text",
        "analyzer": "autocomplete",
        "search_analyzer": "standard"
      }
    }
  }
}

POST /catalog/_analyze
{ "analyzer": "product_text", "text": "<b>Running</b> Shoes & Café" }`
            }
          ],
          tips: [
            "Changing an analyzer on an existing field needs a **reindex**: already-indexed terms don't change.",
            "Prefer `synonym_graph` at **search time**; it handles multi-word synonyms correctly and synonym sets can be updated without reindexing.",
            "Edge n-grams increase index size a lot. For simple prefix autocomplete, also consider `search_as_you_type` or the completion suggester."
          ],
          qa: [
            ["What is an analyzer and what are its parts?", "An **analyzer** converts text into index terms. It has **0+ character filters** (clean the raw string, e.g. strip HTML), **exactly one tokenizer** (split into tokens with positions), and **0+ token filters** (lowercase, remove stop words, stem, add synonyms). The same chain normally runs on the query text too."],
            ["Why might a search for “Running” not find a document containing “runs”?", "Because the indexed terms and the query terms differ. With the `standard` analyzer you get `running` vs `runs`. You need a **stemmer** (e.g. `english` analyzer or `porter_stem`) so both reduce to `run`. Check with `_analyze` on both strings."],
            ["How would you implement search-as-you-type autocomplete?", "Index the field with an **edge n-gram** analyzer (`app` → `ap`, `app`) and search it with a normal `standard` **search_analyzer**, so the user's partial input matches stored prefixes. Alternatives: the `search_as_you_type` field type or the **completion suggester** (FST-based, very fast, prefix only). Add `fuzziness` for typo tolerance."]
          ]
        },
        {
          id: "text-vs-keyword", t: "text vs keyword fields", level: "basic",
          tldr: "`text` is analyzed for full-text relevance; `keyword` is one exact term for filtering, sorting and aggregations.",
          points: [
            "`text`: run through an analyzer into many terms. Supports `match`, phrases, relevance. **No doc values**, so no sort/aggregate by default.",
            "`keyword`: the whole value is one term, case-sensitive. Use for IDs, emails, status, tags, enums. Has doc values for **sort and aggs**.",
            "**Multi-fields** index one JSON value both ways: `title` (text) and `title.keyword` (keyword). Dynamic mapping does this for strings with `ignore_above: 256`.",
            "A `normalizer` is the keyword equivalent of an analyzer (no tokenizer): e.g. lowercase so `term` matches case-insensitively.",
            "Other useful types: `match_only_text` (no positions/scoring stats, smaller — good for logs), `wildcard` (for grep-like matching on long strings), `constant_keyword`."
          ],
          table: {
            head: ["", "text", "keyword"],
            rows: [
              ["Indexed as", "Many analyzed terms", "One exact term"],
              ["Typical query", "`match`, `match_phrase`, `multi_match`", "`term`, `terms`, `prefix`, `range`"],
              ["Relevance scoring", "Yes (BM25)", "Matches score 1 per clause (usually used in filter)"],
              ["Sorting / aggregations", "No (fielddata off)", "Yes (doc values)"],
              ["Case-insensitive", "Yes, via lowercase filter", "Only with a normalizer"],
              ["Example", "Product description, article body", "SKU, email, country code, status"]
            ]
          },
          code: {
            src: `PUT /users
{
  "mappings": {
    "properties": {
      "bio":   { "type": "text" },
      "email": { "type": "keyword", "normalizer": "lowercase" },
      "name":  {
        "type": "text",
        "fields": { "raw": { "type": "keyword", "ignore_above": 256 } }
      }
    }
  }
}

GET /users/_search
{
  "query": { "match": { "name": "jane doe" } },
  "sort":  [ { "name.raw": "asc" } ],
  "aggs":  { "by_name": { "terms": { "field": "name.raw" } } }
}`
          },
          tips: [
            "`term` on a `text` field almost never matches: the stored terms are lowercased tokens, but `term` searches the exact input. Use `match`, or `term` on `.keyword`.",
            "`ignore_above` means longer values are **not indexed** in that keyword field (still kept in `_source`), so they won't match term queries or appear in aggs."
          ],
          qa: [
            ["What is the difference between text and keyword?", "`text` is **analyzed** into terms for full-text search and relevance scoring, but can't be sorted or aggregated by default. `keyword` stores the value as **one exact term** with doc values, for exact filters, sorting and aggregations. If you need both, use a **multi-field**."],
            ["Why does `{\"term\": {\"title\": \"Quick Fox\"}}` return nothing?", "`title` is `text`, so it was indexed as `quick` and `fox`. The `term` query does **no analysis** and looks for the single term `Quick Fox`, which doesn't exist. Use `match` on `title`, or `term` on `title.keyword` for an exact match of the whole string."],
            ["How do you do case-insensitive exact matching on a keyword field?", "Add a **normalizer** with the `lowercase` filter to the keyword field. It is applied both at index time and to `term` queries on that field. Since 7.10, `term` also has a `case_insensitive: true` option."]
          ]
        },
        {
          id: "mappings", t: "Mappings: dynamic vs explicit & mapping explosion", level: "mid",
          tldr: "A mapping is the index schema; dynamic mapping is convenient, explicit mapping is safe for production.",
          points: [
            "**Dynamic mapping** guesses types from the first doc: string → `text` + `.keyword`, integer → `long`, decimal → `float`, `true` → `boolean`, date-looking string → `date`, object → `object`.",
            "`dynamic` setting: `true` (add new fields), `runtime` (add as runtime fields, not indexed), `false` (ignore new fields, keep them in `_source`), `strict` (**reject** docs with unknown fields).",
            "**Explicit mapping**: declare types yourself. You can **add** new fields to an existing mapping, but you **can't change** an existing field's type or analyzer — that needs a reindex.",
            "**Mapping explosion**: unbounded keys (user IDs, timestamps as field names) create thousands of fields, bloating cluster state and heap. Limit: `index.mapping.total_fields.limit` (default **1000**).",
            "Fixes for arbitrary keys: `flattened` type (whole object as keywords), key/value **nested** arrays, `dynamic: false`, or **dynamic templates** to control types.",
            "`object` flattens arrays of objects, losing which values belong together; `nested` indexes each array item as a hidden sub-document to keep them paired (costlier)."
          ],
          table: {
            title: "Handling different JSON shapes",
            head: ["Need", "Mapping choice", "Trade-off"],
            rows: [
              ["Fixed, known fields", "Explicit types + `dynamic: strict`", "Bad docs are rejected, not silently mapped"],
              ["Arbitrary labels/tags map", "`flattened`", "All leaf values are keywords; limited queries"],
              ["Array of objects queried together", "`nested` + `nested` query", "Each item is a hidden doc; slower, more memory"],
              ["Field added later, try before indexing", "Runtime field", "Computed at query time; slower"],
              ["Pattern-based typing", "Dynamic templates", "Rules must be designed up front"]
            ]
          },
          code: [
            {
              title: "Strict mapping, dynamic template, flattened and nested",
              src: `PUT /events
{
  "mappings": {
    "dynamic": "strict",
    "dynamic_templates": [
      { "strings_as_keywords": {
          "match_mapping_type": "string",
          "mapping": { "type": "keyword" } } }
    ],
    "properties": {
      "@timestamp": { "type": "date" },
      "message":    { "type": "match_only_text" },
      "labels":     { "type": "flattened" },
      "meta":       { "type": "object", "dynamic": true },
      "items": {
        "type": "nested",
        "properties": {
          "sku": { "type": "keyword" },
          "qty": { "type": "integer" }
        }
      }
    }
  }
}

PUT /events/_mapping
{ "properties": { "region": { "type": "keyword" } } }`
            },
            {
              title: "Nested query keeps array items paired",
              src: `GET /events/_search
{
  "query": {
    "nested": {
      "path": "items",
      "query": {
        "bool": {
          "filter": [
            { "term":  { "items.sku": "A1" } },
            { "range": { "items.qty": { "gte": 2 } } }
          ]
        }
      }
    }
  }
}`
            }
          ],
          tips: [
            "Dynamic templates only apply to fields that dynamic mapping is allowed to add. Under `strict` at the root, enable `dynamic` on a sub-object (like `meta` above) for them to fire there.",
            "A zip code like `\"01234\"` dynamically mapped as text loses nothing, but a first doc with `\"price\": \"10\"` maps price as text forever. Define mappings before ingesting.",
            "Use **index templates** (`PUT _index_template/...`) so every new daily/rollover index gets the same mapping."
          ],
          qa: [
            ["Dynamic vs explicit mapping — which do you use in production?", "**Explicit**, usually with `dynamic: strict` or `false`. Dynamic mapping is great for exploration, but the first document decides types forever (a numeric string becomes `text`), and unexpected keys can cause **mapping explosion**. Explicit mappings plus index templates give predictable types and analyzers."],
            ["What is mapping explosion and how do you prevent it?", "When documents contain **unbounded field names** (e.g. `{\"user_123\": ...}`), each becomes a new mapped field. Cluster state grows, every node holds it in memory, and updates slow the master. ES caps fields at 1000 by default.\nPrevent it with `dynamic: strict/false`, the `flattened` type, or by modeling as key/value pairs (`[{\"key\": \"user_123\", \"value\": ...}]`)."],
            ["Can you change a field's type in an existing index?", "No. Indexed data was built for the old type (e.g. terms vs BKD points), so ES only lets you **add** fields or change a few safe parameters. To change a type or analyzer: create a new index with the new mapping, **reindex**, and switch an **alias**. A runtime field can cover the gap temporarily."],
            ["Difference between object and nested types?", "An `object` array is **flattened**: `[{name: A, age: 1}, {name: B, age: 2}]` becomes `name: [A, B], age: [1, 2]`, so a query for name A and age 2 wrongly matches. `nested` stores each item as a **separate hidden Lucene doc** so the pairing is kept, and you query it with a `nested` query. Nested is heavier, so use it only when you query fields of the same item together."]
          ]
        }
      ]
    },
    {
      g: "Searching & Relevance",
      items: [
        {
          id: "query-dsl", t: "Query DSL: match, term, range, multi_match, phrase, fuzzy", level: "basic",
          tldr: "Full-text queries analyze the input; term-level queries match exact indexed terms.",
          points: [
            "**Full-text**: `match` (analyze, OR terms by default; `operator: and` or `minimum_should_match` to tighten), `match_phrase` (order + adjacency, `slop` allows gaps), `multi_match` (one query, many fields).",
            "**Term-level**: `term`, `terms`, `range`, `exists`, `prefix`, `wildcard`, `regexp`, `ids`, `fuzzy`. No analysis of the input.",
            "`multi_match` types: `best_fields` (default, best single field wins), `most_fields` (sum across fields), `cross_fields` (treat fields as one big field, good for first+last name), `phrase`, `phrase_prefix`, `bool_prefix`.",
            "Boost fields with `^`: `\"fields\": [\"title^3\", \"body\"]`.",
            "`fuzziness: \"AUTO\"` allows 0 edits for 1–2 chars, 1 edit for 3–5, 2 edits for longer terms (Damerau-Levenshtein, so a swap counts as 1).",
            "`range` works on numbers, dates (with date math like `now-7d/d`) and keywords."
          ],
          code: [
            {
              title: "The common queries",
              src: `GET /products/_search
{ "query": { "match": { "name": { "query": "wireless headphones", "operator": "and" } } } }

GET /products/_search
{ "query": { "match_phrase": { "name": { "query": "noise cancelling", "slop": 1 } } } }

GET /products/_search
{
  "query": {
    "multi_match": {
      "query": "acme headphones",
      "fields": ["name^3", "brand^2", "description"],
      "type": "best_fields"
    }
  }
}

GET /products/_search
{ "query": { "term": { "brand.keyword": "Acme" } } }

GET /products/_search
{ "query": { "range": { "created_at": { "gte": "now-30d/d", "lt": "now/d" } } } }

GET /products/_search
{ "query": { "match": { "name": { "query": "hedphones", "fuzziness": "AUTO" } } } }`
            },
            {
              title: "How fuzziness: AUTO decides a match (Python)",
              lang: "py",
              src: `def osa_distance(a, b):
    """Levenshtein + adjacent transpositions (fuzzy 'transpositions': true)."""
    d = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(len(a) + 1):
        d[i][0] = i
    for j in range(len(b) + 1):
        d[0][j] = j
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                d[i][j] = min(d[i][j], d[i - 2][j - 2] + 1)
    return d[len(a)][len(b)]

def auto_fuzziness(term):
    # fuzziness: AUTO -> 0 edits for 1-2 chars, 1 for 3-5, 2 for more
    return 0 if len(term) <= 2 else 1 if len(term) <= 5 else 2

terms = ["elasticsearch", "search", "serach", "seach", "starch"]
query = "search"
for t in terms:
    dist = osa_distance(query, t)
    print(f"{t:<14} edits={dist}  match={dist <= auto_fuzziness(query)}")`,
              out: `elasticsearch  edits=7  match=False
search         edits=0  match=True
serach         edits=1  match=True
seach          edits=1  match=True
starch         edits=1  match=True`
            }
          ],
          tips: [
            "Leading wildcards (`*phone`) and heavy `regexp` must scan the term dictionary and are slow; use n-grams or the `wildcard` field type instead.",
            "`match` with default OR and no `minimum_should_match` can return lots of weak matches. Tune it for search boxes (e.g. `\"75%\"`).",
            "Fuzzy matching can add false positives like `starch` for `search`; combine it with an exact clause boosted higher."
          ],
          qa: [
            ["What is the difference between match and term queries?", "`match` is a **full-text** query: it runs the field's analyzer on the input, then searches the resulting terms and scores them. `term` is **term-level**: it searches the input as one exact indexed term, with no analysis. Use `match` on `text`, `term` on `keyword`, numbers, dates and booleans."],
            ["match vs match_phrase?", "`match` finds docs containing the terms in **any order and position** (OR by default). `match_phrase` requires all terms in the **same order next to each other**, using indexed positions. `slop` allows a number of position moves, so “quick fox” with slop 1 matches “quick brown fox”."],
            ["What are the multi_match types and when do you use cross_fields?", "`best_fields` scores by the best single field (good when one field should contain all the words), `most_fields` sums scores across fields (same text analyzed different ways), `cross_fields` treats the fields as **one combined field** — ideal for an entity split across fields like `first_name` + `last_name`, so “John Smith” matches across both. There are also phrase variants."],
            ["How does fuzzy search work in Elasticsearch?", "It matches terms within an **edit distance** (insert, delete, substitute, and by default transpose) of the query term. Lucene builds a **Levenshtein automaton** and intersects it with the term dictionary, so it doesn't compare against every term. `fuzziness: AUTO` scales allowed edits by term length; `prefix_length` keeps the first chars exact for speed."]
          ]
        },
        {
          id: "bool-filter-context", t: "bool query, query vs filter context & caching", level: "mid",
          tldr: "Use `must`/`should` for relevance, `filter`/`must_not` for yes/no constraints that skip scoring and can be cached.",
          points: [
            "`bool` combines clauses: **must** (must match, adds score), **should** (optional, adds score), **filter** (must match, **no score**), **must_not** (must not match, no score).",
            "**Query context** answers “how well does it match?” and computes `_score`. **Filter context** answers “does it match?” — yes/no only.",
            "Filter context is faster: no scoring, and frequently used filters on larger segments are kept in the **node query cache** as bitsets.",
            "`should` alone (no `must`/`filter`) means at least one should clause must match. With `must` or `filter` present, `should` clauses are optional boosts unless you set `minimum_should_match`.",
            "The **shard request cache** caches whole results of `size: 0` requests (aggregations, counts) until the next refresh changes the shard.",
            "`constant_score` wraps a filter and gives every hit the same score; `boosting` demotes (rather than excludes) matching docs."
          ],
          table: {
            head: ["Clause", "Must match?", "Affects score?", "Cacheable?"],
            rows: [
              ["`must`", "Yes", "Yes", "No"],
              ["`should`", "Optional*", "Yes", "No"],
              ["`filter`", "Yes", "No", "Yes"],
              ["`must_not`", "Must NOT", "No", "Yes"]
            ]
          },
          code: {
            title: "Typical e-commerce search",
            src: `GET /products/_search
{
  "query": {
    "bool": {
      "must": [
        { "multi_match": { "query": "running shoes", "fields": ["name^2", "description"] } }
      ],
      "should": [
        { "term": { "brand.keyword": { "value": "Acme", "boost": 2 } } },
        { "range": { "rating": { "gte": 4.5 } } }
      ],
      "filter": [
        { "term":  { "in_stock": true } },
        { "terms": { "size": ["42", "43"] } },
        { "range": { "price": { "gte": 50, "lte": 150 } } }
      ],
      "must_not": [
        { "term": { "status": "discontinued" } }
      ]
    }
  }
}`
          },
          tips: [
            "A query with only `filter` clauses returns every hit with `_score: 0`. That's fine for listing pages sorted by another field.",
            "Filters with `now` (no rounding) can't be cached usefully because the value changes every millisecond. Round: `now/m` or `now/d`.",
            "* `should` is required (at least one) only when the bool has no `must`/`filter`, or when you set `minimum_should_match`."
          ],
          qa: [
            ["What is the difference between query context and filter context?", "**Query context** (`must`, `should`, top-level `match`) calculates a relevance `_score` for each hit. **Filter context** (`filter`, `must_not`, `constant_score`) only decides match or no match.\nFilters skip scoring and can be **cached** as bitsets, so they're cheaper. Rule: put full-text relevance in `must`, and exact constraints like status, ranges and tenant in `filter`."],
            ["What is the difference between must and filter?", "Both require the clause to match. `must` **contributes to the score**; `filter` does not and is **cacheable**. A `term` on `status` inside `must` wastes CPU on scoring and adds a constant to every score, which changes nothing useful."],
            ["How does should behave with and without must?", "In a bool with no `must`/`filter`, at least **one** `should` clause must match. If there is a `must` or `filter`, `should` clauses are **optional** and only boost scores of docs that match them. `minimum_should_match` makes it explicit either way."],
            ["What caches does Elasticsearch use for search?", "The **node query cache** (per node, caches filter results as bitsets per segment, LRU), the **shard request cache** (caches full responses of `size: 0` requests like aggregations, invalidated on refresh), and the **OS page cache**, which matters most: ES relies on it to keep segment files in memory. That's why you give the JVM heap at most ~half the RAM."]
          ]
        },
        {
          id: "relevance-scoring", t: "Relevance scoring: TF-IDF vs BM25", level: "adv",
          tldr: "BM25 (default) rewards rare terms and repeated terms, but with saturation and tunable length normalization.",
          points: [
            "**TF** (term frequency): more occurrences in a doc → more relevant. **IDF** (inverse document frequency): rarer terms across the index matter more. **Field length norm**: a match in a short field counts more.",
            "Classic Lucene **TF-IDF** used `sqrt(tf)`, so score kept growing with repetition — easy to game with keyword stuffing.",
            "**BM25** (default since ES 5.0): `idf × tf·(k1+1) / (tf + k1·(1 − b + b·dl/avgdl))`. **k1 = 1.2** controls TF saturation; **b = 0.75** controls how much field length matters.",
            "Lucene's BM25 IDF is `ln(1 + (N − n + 0.5)/(n + 0.5))`, which is never negative.",
            "Final score of a bool = sum of its scoring clauses, times boosts. Use `explain: true` or the `_explain` API to see the breakdown.",
            "Custom ranking: `function_score` (decay by date/distance, `field_value_factor` for popularity), `script_score`, `rank_feature`, or a rescore phase / learning to rank."
          ],
          table: {
            head: ["", "TF-IDF (classic)", "BM25 (default)"],
            rows: [
              ["TF effect", "Grows as `sqrt(tf)` without limit", "Saturates; approaches a ceiling set by k1"],
              ["Length normalization", "Fixed `1/sqrt(length)`", "Tunable with b (0 = off, 1 = full)"],
              ["IDF", "`1 + ln(N/(n+1))`", "`ln(1 + (N−n+0.5)/(n+0.5))`"],
              ["Tuning knobs", "Few", "k1, b per field (custom similarity)"],
              ["Status in ES", "Removed as a built-in similarity", "Default similarity"]
            ]
          },
          code: [
            {
              title: "TF saturation and length normalization (Python)",
              lang: "py",
              src: `import math

N, n = 1000, 10          # docs in index, docs containing the term
avgdl = 100              # average field length (tokens)

def tfidf(tf, dl):
    # classic Lucene: sqrt(tf) * idf^2 * 1/sqrt(length)
    idf = 1 + math.log(N / (n + 1))
    return math.sqrt(tf) * idf * idf / math.sqrt(dl)

def bm25(tf, dl, k1=1.2, b=0.75):
    idf = math.log(1 + (N - n + 0.5) / (n + 0.5))
    return idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * dl / avgdl))

print("tf   tfidf   bm25   (dl=100)")
for tf in (1, 2, 5, 10, 50):
    print(f"{tf:<3} {tfidf(tf, 100):6.2f} {bm25(tf, 100):6.2f}")

print("same tf=3, short vs long field:")
for dl in (20, 100, 500):
    print(f"dl={dl:<4} bm25={bm25(3, dl):.2f}")`,
              out: `tf   tfidf   bm25   (dl=100)
1     3.04   4.56
2     4.29   6.27
5     6.79   8.09
10    9.60   8.95
50   21.47   9.79
same tf=3, short vs long field:
dl=20   bm25=8.64
dl=100  bm25=7.16
dl=500  bm25=3.86`
            },
            {
              title: "Business ranking on top of BM25",
              src: `GET /articles/_search
{
  "explain": false,
  "query": {
    "function_score": {
      "query": { "match": { "body": "kafka consumer lag" } },
      "functions": [
        { "gauss": { "published_at": { "origin": "now", "scale": "30d", "decay": 0.5 } } },
        { "field_value_factor": { "field": "likes", "modifier": "log1p", "factor": 0.1 } }
      ],
      "score_mode": "sum",
      "boost_mode": "multiply"
    }
  }
}`
            }
          ],
          tips: [
            "Scores are only comparable **within one query**. Don't threshold on absolute `_score` values across different queries.",
            "Lucene's implementation drops the constant `(k1 + 1)` factor from the numerator because it doesn't change ranking, so real scores differ from the textbook formula by a constant.",
            "For short fields like titles, consider lowering b, or `norms: false` if length shouldn't matter (also saves memory)."
          ],
          qa: [
            ["How does Elasticsearch calculate relevance?", "By default with **BM25** per matching term, then summed across query clauses with boosts. BM25 combines **IDF** (rare terms count more), **TF with saturation** (repeats help, but less and less), and **field-length normalization** (a hit in a short field counts more). `explain: true` shows each part."],
            ["What is the difference between TF-IDF and BM25?", "Both use TF and IDF. In classic **TF-IDF** the TF part grows without limit (`sqrt(tf)`), and length normalization is fixed. **BM25** **saturates** TF via `k1`, so the 50th occurrence adds almost nothing, and makes length normalization **tunable** via `b` relative to the average field length. That makes it more robust against keyword stuffing and better on mixed-length text."],
            ["What do k1 and b control in BM25?", "**k1** (default 1.2) controls how quickly term-frequency saturates: lower means repeats matter less. **b** (default 0.75) controls length normalization: 0 ignores field length, 1 fully normalizes by length relative to the average. You can set them per field with a custom `similarity`."],
            ["How would you boost newer or more popular documents?", "Wrap the text query in `function_score`: a **decay function** (`gauss`/`exp`/`linear`) on a date for freshness, `field_value_factor` with `log1p` on likes or sales for popularity, combined via `score_mode` and `boost_mode`. For many signals or ML ranking, use `rank_feature` fields, rescoring, or learning to rank."]
          ],
          hood: {
            impl: "BM25 is computed per term per document from posting-list stats (tf) plus per-field norms (length) and index-level stats (N, n, avgdl).",
            diagram: `score(q, d) = Σ  IDF(t) × ──────── tf · (k1 + 1) ────────────
            t∈q               tf + k1 · (1 − b + b · dl / avgdl)

  bm25 contribution
   ▲                         ___________________  ← ceiling ≈ IDF·(k1+1)
   │                 ____----
   │           __---
   │       _--
   │     /            TF-IDF (sqrt) keeps climbing ↗
   │   /
   │ /
   └────────────────────────────────────────────► tf`,
            points: [
              "`dl/avgdl > 1` (longer than average) makes the denominator bigger, so the same tf scores lower.",
              "Norms (field length) are stored per doc in a single byte, so length is approximate."
            ]
          }
        },
        {
          id: "aggregations", t: "Aggregations: bucket, metric, pipeline", level: "mid",
          tldr: "Bucket aggs group docs, metric aggs compute numbers over a group, pipeline aggs compute over other aggs' results.",
          points: [
            "**Bucket**: `terms`, `date_histogram`, `histogram`, `range`, `filters`, `composite`, `geohash_grid`. Buckets can hold sub-aggregations.",
            "**Metric**: `avg`, `sum`, `min`, `max`, `stats`, `value_count`, `cardinality` (approximate, HyperLogLog++), `percentiles` (approximate, TDigest), `top_hits`.",
            "**Pipeline**: take another agg's output via `buckets_path`: `derivative`, `cumulative_sum`, `moving_fn`, `avg_bucket`, `max_bucket`, `bucket_sort`, `bucket_selector`.",
            "Aggregations run on **doc values** over all docs matching the query (not just the returned page). Use `size: 0` when you only need aggs.",
            "`terms` is **approximate** across shards: each shard returns its top `shard_size` buckets, so counts can be off; check `doc_count_error_upper_bound`.",
            "To page through **all** buckets (e.g. every customer), use `composite` with `after_key`, not a huge `terms.size`."
          ],
          code: [
            {
              title: "Terms + avg + pipeline, simulated (JS)",
              lang: "js",
              src: `const products = [
  { cat: 'phone', price: 700 }, { cat: 'phone', price: 900 },
  { cat: 'laptop', price: 1500 }, { cat: 'laptop', price: 1100 },
  { cat: 'laptop', price: 1300 }, { cat: 'tablet', price: 400 },
];
// bucket agg: terms on "cat"; metric sub-agg: avg of "price"
const buckets = new Map();
for (const p of products) {
  const b = buckets.get(p.cat) || { key: p.cat, doc_count: 0, sum: 0 };
  b.doc_count++; b.sum += p.price;
  buckets.set(p.cat, b);
}
const terms = [...buckets.values()]
  .sort((a, b) => b.doc_count - a.doc_count)          // default order: doc_count desc
  .map(b => ({ key: b.key, doc_count: b.doc_count, avg_price: b.sum / b.doc_count }));
console.log(terms);
// pipeline agg: max_bucket works on the output of other aggs, not on docs
const best = terms.reduce((a, b) => (b.avg_price > a.avg_price ? b : a));
console.log('max_bucket(avg_price):', { keys: [best.key], value: best.avg_price });`,
              out: `[
  { key: 'laptop', doc_count: 3, avg_price: 1300 },
  { key: 'phone', doc_count: 2, avg_price: 800 },
  { key: 'tablet', doc_count: 1, avg_price: 400 }
]
max_bucket(avg_price): { keys: [ 'laptop' ], value: 1300 }`
            },
            {
              title: "Same thing in Elasticsearch, plus a time series",
              src: `GET /products/_search
{
  "size": 0,
  "aggs": {
    "by_category": {
      "terms": { "field": "category", "size": 10 },
      "aggs": { "avg_price": { "avg": { "field": "price" } } }
    },
    "priciest_category": {
      "max_bucket": { "buckets_path": "by_category>avg_price" }
    },
    "sales_per_day": {
      "date_histogram": { "field": "sold_at", "calendar_interval": "day" },
      "aggs": {
        "revenue": { "sum": { "field": "price" } },
        "revenue_change": { "derivative": { "buckets_path": "revenue" } }
      }
    },
    "unique_buyers": { "cardinality": { "field": "buyer_id" } },
    "latency_p95":   { "percentiles": { "field": "latency_ms", "percents": [95, 99] } }
  }
}`
            }
          ],
          tips: [
            "Aggregating on a `text` field errors (fielddata disabled). Aggregate on the `.keyword` sub-field.",
            "High-cardinality `terms` aggs with deep sub-aggs can use lots of memory; the `search.max_buckets` limit protects the cluster.",
            "`post_filter` filters hits **after** aggs are computed — used for faceted navigation where facet counts ignore the user's own selection."
          ],
          qa: [
            ["What are the types of aggregations?", "**Bucket** aggs group documents into buckets (terms, date_histogram, range). **Metric** aggs compute values over documents in a bucket (avg, sum, cardinality, percentiles). **Pipeline** aggs take the output of other aggs as input (derivative, cumulative_sum, max_bucket, bucket_sort). Buckets can nest sub-aggs of any type."],
            ["Why can terms aggregation counts be inaccurate?", "Each shard returns only its local top `shard_size` terms. A term that's just below the cut on several shards can be missing or undercounted in the merged result. ES reports `doc_count_error_upper_bound`. Fix by raising `shard_size`, using fewer shards, routing related docs together, or using `composite` to scan all buckets exactly."],
            ["How would you build faceted search (counts per brand, color) next to results?", "Run the text query, add `terms` aggs for each facet on keyword fields, and apply the user's selected facets in `post_filter` so the **hits** are filtered but the **facet counts** still show other options. For multi-select facets, give each facet agg a `filter` with all selections except its own."]
          ]
        },
        {
          id: "pagination", t: "Pagination: from/size, search_after, PIT, scroll", level: "mid",
          tldr: "Use from/size for the first few pages, search_after + PIT for deep or full iteration; scroll is legacy for deep paging.",
          points: [
            "`from` + `size` is simple but each shard must build a queue of `from + size` hits; capped at **10,000** by `index.max_result_window`.",
            "`search_after`: pass the **sort values of the last hit** to get the next page. Cost stays constant per page; needs a **unique tie-breaker** in the sort.",
            "**Point in time (PIT)**: a lightweight snapshot of index state (`POST /index/_pit?keep_alive=1m`). With `search_after`, pages stay consistent even if refreshes happen. PIT adds an implicit `_shard_doc` tie-breaker.",
            "**Scroll**: older API that keeps a search context open. Elastic no longer recommends it for deep pagination; use `search_after` + PIT.",
            "`search_after` can't jump to page 57 — it's for “next page” / infinite scroll and exports. That's also how Google-style UIs avoid deep pages.",
            "Close PITs when done (`DELETE /_pit`); open contexts keep old segments from being deleted."
          ],
          table: {
            head: ["Method", "Random page jump", "Deep paging", "Consistent snapshot", "Use for"],
            rows: [
              ["`from`/`size`", "Yes", "No (≤ 10k)", "No", "UI pages 1–N"],
              ["`search_after`", "No", "Yes", "No (results shift on refresh)", "Infinite scroll"],
              ["`search_after` + PIT", "No", "Yes", "Yes", "Exports, full scans"],
              ["`scroll`", "No", "Yes", "Yes", "Legacy batch jobs"]
            ]
          },
          code: [
            {
              title: "search_after mechanics (JS)",
              lang: "js",
              src: `// search_after: sort by [price asc, id asc]; id is the unique tie-breaker
const docs = [
  { id: 'p1', price: 10 }, { id: 'p2', price: 10 }, { id: 'p3', price: 15 },
  { id: 'p4', price: 15 }, { id: 'p5', price: 20 },
];
const cmp = (a, b) => a[0] - b[0] || a[1].localeCompare(b[1]);
const sorted = docs.map(d => ({ ...d, sort: [d.price, d.id] })).sort((x, y) => cmp(x.sort, y.sort));

function search(size, after) {
  return sorted.filter(d => !after || cmp(d.sort, after) > 0).slice(0, size);
}
let after = null, page = 1;
while (true) {
  const hits = search(2, after);
  if (hits.length === 0) break;
  console.log(\`page \${page++}:\`, hits.map(h => h.id).join(' '), '| next search_after =', JSON.stringify(hits.at(-1).sort));
  after = hits.at(-1).sort;
}`,
              out: `page 1: p1 p2 | next search_after = [10,"p2"]
page 2: p3 p4 | next search_after = [15,"p4"]
page 3: p5 | next search_after = [20,"p5"]`
            },
            {
              title: "PIT + search_after in Elasticsearch",
              src: `POST /orders/_pit?keep_alive=2m
// -> { "id": "46ToAwMD..." }

GET /_search
{
  "size": 1000,
  "query": { "range": { "created_at": { "gte": "2026-01-01" } } },
  "pit":   { "id": "46ToAwMD...", "keep_alive": "2m" },
  "sort":  [ { "created_at": "asc" } ]
}

GET /_search
{
  "size": 1000,
  "query": { "range": { "created_at": { "gte": "2026-01-01" } } },
  "pit":   { "id": "46ToAwMD...", "keep_alive": "2m" },
  "sort":  [ { "created_at": "asc" } ],
  "search_after": [1767225600000, 4294967298]
}

DELETE /_pit
{ "id": "46ToAwMD..." }`
            }
          ],
          tips: [
            "With PIT, don't put an index in the URL — the PIT already knows its indices. The last hit's `sort` array includes the implicit `_shard_doc` value; pass it back as is.",
            "Use the PIT `id` from the **latest** response; it can change between requests.",
            "Don't sort by `_id` as a tie-breaker on big indices (no doc values by default); use a unique keyword field or PIT's `_shard_doc`."
          ],
          qa: [
            ["Why is deep pagination with from/size expensive?", "For `from=9990, size=10`, **every shard** must find its top 10,000 hits and send them to the coordinator, which sorts `shards × 10,000` entries to return 10. Memory and CPU grow with page depth. ES caps `from + size` at 10,000 by default for that reason."],
            ["How does search_after work?", "You sort by one or more fields including a **unique tie-breaker**, then pass the last hit's `sort` values as `search_after` for the next request. Each shard just skips everything before that point, so every page costs the same. It's stateless, but results can shift between pages unless you use a **PIT**."],
            ["What is a point in time and why use it with search_after?", "A **PIT** pins the set of segments as they were when it was opened, so your pages see a **consistent snapshot** even while documents are being indexed. It replaces the main reason people used scroll. It holds resources while open, so set a short `keep_alive` and delete it when done."],
            ["Scroll vs search_after?", "**Scroll** keeps a server-side search context and returns batches via `scroll_id`; it was built for batch export. Elastic now recommends **search_after + PIT** for deep pagination because it's more flexible and doesn't tie the context to a single query session. Neither supports jumping to an arbitrary page."]
          ]
        }
      ]
    },
    {
      g: "Operations & Scale",
      items: [
        {
          id: "reindex-aliases", t: "Reindexing, aliases & zero-downtime mapping changes", level: "adv",
          tldr: "Read and write through an alias, build a new index with the new mapping, reindex, then swap the alias atomically.",
          points: [
            "An **alias** is a named pointer to one or more indices. Apps use the alias (`products`), never the physical name (`products-v3`).",
            "`_aliases` applies multiple add/remove actions **atomically**, so clients never see a moment without an index.",
            "`_reindex` copies docs from a source index (or remote cluster) to a destination, optionally with a query, script or ingest pipeline. It reads `_source`, so `_source` must be enabled.",
            "For large indices run reindex with `wait_for_completion=false` (returns a task), and `slices: auto` to parallelize.",
            "Writes during reindex: either pause writes, **dual-write** to old and new, or replay changes since the start time (from the source DB/CDC) after the swap.",
            "Other tools: `_update_by_query` (re-process docs in place, e.g. pick up a new multi-field), `_delete_by_query`, `_split`/`_shrink`/`_clone`."
          ],
          code: {
            title: "Zero-downtime mapping change",
            src: `// 1. New index with the corrected mapping
PUT /products-v2
{
  "settings": { "number_of_shards": 2, "refresh_interval": "-1", "number_of_replicas": 0 },
  "mappings": { "properties": { "price": { "type": "scaled_float", "scaling_factor": 100 } } }
}

// 2. Copy data (async, parallel)
POST /_reindex?wait_for_completion=false&slices=auto
{
  "source": { "index": "products-v1" },
  "dest":   { "index": "products-v2", "op_type": "create" }
}
GET /_tasks/<task_id>

// 3. Restore settings, then swap the alias atomically
PUT /products-v2/_settings
{ "index": { "refresh_interval": "1s", "number_of_replicas": 1 } }

POST /_aliases
{
  "actions": [
    { "remove": { "index": "products-v1", "alias": "products" } },
    { "add":    { "index": "products-v2", "alias": "products", "is_write_index": true } }
  ]
}`
          },
          tips: [
            "Use **external versioning** (`version_type: external` with the source DB version) when catching up writes so an old copy never overwrites a newer one.",
            "Filtered aliases (`\"filter\": {\"term\": {\"tenant\": \"t1\"}}`) give a per-tenant view of a shared index.",
            "Keep the old index until you've verified counts (`_count`) and run smoke queries; rolling back is just another alias swap."
          ],
          qa: [
            ["How do you change a field's mapping in production with zero downtime?", "From day one, apps use an **alias**. Then: 1) create `index-v2` with the new mapping; 2) `_reindex` from v1 (async, sliced, replicas off); 3) catch up writes that happened during the copy — dual-write, or replay from the source DB/CDC using external versions; 4) restore replicas and refresh; 5) **atomically** swap the alias with one `_aliases` call; 6) verify, then delete v1 later."],
            ["What is an index alias and why use it?", "A secondary name pointing to one or more indices. It decouples clients from physical index names, enabling **atomic switches** (reindexing, blue/green), **filtered views** (per tenant), searching across many indices (`logs` → all daily indices), and a single `is_write_index` target for rollover."],
            ["What does _update_by_query do and when is it enough?", "It re-indexes documents **in place** from their `_source`, optionally with a script. It's enough when the change is **additive** — e.g. you added a new sub-field or multi-field and want existing docs to populate it. It can't change an existing field's type; that needs a new index."]
          ]
        },
        {
          id: "ilm-tiers", t: "ILM, data streams & hot-warm-cold", level: "adv",
          tldr: "Time-series data rolls over into new backing indices and moves to cheaper tiers as it ages, then gets deleted.",
          points: [
            "**Data stream**: an append-only name (e.g. `logs-app-prod`) backed by hidden time-based indices. Docs need `@timestamp`. Writes go to the latest backing index.",
            "**Rollover** creates a new backing index when a condition is met: `max_primary_shard_size` (e.g. 50gb), `max_age`, `max_docs`.",
            "**ILM** (Index Lifecycle Management) phases: **hot** (indexing + frequent search), **warm** (read-only, fewer resources), **cold** (rarely searched, can use searchable snapshots), **frozen** (searchable snapshots, mostly in object storage), **delete**.",
            "Phase actions include `rollover`, `shrink`, `forcemerge`, `allocate`/`migrate` (move to a data tier), `searchable_snapshot`, `readonly`, `downsample`, `delete`.",
            "Hardware: hot nodes = fast SSD and CPU; warm/cold = bigger, cheaper disks; frozen = small local cache over S3/GCS/Azure snapshots.",
            "Deleting a whole old index is instant and cheap; deleting docs by query is slow and leaves tombstones until merge."
          ],
          table: {
            head: ["Tier", "Data age (example)", "Workload", "Storage"],
            rows: [
              ["Hot", "0–7 days", "Indexing + most searches", "Fast SSD, more replicas"],
              ["Warm", "7–30 days", "Read-only, less frequent search", "Cheaper disks, denser nodes"],
              ["Cold", "30–90 days", "Rare search", "Searchable snapshot (fully mounted) or very dense disks"],
              ["Frozen", "90 days–years", "Very rare search, slower is OK", "Partially mounted snapshots in object storage"],
              ["Delete", "After retention", "—", "Removed"]
            ]
          },
          code: {
            title: "ILM policy + index template for a data stream",
            src: `PUT /_ilm/policy/logs-policy
{
  "policy": {
    "phases": {
      "hot": {
        "actions": {
          "rollover": { "max_primary_shard_size": "50gb", "max_age": "1d" }
        }
      },
      "warm": {
        "min_age": "7d",
        "actions": {
          "shrink": { "number_of_shards": 1 },
          "forcemerge": { "max_num_segments": 1 }
        }
      },
      "cold":   { "min_age": "30d", "actions": {} },
      "delete": { "min_age": "90d", "actions": { "delete": {} } }
    }
  }
}

PUT /_index_template/logs-app
{
  "index_patterns": ["logs-app-*"],
  "data_stream": {},
  "template": {
    "settings": { "index.lifecycle.name": "logs-policy", "number_of_shards": 1 },
    "mappings": { "properties": { "@timestamp": { "type": "date" }, "message": { "type": "match_only_text" } } }
  }
}

POST /logs-app-prod/_doc
{ "@timestamp": "2026-12-02T10:00:00Z", "message": "user login ok" }`
          },
          tips: [
            "`min_age` is measured from **rollover** time (or index creation if no rollover), not from the doc's timestamp.",
            "On data tier deployments ILM automatically migrates indices to the matching tier (`migrate` action), so you don't need custom node attributes.",
            "Data streams are append-only: update/delete individual docs via `_update_by_query`/`_delete_by_query` or by targeting the backing index."
          ],
          qa: [
            ["What is ILM and why use it?", "**Index Lifecycle Management** automates what happens to indices as they age: roll over when big or old, shrink and force-merge when they stop receiving writes, move them to cheaper hardware, convert them to searchable snapshots, and finally delete them. It keeps shard sizes healthy and storage costs low without manual jobs."],
            ["Explain hot-warm-cold architecture.", "Nodes are grouped into **data tiers** by hardware. New data lands on **hot** nodes (fast SSDs) where indexing and most queries happen. As data ages, ILM moves indices to **warm** (cheaper, read-only), then **cold/frozen** (searchable snapshots backed by object storage), then deletes them. You pay for fast hardware only for recent data."],
            ["Data stream vs plain index with an alias?", "Both use rollover. A **data stream** is the built-in, opinionated version for append-only time-series: it requires `@timestamp`, manages backing indices and the write index for you, and only allows `create` operations. Use a plain index + alias when you need frequent updates or deletes by ID."]
          ]
        },
        {
          id: "elk-stack", t: "The ELK / Elastic Stack", level: "basic",
          tldr: "Elasticsearch stores and searches, Logstash and Beats/Elastic Agent collect and transform, Kibana visualizes.",
          points: [
            "**E**lasticsearch: storage, search and aggregations. **L**ogstash: server-side pipeline (inputs → filters like grok → outputs). **K**ibana: UI for dashboards, Discover, alerting and management.",
            "**Beats** (Filebeat, Metricbeat, …) are lightweight shippers on hosts. **Elastic Agent** + **Fleet** is the newer single-agent approach managed centrally.",
            "Ingest can also happen inside ES with **ingest pipelines** (grok, dissect, date, geoip, set, rename) on ingest nodes — often replacing Logstash for simple parsing.",
            "Common production setup: shippers → **Kafka** (buffer) → Logstash → Elasticsearch → Kibana. Kafka absorbs spikes and ES outages.",
            "Typical uses: centralized logging, APM, infrastructure metrics, SIEM."
          ],
          table: {
            head: ["Component", "Role", "Runs where"],
            rows: [
              ["Beats / Elastic Agent", "Collect logs, metrics, traces", "On each host / container"],
              ["Logstash", "Heavy transform, enrich, route to many outputs", "Separate servers"],
              ["Ingest pipeline", "Light parsing at index time", "Elasticsearch ingest nodes"],
              ["Elasticsearch", "Store, index, search, aggregate", "Cluster"],
              ["Kibana", "Dashboards, Discover, alerts, admin", "Web app talking to ES"]
            ]
          },
          code: {
            title: "Ingest pipeline that parses a log line",
            src: `PUT /_ingest/pipeline/nginx-access
{
  "processors": [
    { "grok": {
        "field": "message",
        "patterns": ["%{IPORHOST:client.ip} - - \\\\[%{HTTPDATE:ts}\\\\] \\"%{WORD:http.method} %{URIPATHPARAM:url.path} HTTP/%{NUMBER:http.version}\\" %{NUMBER:http.status:int} %{NUMBER:bytes:int}"]
    } },
    { "date":   { "field": "ts", "formats": ["dd/MMM/yyyy:HH:mm:ss Z"], "target_field": "@timestamp" } },
    { "remove": { "field": "ts" } }
  ]
}

POST /_ingest/pipeline/nginx-access/_simulate
{
  "docs": [ { "_source": { "message": "10.0.0.1 - - [02/Dec/2026:10:00:00 +0000] \\"GET /health HTTP/1.1\\" 200 12" } } ]
}`
          },
          tips: [
            "Use Kafka (or another queue) in front of ES for log pipelines so an ES slowdown doesn't make you drop logs at the source.",
            "Parse into **ECS** (Elastic Common Schema) field names like `client.ip` and `http.response.status_code` so dashboards and detections work across sources."
          ],
          qa: [
            ["What is the ELK stack?", "**Elasticsearch** (store/search/analyze), **Logstash** (collect, parse, transform, route), **Kibana** (visualize and manage). With **Beats** added it's called the **Elastic Stack**. It's mainly used for centralized logging, metrics, APM and security analytics."],
            ["Logstash vs ingest pipelines vs Beats?", "**Beats/Elastic Agent** are lightweight collectors on the source host with little processing. **Ingest pipelines** do light parsing inside Elasticsearch at index time, with no extra servers. **Logstash** is a separate, heavier service for complex transforms, enrichment from external sources, buffering, and sending to many outputs. Choose the lightest one that does the job."],
            ["How would you design a logging pipeline for 100 services?", "Agents (Filebeat/Elastic Agent) on each node → **Kafka** for buffering → Logstash or consumers that parse into **ECS** → Elasticsearch **data streams** with an **ILM** policy (hot 7d, warm 30d, delete 90d) and `match_only_text` for messages → Kibana dashboards and alerts. Size shards by rollover (~50 GB), keep mappings explicit to avoid explosion, and sample or drop debug logs at the source."]
          ]
        }
      ]
    },
    {
      g: "Modern Elasticsearch & Ecosystem",
      items: [
        {
          id: "vector-search", t: "Vector search: dense_vector, kNN & hybrid", level: "adv",
          tldr: "Store embeddings in `dense_vector`, find nearest neighbours with HNSW-based kNN, and fuse with BM25 for hybrid search.",
          points: [
            "`dense_vector` stores a fixed-length float vector (`dims`) and a `similarity`: `cosine`, `dot_product`, `l2_norm`, or `max_inner_product`. Recent versions index it for kNN by default using **HNSW** graphs, with quantization options to cut memory.",
            "**Approximate kNN** (top-level `knn` or `knn` query): each shard explores the HNSW graph, keeps `num_candidates` and returns the best `k`. Higher `num_candidates` = better recall, slower.",
            "**Exact kNN**: `script_score` with a vector function over a filtered set — brute force, accurate, fine for small subsets.",
            "kNN supports a `filter` applied **during** the graph search, so you still get `k` results that match the filter.",
            "**Hybrid search** combines lexical (BM25) and semantic (kNN) results. **RRF** (reciprocal rank fusion) merges by rank (`1/(k + rank)`), so the two score scales don't need to be comparable.",
            "`semantic_text` fields can generate embeddings automatically through an inference endpoint; sparse models (ELSER) are another semantic option."
          ],
          code: [
            {
              title: "Mapping, kNN search and hybrid with RRF",
              src: `PUT /docs
{
  "mappings": {
    "properties": {
      "title":     { "type": "text" },
      "category":  { "type": "keyword" },
      "embedding": { "type": "dense_vector", "dims": 384, "similarity": "cosine" }
    }
  }
}

GET /docs/_search
{
  "knn": {
    "field": "embedding",
    "query_vector": [0.12, -0.03, 0.88],
    "k": 10,
    "num_candidates": 100,
    "filter": { "term": { "category": "faq" } }
  },
  "_source": ["title"]
}

GET /docs/_search
{
  "retriever": {
    "rrf": {
      "retrievers": [
        { "standard": { "query": { "match": { "title": "reset password" } } } },
        { "knn": { "field": "embedding", "query_vector": [0.12, -0.03, 0.88],
                   "k": 50, "num_candidates": 200 } }
      ],
      "rank_window_size": 50,
      "rank_constant": 60
    }
  }
}`
            },
            {
              title: "Cosine kNN + RRF fusion (Python)",
              lang: "py",
              src: `import math

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))

query = [0.9, 0.1, 0.3]
docs = {"d1": [0.8, 0.2, 0.4], "d2": [0.1, 0.9, 0.2], "d3": [0.7, 0.0, 0.6]}
knn = sorted(docs, key=lambda d: cosine(query, docs[d]), reverse=True)
for d in knn:
    print(d, round(cosine(query, docs[d]), 3))

# Hybrid: fuse BM25 ranking and kNN ranking with Reciprocal Rank Fusion
bm25 = ["d2", "d1", "d4"]          # lexical result order
def rrf(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0) + 1 / (k + rank)
    return sorted(scores.items(), key=lambda kv: kv[1], reverse=True)

for doc, score in rrf([bm25, knn]):
    print(doc, f"{score:.5f}")`,
              out: `d1 0.984
d3 0.921
d2 0.271
d1 0.03252
d2 0.03227
d3 0.01613
d4 0.01587`
            }
          ],
          tips: [
            "Query vectors must come from the **same model** (and dimension) as the indexed vectors.",
            "HNSW graphs live best in RAM (page cache). Quantization (e.g. int8 or BBQ index options) trades a little accuracy for much less memory.",
            "Vector fields make indexing and merging noticeably more expensive; use bulk loads and avoid frequent updates of vector docs."
          ],
          qa: [
            ["How does vector search work in Elasticsearch?", "You store embeddings in a `dense_vector` field with a similarity function. ES builds an **HNSW** graph per segment. A `knn` search walks the graph from entry points toward vectors closest to the query vector, collecting `num_candidates` per shard and returning the top `k` overall. It's **approximate** — fast, with recall controlled by `num_candidates`."],
            ["What is hybrid search and why use RRF?", "**Hybrid search** runs lexical BM25 (good for exact terms, IDs, rare words) and semantic kNN (good for meaning and paraphrases) and merges them. BM25 scores and cosine similarities have different scales, so adding them is fragile. **RRF** ignores raw scores and sums `1/(k + rank)` from each list, rewarding docs ranked high in either list, with no tuning."],
            ["Approximate vs exact kNN?", "**Approximate** (HNSW) scales to millions of vectors with low latency but may miss some true neighbours. **Exact** (`script_score` brute force) compares the query with every candidate doc, so it's precise but linear in cost. Use exact when a filter narrows the set to a few thousand docs, or for evaluating recall."],
            ["Why does a filtered kNN search sometimes return fewer than k results, and how does ES avoid it?", "If you filter **after** the approximate search (`post_filter`), many of the top-k neighbours may be filtered out. Putting the filter **inside** `knn.filter` makes ES apply it **during** graph exploration, so it keeps searching until it finds `k` matching docs (and falls back to exact search for very selective filters)."]
          ]
        },
        {
          id: "opensearch", t: "OpenSearch fork & choosing a search engine", level: "mid",
          tldr: "OpenSearch is the AWS-led Apache-2.0 fork of Elasticsearch 7.10; APIs are similar but the projects have diverged.",
          points: [
            "In 2021 Elastic moved Elasticsearch and Kibana from Apache 2.0 to **SSPL + Elastic License**. AWS forked the last Apache-2.0 versions (ES 7.10.2, Kibana 7.10.2) as **OpenSearch** and OpenSearch Dashboards.",
            "In 2024 Elastic added **AGPLv3** as an extra license option. OpenSearch moved to the **OpenSearch Software Foundation** under the Linux Foundation.",
            "Core concepts (indices, shards, Query DSL, analyzers, aggregations) are the same; newer features differ (security plugin vs X-Pack, vector engines, ES|QL vs PPL/SQL, retrievers).",
            "Client libraries are **not interchangeable** across major versions; ES 8+ clients check they're talking to Elasticsearch.",
            "Alternatives: **Apache Solr** (also Lucene), **Meilisearch**/**Typesense** (simple, typo-tolerant site search), **PostgreSQL full-text search** (`tsvector`, GIN) when the data is small and already in Postgres, dedicated vector DBs for pure vector workloads."
          ],
          table: {
            head: ["", "Elasticsearch", "OpenSearch"],
            rows: [
              ["Origin", "Elastic N.V. (since 2010)", "Fork of ES 7.10.2 (2021)"],
              ["License", "SSPL / Elastic License 2.0 / AGPLv3", "Apache 2.0"],
              ["Governance", "Elastic", "OpenSearch Software Foundation (Linux Foundation)"],
              ["UI", "Kibana", "OpenSearch Dashboards"],
              ["Managed offerings", "Elastic Cloud (and on cloud marketplaces)", "Amazon OpenSearch Service, others"],
              ["Security", "Built in (basic security in free tier)", "Security plugin, included"]
            ]
          },
          tips: [
            "If an interviewer says “we use AWS Elasticsearch”, that service is now **Amazon OpenSearch Service**; mention that APIs match up to 7.10 and diverge after.",
            "For a small app already on Postgres, built-in full-text search may be enough; adding ES means running and syncing another distributed system."
          ],
          qa: [
            ["What is OpenSearch and why does it exist?", "An open-source fork of **Elasticsearch 7.10.2 and Kibana**, started by AWS in 2021 after Elastic switched to the non-OSI **SSPL/Elastic License**. It stays under **Apache 2.0** and is now governed by the OpenSearch Software Foundation under the Linux Foundation. Core concepts match ES; newer features have diverged."],
            ["Elasticsearch vs Solr?", "Both are built on **Lucene**. ES was designed distributed-first with a JSON REST API, schema-on-write with dynamic mapping, and strong aggregations and observability tooling. Solr uses SolrCloud with ZooKeeper (newer versions are reducing that dependency), has a mature faceting and plugin model and is fully Apache-licensed. Today ES/OpenSearch dominate logs and analytics; Solr remains common in enterprise search."],
            ["When would you not add Elasticsearch to a system?", "When the dataset is small, search needs are simple (exact filters, basic text match) and the data is already in Postgres — **Postgres full-text search** or trigram indexes avoid a second system and sync logic. Also when you need strong transactional consistency on the searched data, or the team can't operate a distributed cluster (then consider a managed service or a simpler engine like Meilisearch/Typesense)."]
          ]
        }
      ]
    }
  ]
});
