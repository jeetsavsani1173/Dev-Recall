/* Dev Recall — Kafka & Message Queues interview cheat sheet.
   Sources consulted: Apache Kafka 4.x documentation, configuration reference and release
   announcements (4.0–4.4), Confluent developer docs (Schema Registry, transactions), RabbitMQ
   docs (exchanges, confirms, prefetch, quorum queues), AWS SQS developer guide (quotas, FIFO,
   DLQs), microservices.io (outbox, saga, CQRS, event sourcing), and common question lists
   (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "messaging",
  module: "backend",
  title: "Kafka & Message Queues",
  sub: "Queues vs logs, Kafka internals, delivery guarantees, RabbitMQ and event-driven patterns",
  lang: "text",
  intro: "Messaging questions show up in almost every backend and system-design round. Interviewers check that you know **why** you would put a broker between services, how Kafka really works (partitions, offsets, replication, consumer groups) and what **delivery guarantees** you actually get. Senior rounds add RabbitMQ vs Kafka vs SQS trade-offs and patterns like outbox, idempotent consumers and sagas. Client code here is illustrative; the small Python/JS/SQL simulations are runnable and verified. Read the 15-minute revision, then use **Quiz** mode and answer out loud.",
  quick: [
    "Async messaging **decouples** services in time, availability and load: the producer does not wait, the consumer can be down, and the broker buffers spikes.",
    "**Point-to-point**: each message goes to one consumer (work queue). **Pub/sub**: each subscriber gets its own copy. Kafka does both with consumer groups.",
    "**Queue** (RabbitMQ, SQS): message is deleted once acked. **Log** (Kafka): records stay for the retention period and each group tracks its own **offset**, so you can replay.",
    "Kafka: **topic** → **partitions** (ordered, append-only logs) → **segments** on disk. Each record has an **offset**. Ordering is guaranteed **only within a partition**.",
    "Each partition has one **leader** and N−1 **followers**. **ISR** = replicas that are caught up. With `acks=all` + `min.insync.replicas=2` + RF 3, one broker can die with no data loss.",
    "Kafka 4.0 (March 2025) removed **ZooKeeper**. Metadata now lives in **KRaft**: a Raft quorum of controllers storing the `__cluster_metadata` log.",
    "Producer: same **key** → same partition (murmur2 hash % partitions). No key → sticky batching across partitions. Changing the partition count remaps keys.",
    "Producer defaults since 3.0: `acks=all` and `enable.idempotence=true` (PID + sequence numbers stop duplicates from retries). `linger.ms` defaults to 5 since 4.0.",
    "A **consumer group** shares the partitions of a topic: each partition goes to exactly one member. More members than partitions = idle members.",
    "**Rebalance** reassigns partitions when members join/leave/time out. Cooperative (incremental) rebalancing and the KIP-848 protocol (`group.protocol=consumer`) avoid stop-the-world pauses.",
    "Commit **after** processing = **at-least-once** (possible duplicates). Commit before = **at-most-once** (possible loss). So make consumers **idempotent**.",
    "**Exactly-once** in Kafka = idempotent producer + transactions (`sendOffsetsToTransaction`) + consumers with `isolation.level=read_committed`. It covers Kafka-to-Kafka only.",
    "Retention: `cleanup.policy=delete` (by time/size, default 7 days) or `compact` (keep the latest value per key; a null value is a **tombstone**).",
    "RabbitMQ: producers publish to an **exchange** (direct, fanout, topic, headers); **bindings** route to **queues**; consumers ack; **prefetch** caps unacked messages.",
    "**Outbox pattern**: write the business row and the event in one DB transaction, then a relay/CDC publishes it. Solves the dual-write problem.",
    "Watch **consumer lag** (log-end offset − committed offset) per partition. Growing lag means consumers are too slow, stuck or rebalancing."
  ],
  groups: [
    {
      g: "Messaging Fundamentals",
      items: [
        {
          id: "why-async", t: "Why asynchronous messaging", level: "basic",
          tldr: "A broker lets services talk without waiting for each other, so they can fail, scale and deploy independently.",
          points: [
            "**Temporal decoupling**: the consumer does not need to be up when the producer sends. The broker stores the message until someone reads it.",
            "**Load levelling**: a spike of 10k requests becomes a queue that workers drain at their own pace instead of overloading a downstream service.",
            "**Fan-out**: one event (`OrderPlaced`) can feed billing, email, analytics and search without the producer knowing about any of them.",
            "**Resilience**: retries, dead-letter queues and replay are built in. A slow consumer does not slow down the user-facing request.",
            "Costs: **eventual consistency**, harder debugging (tracing across hops), duplicates, ordering questions and one more piece of infrastructure to run.",
            "Use sync calls (REST/gRPC) when the caller needs the answer now (e.g. price check). Use messaging for side effects and work that can finish later."
          ],
          table: {
            title: "Sync request vs async message",
            head: ["Aspect", "Synchronous (REST/gRPC)", "Asynchronous (broker)"],
            rows: [
              ["Coupling", "Caller must know and reach the callee", "Producer only knows the topic/exchange"],
              ["Availability", "Callee down → caller fails", "Callee down → messages wait"],
              ["Latency for user", "Sum of every hop", "Only the publish; rest is background"],
              ["Consistency", "Immediate", "Eventual"],
              ["Error handling", "Return an error / retry inline", "Redelivery, retry topics, DLQ"],
              ["Best for", "Queries, commands needing an answer", "Events, background jobs, integration"]
            ]
          },
          tips: [
            "Do not say “messaging makes things faster”. It makes the **request** faster; the total work still happens, just later.",
            "A message broker is not a database replacement, even Kafka. Keep the source of truth clear."
          ],
          qa: [
            ["Why would you introduce a message queue between two services?", "To **decouple** them. The producer can respond to the user as soon as the message is stored, the consumer can be slow or down without losing work, and the broker absorbs traffic spikes (**load levelling**). It also lets several consumers react to the same event without the producer changing."],
            ["What are the downsides of event-driven, async architecture?", "Data becomes **eventually consistent**, so the UI may show stale state. You must handle **duplicates**, ordering and failures (retries, DLQs). Debugging needs correlation ids and distributed tracing. And the broker itself is critical infrastructure to operate and monitor."],
            ["Command vs event message?", "A **command** asks one specific receiver to do something (`ChargeCard`); it can be rejected. An **event** states a fact that already happened (`PaymentCaptured`), in past tense, and any number of subscribers may react. Commands usually go to a queue; events go to a topic."]
          ]
        },
        {
          id: "messaging-models", t: "Point-to-point vs pub/sub, queue vs log", level: "basic",
          tldr: "Point-to-point gives each message to one consumer; pub/sub gives each subscriber a copy. A queue forgets acked messages; a log keeps them for replay.",
          points: [
            "**Point-to-point (work queue)**: many workers compete for messages; each message is processed by **one** of them. Good for spreading jobs.",
            "**Publish/subscribe**: every subscription gets **its own copy** of each message. Good for broadcasting events.",
            "**Queue semantics** (RabbitMQ classic/quorum queues, SQS): the broker tracks each message's state and **deletes it after ack**. Messages are not replayable.",
            "**Log semantics** (Kafka, Pulsar, Kinesis, RabbitMQ Streams): an append-only, ordered log. Records are kept by **retention**, not by consumption; readers just move an **offset**.",
            "Kafka does both models with **consumer groups**: members of one group compete (point-to-point), and different groups each get everything (pub/sub).",
            "Kafka 4.2 made **share groups** (KIP-932, “Queues for Kafka”) production-ready: queue-like per-record acks and many consumers per partition on a normal topic."
          ],
          table: {
            title: "Queue vs log",
            head: ["", "Queue (RabbitMQ / SQS)", "Log (Kafka)"],
            rows: [
              ["After consumption", "Message deleted on ack", "Record stays until retention"],
              ["Consumer position", "Broker tracks each message", "Consumer group tracks one offset per partition"],
              ["Replay", "No (once acked, gone)", "Yes: reset the offset"],
              ["Ordering", "Per queue, breaks with competing consumers/requeue", "Strict per partition"],
              ["Scaling consumers", "Add workers freely", "Up to #partitions per group (classic groups)"],
              ["Per-message ack/retry", "Built in (ack, nack, requeue, DLX)", "No; you commit offsets (share groups add per-record acks)"],
              ["Typical use", "Task/job distribution, RPC, routing", "Event streaming, CDC, analytics, event sourcing"]
            ]
          },
          tips: [
            "“Kafka is a queue” is a red flag answer. Say it is a **distributed commit log** that can be used like a queue or pub/sub.",
            "In RabbitMQ pub/sub, each subscriber needs **its own queue** bound to a fanout/topic exchange."
          ],
          qa: [
            ["Difference between point-to-point and publish/subscribe?", "In **point-to-point**, each message is delivered to exactly one consumer among those competing on a queue. In **pub/sub**, every subscriber receives a copy. In Kafka you choose by group id: same group = share the work, different groups = each gets all records."],
            ["Difference between a message queue and a log-based broker like Kafka?", "A **queue** removes a message once it is acknowledged, and the broker tracks per-message state. A **log** keeps records for a retention period regardless of reads; consumers only store an **offset**. So a log supports **replay**, multiple independent readers at different speeds, and very high throughput through sequential disk I/O. A queue is better at per-message routing, acks and retries."],
            ["Can Kafka behave like a traditional queue?", "Partly. A single consumer group gives competing consumers, but parallelism is capped by the partition count and one slow record blocks its partition. Kafka 4.x **share groups** (production-ready since 4.2) add true queue semantics: several consumers per partition, per-record acknowledge/release/reject and delivery counts."]
          ]
        }
      ]
    },
    {
      g: "Kafka Architecture",
      items: [
        {
          id: "kafka-architecture", t: "Brokers, topics, partitions, offsets & segments", level: "basic",
          tldr: "A topic is split into partitions; each partition is an ordered, append-only log stored as segment files on a broker.",
          points: [
            "**Broker**: one Kafka server. A **cluster** is several brokers; clients connect to any broker via `bootstrap.servers` and learn the rest from metadata.",
            "**Topic**: a named stream of records (`orders`). **Partition**: the unit of ordering, parallelism and storage. Partitions are spread across brokers.",
            "**Offset**: a record's position in its partition (0, 1, 2…). It is unique only **within** that partition.",
            "A **record** has key, value, timestamp, headers. Records are written in **batches**, often compressed.",
            "On disk a partition is a folder of **segments** (`00000000000000000000.log` plus `.index` and `.timeindex`). Only the newest (active) segment is written; old segments are deleted or compacted as a whole.",
            "Speed comes from **sequential appends**, the OS page cache, batching and **zero-copy** (`sendfile`) from page cache to socket."
          ],
          table: {
            title: "Core terms",
            head: ["Term", "Meaning", "Interview hook"],
            rows: [
              ["Topic", "Logical stream", "Like a table name for events"],
              ["Partition", "Ordered log shard", "Ordering + parallelism unit"],
              ["Offset", "Position in a partition", "Consumers commit it"],
              ["Segment", "File chunk of a partition", "Retention deletes whole segments"],
              ["Replica", "Copy of a partition on another broker", "Leader serves writes"],
              ["Consumer group", "Set of consumers sharing a topic", "One partition → one member"]
            ]
          },
          code: {
            title: "CLI basics (illustrative)", lang: "bash",
            src: `# Create a topic with 6 partitions, each copied to 3 brokers
kafka-topics.sh --bootstrap-server localhost:9092 \\
  --create --topic orders --partitions 6 --replication-factor 3 \\
  --config min.insync.replicas=2

# See leader, replicas and ISR for every partition
kafka-topics.sh --bootstrap-server localhost:9092 --describe --topic orders

# Produce with keys ("key:value") and read from the start
kafka-console-producer.sh --bootstrap-server localhost:9092 --topic orders \\
  --property parse.key=true --property key.separator=:
kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic orders \\
  --from-beginning --property print.key=true --property print.offset=true`
          },
          tips: [
            "You can **increase** a topic's partitions but never decrease them, and increasing breaks key → partition mapping for existing keys.",
            "Too many partitions cost memory, file handles and longer failovers. Size from target throughput ÷ per-consumer throughput, with headroom."
          ],
          qa: [
            ["What is a partition and why does Kafka use them?", "A **partition** is an ordered, append-only log that holds part of a topic's data. Partitions let a topic be spread over many brokers (**scalability**), be read by many consumers in parallel (**parallelism**) and be replicated independently (**fault tolerance**). Ordering is only guaranteed inside one partition."],
            ["Why is Kafka so fast even though it writes to disk?", "It only does **sequential appends**, which disks and SSDs handle very fast, and leans on the OS **page cache** instead of its own cache. It batches and compresses records end to end, and sends data from page cache to the network with **zero-copy** (`sendfile`). Consumers mostly read recent data that is still in memory."],
            ["What is a log segment?", "A partition is stored as a series of files called **segments**. Each has a `.log` file plus offset and time **indexes** for fast seeks. Writes go to the active segment; when it reaches `segment.bytes` (1 GiB default) or `segment.ms`, a new one rolls. Retention and compaction work on whole closed segments."],
            ["How do you choose the number of partitions?", "Start from target throughput: partitions ≥ throughput ÷ throughput one consumer (or producer) can handle per partition. Add headroom because adding partitions later remaps keys. Also consider the max consumer parallelism you want and the per-broker partition overhead."]
          ],
          hood: {
            impl: "Partitions are spread across brokers; each partition directory holds segment files, and consumers read by offset.",
            diagram: `Topic "orders" (3 partitions, RF=2)        L = leader, F = follower
┌──────────── Broker 1 ────────────┐ ┌──────────── Broker 2 ────────────┐
│ orders-0 (L)  orders-1 (F)       │ │ orders-1 (L)  orders-2 (F)       │
└──────────────────────────────────┘ └──────────────────────────────────┘
┌──────────── Broker 3 ────────────┐
│ orders-2 (L)  orders-0 (F)       │
└──────────────────────────────────┘

orders-0/ on disk
  00000000000000000000.log  .index  .timeindex   offsets 0..9999 (closed)
  00000000000000010000.log  .index  .timeindex   offsets 10000.. (active)
           ▲ consumer reads offset 10042 → index lookup → file position`,
            points: [
              "The `.index` maps offsets to byte positions sparsely, so a seek is a binary search plus a short scan.",
              "Segment file names are the **base offset** of the first record in that segment.",
              "Since 3.9, **tiered storage** (KIP-405) can move closed segments to object storage like S3 while the broker keeps the recent ones."
            ]
          }
        },
        {
          id: "replication-isr", t: "Replication, leaders, followers & ISR", level: "adv",
          tldr: "Each partition has one leader and several followers; only in-sync replicas can become leader, which is how acks=all avoids data loss.",
          points: [
            "**Replication factor (RF)**: number of copies of each partition, usually 3. One is the **leader**; the rest are **followers** that fetch from it.",
            "Producers write to the leader. Consumers read from the leader by default (or the nearest follower with rack-aware fetching, KIP-392).",
            "**ISR (in-sync replicas)**: leader + followers that caught up within `replica.lag.time.max.ms` (30 s default). Slow followers are dropped from ISR.",
            "**High watermark (HW)**: highest offset copied to all ISR members. Consumers only see records below the HW, so they never read data that could be lost.",
            "`acks=all` waits for the whole current ISR. `min.insync.replicas` (topic/broker setting) says how small the ISR may get before writes with `acks=all` are rejected (`NotEnoughReplicas`).",
            "`unclean.leader.election.enable=false` (default) means an out-of-sync replica may **not** become leader: availability is traded for no data loss."
          ],
          table: {
            title: "Durability settings (RF = 3)",
            head: ["acks", "min.insync.replicas", "Survives", "Risk"],
            rows: [
              ["`0`", "any", "Nothing guaranteed", "Silent loss; fastest"],
              ["`1`", "any", "Follower failure", "Leader dies before replication → loss"],
              ["`all`", "1", "Usually fine", "ISR can shrink to leader only → loss on its crash"],
              ["`all`", "2", "1 broker down, no loss", "Writes fail if 2 brokers down (recommended)"],
              ["`all`", "3", "No loss", "Any single broker down blocks writes"]
            ]
          },
          tips: [
            "`acks=all` alone is not enough. Without `min.insync.replicas=2` the ISR can shrink to just the leader and `all` means “one”.",
            "Followers being out of ISR shows up as **under-replicated partitions**, one of the most important broker alerts."
          ],
          qa: [
            ["What is the ISR and why does it matter?", "The **in-sync replica set** is the leader plus followers that are fully caught up (within `replica.lag.time.max.ms`). With `acks=all` a write is acknowledged once every ISR member has it, and only ISR members can be elected leader. So an acknowledged write survives as long as one ISR member survives."],
            ["What does acks=all with min.insync.replicas=2 and RF=3 give you?", "Every acknowledged write is on at least **two brokers**. One broker can fail with no loss and no downtime. If two are down, producers get `NotEnoughReplicas` errors instead of silently writing to a single copy: Kafka chooses **consistency over availability** for that topic."],
            ["What happens when a partition leader broker dies?", "The **controller** notices (missed heartbeats to the KRaft quorum), picks a new leader from the ISR, bumps the **leader epoch** and publishes the new metadata. Clients get a not-leader error, refresh metadata and retry against the new leader. Followers truncate any records above the high watermark that the new leader does not have."],
            ["What is unclean leader election?", "Allowing a replica that is **not** in the ISR to become leader when no ISR member is alive. The partition comes back online faster, but any records it missed are **lost** for good. It is disabled by default; enable it only for data where availability beats correctness, like metrics."]
          ],
          hood: {
            impl: "The leader tracks each follower's fetch position; the high watermark is the minimum log-end offset across the ISR.",
            diagram: `Partition orders-0, RF=3, min.insync.replicas=2
                 offsets → 0 1 2 3 4 5 6 7
Leader   (B1)    LEO=8     ■ ■ ■ ■ ■ ■ ■ ■
Follower (B2)    LEO=7     ■ ■ ■ ■ ■ ■ ■
Follower (B3)    LEO=4     ■ ■ ■ ■          ← lagging > 30 s → out of ISR
ISR = {B1, B2}          High watermark = 7 (min LEO in ISR)
Consumers can read offsets 0..6; offset 7 is not committed yet.
Producer with acks=all for offset 7 gets its ack once B2 fetches it.`,
            points: [
              "**LEO** (log-end offset) is the next offset a replica will write. HW advances when the slowest ISR member catches up.",
              "Followers learn the HW from fetch responses and truncate to it after a leader change, using the **leader epoch** to find the safe point.",
              "Kafka 4.0 added **Eligible Leader Replicas** (KIP-966, preview): a subset of ISR proven to have data up to the HW, to make elections safer."
            ]
          }
        },
        {
          id: "kraft", t: "KRaft: Kafka without ZooKeeper", level: "mid",
          tldr: "Since Kafka 4.0, cluster metadata is managed by a Raft quorum of Kafka controllers; ZooKeeper is gone.",
          points: [
            "Before: **ZooKeeper** stored metadata (brokers, topics, ACLs) and one broker acted as controller. Two systems to run and secure, and slow controller failover with many partitions.",
            "**KRaft** (KIP-500): a small quorum of **controller** nodes uses the Raft protocol to replicate an internal metadata log, `__cluster_metadata`.",
            "One controller is the **active** controller (Raft leader); the others are hot standbys. Brokers replicate the metadata log and keep it in memory.",
            "Nodes have `process.roles`: `broker`, `controller` or both (**combined** mode, fine for dev). Production usually uses dedicated controllers (3 or 5).",
            "**Kafka 4.0** (March 2025) is the first release that runs only in KRaft. ZooKeeper clusters must migrate on 3.x (3.9 is the bridge release) before upgrading.",
            "Kafka 4.0 also requires Java 17 for brokers and Java 11 for clients."
          ],
          table: {
            title: "ZooKeeper mode vs KRaft",
            head: ["", "ZooKeeper (≤ 3.x)", "KRaft (3.3+ GA, only option in 4.x)"],
            rows: [
              ["Metadata store", "External ZooKeeper ensemble", "`__cluster_metadata` Raft log inside Kafka"],
              ["Controller", "One broker elected through ZK", "Quorum of controllers, one active"],
              ["Failover", "New controller reloads all state from ZK", "Standby already has the log in memory"],
              ["Scale", "Practical limit in the low hundreds of thousands of partitions", "Designed for millions of partitions"],
              ["Ops", "Two systems to secure/upgrade", "One system, one security model"]
            ]
          },
          code: {
            title: "Minimal KRaft node config (illustrative)", lang: "bash",
            src: `# server.properties (combined mode, single dev node)
process.roles=broker,controller
node.id=1
listeners=PLAINTEXT://:9092,CONTROLLER://:9093
controller.listener.names=CONTROLLER
controller.quorum.bootstrap.servers=localhost:9093
log.dirs=/var/lib/kafka

# Format storage once with a cluster id, then start
KAFKA_CLUSTER_ID=$(kafka-storage.sh random-uuid)
kafka-storage.sh format --standalone -t "$KAFKA_CLUSTER_ID" -c server.properties
kafka-server-start.sh server.properties`
          },
          tips: [
            "Controllers need an **odd** count (3 or 5): a Raft quorum needs a majority to elect a leader and commit metadata.",
            "Mentioning ZooKeeper as a current Kafka dependency in a 2025+ interview dates your knowledge."
          ],
          qa: [
            ["What is KRaft and why did Kafka drop ZooKeeper?", "**KRaft** is Kafka's built-in Raft-based metadata quorum. Metadata is an event log (`__cluster_metadata`) replicated to controllers and brokers. It removed a second distributed system, made controller failover near-instant (standbys already have the state) and lets a cluster hold far more partitions. Kafka **4.0** removed ZooKeeper support entirely."],
            ["How do you upgrade a ZooKeeper-based cluster to Kafka 4.x?", "You cannot jump directly. First move to a 3.x release that supports migration (3.9 is the recommended bridge), run the **ZooKeeper-to-KRaft migration** (controllers copy metadata, brokers are rolled into KRaft mode), finish it, and only then upgrade to 4.x."],
            ["Why do controllers come in odd numbers?", "Raft needs a **majority** (quorum) to elect a leader and commit entries. 3 nodes tolerate 1 failure, 5 tolerate 2. A 4th node adds no extra tolerance over 3 but increases the size of the quorum needed."]
          ]
        }
      ]
    },
    {
      g: "Producers & Consumers",
      items: [
        {
          id: "producers", t: "Producers: keys, partitioning, acks, batching, idempotence", level: "mid",
          tldr: "The key decides the partition (and so ordering); acks decide durability; batching decides throughput; idempotence removes retry duplicates.",
          points: [
            "**Partitioning**: explicit partition if given; else if a **key** exists, `murmur2(key) % numPartitions`; else the built-in **sticky** logic fills a batch for one partition before switching (KIP-794).",
            "Choose keys for **ordering** (all events of one order go to one partition) but watch for **hot keys** that overload one partition.",
            "`send()` is async: records go into per-partition **batches** in a buffer; a background sender thread ships them. `batch.size` (16 KB default) and `linger.ms` (5 ms default since 4.0) control batching.",
            "**Compression** (`compression.type` = `gzip`, `snappy`, `lz4`, `zstd`) is applied per batch and stays compressed on the broker.",
            "**Idempotent producer** (default since 3.0): the broker gives the producer an id (PID) and checks a **sequence number** per partition, so a retried batch is written once and in order.",
            "Retries are effectively unlimited, bounded by `delivery.timeout.ms` (2 minutes default). Always handle the send callback or the returned future."
          ],
          table: {
            title: "acks",
            head: ["Setting", "Producer waits for", "Latency", "Loss risk"],
            rows: [
              ["`acks=0`", "Nothing (fire and forget)", "Lowest", "High"],
              ["`acks=1`", "Leader write", "Low", "Leader crash before replication"],
              ["`acks=all` (`-1`)", "All current ISR", "Higher", "None if `min.insync.replicas` ≥ 2"]
            ]
          },
          code: [
            {
              title: "Key → partition, the way Kafka's default partitioner does it", lang: "py",
              src: `def murmur2(data):
    # Port of Kafka's Utils.murmur2 (32-bit, seed 0x9747b28c)
    m, r, M = 0x5bd1e995, 24, 0xFFFFFFFF
    n = len(data)
    h = (0x9747b28c ^ n) & M
    for i in range(0, n - n % 4, 4):
        k = data[i] | data[i + 1] << 8 | data[i + 2] << 16 | data[i + 3] << 24
        k = (k * m) & M
        k ^= k >> r
        k = (k * m) & M
        h = ((h * m) & M) ^ k
    tail, rest = n - n % 4, n % 4
    if rest == 3: h ^= data[tail + 2] << 16
    if rest >= 2: h ^= data[tail + 1] << 8
    if rest >= 1:
        h ^= data[tail]
        h = (h * m) & M
    h ^= h >> 13
    h = (h * m) & M
    h ^= h >> 15
    return h

def partition_for(key, num_partitions):
    return (murmur2(key.encode()) & 0x7FFFFFFF) % num_partitions

signed = murmur2(b"21") - (1 << 32)
print("murmur2('21') =", signed)          # Kafka's own unit-test value
for key in ["user-1", "user-2", "user-3", "user-1"]:
    print(key, "-> partition", partition_for(key, 6))
print("same key, 12 partitions:", partition_for("user-1", 12))`,
              out: `murmur2('21') = -973932308
user-1 -> partition 2
user-2 -> partition 2
user-3 -> partition 5
user-1 -> partition 2
same key, 12 partitions: 8`
            },
            {
              title: "Java producer (illustrative, needs kafka-clients)", lang: "java",
              src: `Properties props = new Properties();
props.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, "localhost:9092");
props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
props.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
props.put(ProducerConfig.ACKS_CONFIG, "all");               // default since 3.0
props.put(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG, true);  // default since 3.0
props.put(ProducerConfig.LINGER_MS_CONFIG, 20);             // wait a bit to fill batches
props.put(ProducerConfig.BATCH_SIZE_CONFIG, 64 * 1024);
props.put(ProducerConfig.COMPRESSION_TYPE_CONFIG, "zstd");

try (Producer<String, String> producer = new KafkaProducer<>(props)) {
    var record = new ProducerRecord<>("orders", "user-42", "{\\"orderId\\":7}");
    producer.send(record, (meta, ex) -> {        // async; callback runs on the I/O thread
        if (ex != null) log.error("send failed", ex);
        else log.info("partition={} offset={}", meta.partition(), meta.offset());
    });
}   // close() flushes outstanding batches`
            }
          ],
          tips: [
            "Adding partitions changes `hash % N`, so the same key lands on a **different partition** afterwards. Over-provision partitions for keyed topics.",
            "Never block or call `flush()` inside the send callback; since 4.1 calling `flush()` there throws to prevent a deadlock.",
            "A `null` key with the old round-robin default made tiny batches; the sticky partitioner fixed that. Don't use random keys just to spread load."
          ],
          qa: [
            ["How does Kafka decide which partition a record goes to?", "If the record names a partition, that is used. Otherwise, if it has a **key**, the default partitioner hashes it with **murmur2** and takes it modulo the partition count, so the same key always goes to the same partition (while the count does not change). Without a key, it uses **sticky partitioning**: fill a batch for one partition, then move on."],
            ["What does the idempotent producer guarantee?", "That **retries do not create duplicates or reorder** records within a partition for one producer session. Each producer gets a **PID**, each batch a per-partition **sequence number**; the broker rejects sequences it has already written. It does not dedupe across producer restarts (use transactions with a `transactional.id` for that) and does not dedupe business-level resends."],
            ["How would you tune a producer for throughput vs latency?", "For **throughput**: raise `linger.ms` (10–50 ms) and `batch.size`, enable `zstd`/`lz4` compression, and keep `acks=all` for safety. For **latency**: small `linger.ms`, but you send more, smaller requests. Monitor `record-queue-time`, batch size and request rate to see the effect."],
            ["What is a hot partition and how do you fix it?", "One partition receives far more traffic than others, usually because of a **skewed key** (a huge tenant). Its consumer lags while others idle. Fixes: a better key, **salting** the hot key (`tenant-1#0..7`) and merging downstream, or a custom partitioner, accepting that ordering per original key is relaxed."]
          ]
        },
        {
          id: "consumer-groups", t: "Consumers, consumer groups & rebalancing", level: "basic",
          tldr: "Consumers in the same group split a topic's partitions between them; a rebalance redistributes partitions when membership changes.",
          points: [
            "A consumer **polls** in a loop. It must call `poll()` at least every `max.poll.interval.ms` (5 min default) or it is kicked out of the group.",
            "Within one **group**, each partition is assigned to exactly **one** member. A member can own several partitions. Extra members beyond the partition count stay **idle**.",
            "Different groups are independent: each has its own offsets and gets every record (pub/sub).",
            "A **group coordinator** (a broker) manages membership. Liveness: heartbeats within `session.timeout.ms` (45 s default) and the poll-interval check.",
            "**Rebalance** triggers: member joins, leaves, crashes, or the topic gets new partitions. Classic **eager** rebalancing revokes everything first (stop-the-world); **cooperative** (`CooperativeStickyAssignor`) moves only what must move.",
            "**KIP-848** (GA in 4.0) moves assignment to the broker and makes it incremental; opt in with `group.protocol=consumer` (the default is still `classic`). **Static membership** (`group.instance.id`) avoids rebalances on quick restarts."
          ],
          table: {
            title: "Assignment strategies (classic protocol)",
            head: ["Assignor", "How", "Note"],
            rows: [
              ["`RangeAssignor`", "Contiguous ranges per topic", "Co-partitions topics; can be uneven"],
              ["`RoundRobinAssignor`", "Deal partitions in turn", "Even, but eager and not sticky"],
              ["`StickyAssignor`", "Balanced and keeps old owners", "Still eager revoke"],
              ["`CooperativeStickyAssignor`", "Sticky + incremental", "Only moved partitions pause"]
            ]
          },
          code: {
            title: "Simulating range vs round-robin assignment", lang: "py",
            src: `def range_assign(partitions, consumers):
    # RangeAssignor idea (one topic): contiguous chunks, first members get the extras
    per, extra = divmod(len(partitions), len(consumers))
    out, start = {}, 0
    for i, c in enumerate(sorted(consumers)):
        size = per + (1 if i < extra else 0)
        out[c] = partitions[start:start + size]
        start += size
    return out

def round_robin(partitions, consumers):
    out = {c: [] for c in sorted(consumers)}
    for i, p in enumerate(partitions):
        out[sorted(consumers)[i % len(consumers)]].append(p)
    return out

parts = ["P0", "P1", "P2", "P3", "P4", "P5", "P6"]
print("range 3 members:", range_assign(parts, ["c1", "c2", "c3"]))
print("round-robin    :", round_robin(parts, ["c1", "c2", "c3"]))
print("c3 leaves      :", range_assign(parts, ["c1", "c2"]))
idle = range_assign(parts[:2], ["c1", "c2", "c3"])
print("2 parts, 3 members:", idle)`,
            out: `range 3 members: {'c1': ['P0', 'P1', 'P2'], 'c2': ['P3', 'P4'], 'c3': ['P5', 'P6']}
round-robin    : {'c1': ['P0', 'P3', 'P6'], 'c2': ['P1', 'P4'], 'c3': ['P2', 'P5']}
c3 leaves      : {'c1': ['P0', 'P1', 'P2', 'P3'], 'c2': ['P4', 'P5', 'P6']}
2 parts, 3 members: {'c1': ['P0'], 'c2': ['P1'], 'c3': []}`
          },
          tips: [
            "Slow processing inside the poll loop is the #1 cause of “rebalance storms”: the member exceeds `max.poll.interval.ms`, is evicted, rejoins, and the cycle repeats. Lower `max.poll.records` or process asynchronously.",
            "A `KafkaConsumer` is **not thread-safe**. Use one consumer per thread, or one poller thread handing work to a pool (and committing carefully)."
          ],
          qa: [
            ["What is a consumer group?", "A set of consumers sharing a **group.id** that together read a topic. Kafka assigns each partition to **one** member, so the group processes the topic in parallel without duplicates, and it stores the group's committed offsets in `__consumer_offsets`. Different groups each read the full topic independently."],
            ["What happens if you have more consumers than partitions?", "The extra consumers get **no partitions** and sit idle (hot standbys). Max parallelism of a classic group is the partition count. To scale further, add partitions, or use share groups which allow many consumers per partition."],
            ["What is a rebalance and why is it a problem?", "A **rebalance** reassigns partitions when the group changes. With the classic eager protocol every member stops, gives up all partitions, and waits for a new assignment, so consumption pauses for the whole group. Fixes: `CooperativeStickyAssignor`, **static membership** for rolling restarts, tuning timeouts, or the new KIP-848 protocol (`group.protocol=consumer`)."],
            ["What is static group membership?", "Setting `group.instance.id` gives a consumer a stable identity. If it restarts within `session.timeout.ms`, it gets its old partitions back **without a rebalance**. Useful for rolling deploys and stateful consumers with local caches."]
          ],
          hood: {
            impl: "The group coordinator is the broker leading the `__consumer_offsets` partition chosen by hashing the group id.",
            diagram: `Topic "orders"          Group "billing" (4 members)   Group "email" (1)
┌────┬────┬────┬────┐   ┌──────────────────────┐      ┌──────────────┐
│ P0 │ P1 │ P2 │ P3 │   │ c1 ◄── P0, P1        │      │ e1 ◄── P0..P3│
└────┴────┴────┴────┘   │ c2 ◄── P2            │      └──────────────┘
         │              │ c3 ◄── P3            │
         │              │ c4 ◄── (idle)        │
         └─ every group └──────────────────────┘
            reads all   one partition → one member inside a group
Each group keeps its own offsets in __consumer_offsets:
  (billing, orders, P0) → 1201     (email, orders, P0) → 980`,
            points: [
              "Classic protocol: members send JoinGroup; one member (the **group leader**) computes the assignment client-side and sends it back via SyncGroup.",
              "KIP-848: members just heartbeat their subscriptions; the **broker** computes a target assignment and moves partitions one member at a time.",
              "Offsets are stored as compacted records keyed by (group, topic, partition), so only the latest commit is kept long term."
            ]
          }
        },
        {
          id: "offset-commits", t: "Offset commits & where to start reading", level: "mid",
          tldr: "The committed offset is the next record a group will read after a restart; when you commit relative to processing decides loss vs duplicates.",
          points: [
            "The consumer stores **the next offset to read** (last processed + 1) in the internal topic `__consumer_offsets`.",
            "**Auto commit** (`enable.auto.commit=true`, default) commits the offsets returned by previous polls every `auto.commit.interval.ms` (5 s). Safe-ish only if you finish processing before the next `poll()`.",
            "**Manual commit**: `commitSync()` blocks and retries; `commitAsync()` does not block or retry (a later commit may already have passed it). Common pattern: async in the loop, sync on shutdown/revoke.",
            "`auto.offset.reset` applies when the group has no committed offset (or it was deleted): `latest` (default) skips history, `earliest` reads from the start, `none` throws.",
            "Commit offsets in `onPartitionsRevoked` of a `ConsumerRebalanceListener` so the next owner does not redo work.",
            "You can also store offsets **in your own database** in the same transaction as the results, then `seek()` on assignment. That gives effectively-once processing for DB sinks."
          ],
          code: [
            {
              title: "Commit timing decides loss vs duplicates", lang: "js",
              src: `// One partition. The consumer process dies in the middle of record 2 ('c').
const log = ['a', 'b', 'c', 'd', 'e'];

function run(order) {
  let committed = 0;           // what the group has stored as "next offset to read"
  const seen = [];
  const steps = order === 'commit-first' ? ['commit', 'process'] : ['process', 'commit'];

  outer: for (let off = committed; off < log.length; off++) {
    for (const [i, step] of steps.entries()) {
      if (off === 2 && i === 1) break outer;   // crash between the two steps
      if (step === 'commit') committed = off + 1;
      else seen.push(log[off]);
    }
  }
  for (let off = committed; off < log.length; off++) seen.push(log[off]);  // restart
  return seen.join('');
}

console.log('commit, then process:', run('commit-first'));   // c is lost
console.log('process, then commit:', run('process-first'));  // c is seen twice`,
              out: `commit, then process: abde
process, then commit: abccde`
            },
            {
              title: "Manual commit loop in Java (illustrative)", lang: "java",
              src: `props.put(ConsumerConfig.GROUP_ID_CONFIG, "billing");
props.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, false);
props.put(ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
props.put(ConsumerConfig.MAX_POLL_RECORDS_CONFIG, 200);

try (KafkaConsumer<String, String> consumer = new KafkaConsumer<>(props)) {
    consumer.subscribe(List.of("orders"));
    while (running) {
        ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(500));
        for (ConsumerRecord<String, String> r : records) {
            handle(r);                          // must be idempotent
        }
        if (!records.isEmpty()) consumer.commitAsync();   // fast path
    }
    consumer.commitSync();                      // final, reliable commit on shutdown
}`
            }
          ],
          tips: [
            "Committing an offset means “everything **before** this is done”. With a thread pool, record 5 may finish before record 3, so only commit up to the lowest unfinished offset.",
            "Committed offsets for an inactive group expire after `offsets.retention.minutes` (7 days default); then `auto.offset.reset` decides where it restarts."
          ],
          qa: [
            ["What is the difference between commitSync and commitAsync?", "`commitSync()` blocks until the broker confirms and **retries** on retriable errors, so it is reliable but adds latency. `commitAsync()` returns immediately and **does not retry**, because an older commit retried late could overwrite a newer one. Typical pattern: async in the loop, sync in `finally` and in `onPartitionsRevoked`."],
            ["Why can auto-commit lose or duplicate messages?", "Auto-commit commits what earlier polls returned on a timer, not what you finished. If you hand records to another thread and crash, they may be committed but never processed (**loss**). If you crash after processing but before the next auto-commit, they are re-read (**duplicates**)."],
            ["A new consumer group starts and sees no messages. Why?", "With no committed offsets, `auto.offset.reset` defaults to `latest`, so it starts at the end and only sees new records. Set it to `earliest` to read history, or reset offsets with `kafka-consumer-groups.sh --reset-offsets --to-earliest`."],
            ["How do you replay a topic for one consumer group?", "Stop the group, then use `kafka-consumer-groups.sh --reset-offsets` with `--to-earliest`, `--to-datetime` or `--shift-by`, plus `--execute`. Or call `seek()`/`seekToBeginning()` from code. Because the log keeps the data, only that group's position changes."]
          ]
        }
      ]
    },
    {
      g: "Guarantees & Data Lifecycle",
      items: [
        {
          id: "ordering", t: "Ordering guarantees", level: "mid",
          tldr: "Kafka keeps order only inside one partition, so related events must share a key and you must avoid reordering on retry.",
          points: [
            "Records in **one partition** are stored and read in offset order. Across partitions there is **no global order**.",
            "To keep per-entity order (all events of order #7), use the entity id as the **key**.",
            "With idempotence enabled, the producer keeps order with up to 5 in-flight requests per connection. Without it, `max.in.flight.requests.per.connection > 1` plus retries can **reorder** batches.",
            "Consumers break order if they process records of one partition in parallel. Parallelise **by key** instead (e.g. Confluent Parallel Consumer, or per-key queues).",
            "A single-partition topic gives global order but caps throughput to one consumer.",
            "RabbitMQ keeps FIFO per queue, but competing consumers, prefetch and **requeue** mean processing order is not guaranteed. SQS FIFO orders per **message group id**."
          ],
          table: {
            title: "Where order can break",
            head: ["Cause", "Effect", "Fix"],
            rows: [
              ["Different keys / no key", "Events spread over partitions", "Key by entity id"],
              ["Retries without idempotence", "Batch 2 lands before retried batch 1", "`enable.idempotence=true`"],
              ["Partition count change", "Key moves to a new partition", "Over-provision; migrate carefully"],
              ["Parallel processing in consumer", "Later record finishes first", "Per-key parallelism"],
              ["Retry topic for failed record", "Later records of same key overtake it", "Block per key or accept out-of-order"]
            ]
          },
          tips: [
            "Design consumers to tolerate some disorder anyway: carry a **version** or timestamp and ignore stale updates.",
            "Moving a failed record to a retry topic trades ordering for availability; say this out loud in design rounds."
          ],
          qa: [
            ["Does Kafka guarantee message ordering?", "Only **within a partition**. Records with the same key go to the same partition, so per-key order is kept (given an idempotent producer and a stable partition count). There is no ordering across partitions of a topic."],
            ["How do you keep order and still scale?", "Key by the entity that needs ordering (account id, order id). Many keys spread over many partitions, so you get parallelism across entities and order within each. Inside a consumer, parallelise per key, not per record."],
            ["Can retries reorder messages in Kafka?", "Without idempotence, yes: with several in-flight requests, batch 1 can fail and be retried after batch 2 succeeds. The **idempotent producer** fixes this using sequence numbers (up to 5 in-flight requests). Without it you would need `max.in.flight.requests.per.connection=1`."]
          ]
        },
        {
          id: "delivery-semantics", t: "Delivery semantics & Kafka transactions", level: "adv",
          tldr: "At-most-once can lose, at-least-once can duplicate, and exactly-once needs idempotence plus transactions (or idempotent side effects).",
          points: [
            "**At-most-once**: commit/ack before processing. Never duplicates; may lose messages on a crash.",
            "**At-least-once**: process, then commit. Never loses; may **duplicate**. The default and most common choice, combined with idempotent consumers.",
            "**Exactly-once (EOS)** in Kafka: idempotent producer + **transactions**. A `read → process → write` loop writes output records **and** the input offsets atomically.",
            "A transactional producer has a `transactional.id`. `initTransactions()` **fences** older instances with the same id (zombie producers) using an epoch.",
            "Consumers must use `isolation.level=read_committed` (default is `read_uncommitted`) to skip aborted data; they read up to the **last stable offset (LSO)**.",
            "EOS covers **Kafka → Kafka**. Side effects outside Kafka (emails, HTTP calls, DB writes) still need idempotency or an outbox. Kafka Streams turns it on with `processing.guarantee=exactly_once_v2`."
          ],
          table: {
            title: "Semantics compared",
            head: ["Guarantee", "How", "Failure result", "Use when"],
            rows: [
              ["At-most-once", "Commit, then process; `acks=0`", "Loss", "Metrics, logs where gaps are fine"],
              ["At-least-once", "Process, then commit; retries", "Duplicates", "Default for business events + idempotent consumer"],
              ["Exactly-once", "Transactions + read_committed", "Neither (inside Kafka)", "Stream processing, financial aggregates"]
            ]
          },
          code: {
            title: "Consume-transform-produce with a transaction (illustrative)", lang: "java",
            src: `producerProps.put(ProducerConfig.TRANSACTIONAL_ID_CONFIG, "payments-tx-1");
consumerProps.put(ConsumerConfig.ISOLATION_LEVEL_CONFIG, "read_committed");
consumerProps.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, false);

producer.initTransactions();                       // fences older "payments-tx-1" producers
while (running) {
    ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(500));
    if (records.isEmpty()) continue;
    producer.beginTransaction();
    try {
        for (ConsumerRecord<String, String> r : records) {
            producer.send(new ProducerRecord<>("payments", r.key(), transform(r.value())));
        }
        // offsets become part of the same atomic transaction
        producer.sendOffsetsToTransaction(nextOffsets(records), consumer.groupMetadata());
        producer.commitTransaction();
    } catch (ProducerFencedException e) {
        producer.close();                          // a newer instance took over
        throw e;
    } catch (KafkaException e) {
        producer.abortTransaction();               // then seek back to last committed offsets
    }
}`
          },
          tips: [
            "“Exactly-once delivery” over a network is impossible in general; what systems offer is **exactly-once processing (effect)** via dedup or atomic commits. Say that distinction.",
            "Transactions add latency (commit markers, coordinator round-trips). Batch several records per transaction."
          ],
          qa: [
            ["Explain at-most-once, at-least-once and exactly-once.", "**At-most-once**: each message is processed zero or one time; you ack before work, so a crash loses it. **At-least-once**: one or more times; you ack after work, so a crash causes a redelivery. **Exactly-once**: the effect happens once, achieved by deduplication or by committing the output and the input position atomically."],
            ["How does Kafka achieve exactly-once semantics?", "Three parts. The **idempotent producer** removes retry duplicates per partition. **Transactions** let a producer write to many partitions and commit consumer offsets atomically; a transaction coordinator writes commit/abort **markers**. Consumers with **`read_committed`** only see committed data. Together a consume-process-produce loop is exactly-once inside Kafka."],
            ["What is a zombie producer and how is it fenced?", "An old instance that is paused (GC, network) while a replacement has started, and then wakes up and writes. With transactions, both use the same `transactional.id`; `initTransactions()` bumps the **producer epoch**, and the broker rejects writes from the older epoch with `ProducerFencedException`."],
            ["Does Kafka exactly-once cover writing to a database?", "No. EOS is about Kafka reads and writes. For a DB sink, either store the consumer offset in the **same DB transaction** as the data, or make the write **idempotent** (upsert by a unique key / processed-message table)."]
          ]
        },
        {
          id: "retention-compaction", t: "Retention & log compaction", level: "basic",
          tldr: "Delete policy drops old segments by time or size; compact policy keeps only the latest record per key.",
          points: [
            "`cleanup.policy=delete` (default): segments older than `retention.ms` (7 days default) or beyond `retention.bytes` (unlimited default) are deleted.",
            "Retention applies to **closed segments**, so data can live a bit longer than the setting while the active segment is open.",
            "`cleanup.policy=compact`: the log cleaner keeps at least the **latest value for every key**. Good for changelogs, current state, and `__consumer_offsets` itself.",
            "A record with a **null value** is a **tombstone**: it marks the key as deleted and is itself removed after `delete.retention.ms` (1 day default).",
            "`compact,delete` combines both: keep latest per key but also drop very old keys.",
            "Offsets never change during compaction; there are just gaps. Consumers must not assume consecutive offsets."
          ],
          code: {
            title: "What compaction keeps", lang: "py",
            src: `# Log compaction keeps the LAST record per key; a None value (tombstone) deletes the key.
log = [
    (0, "user-1", "Ann"),
    (1, "user-2", "Bob"),
    (2, "user-1", "Ann B."),
    (3, "user-3", "Cy"),
    (4, "user-2", None),      # tombstone
    (5, "user-3", "Cyd"),
]

def compact(records):
    last = {}
    for offset, key, value in records:
        last[key] = offset
    return [r for r in records if last[r[1]] == r[0]]

after = compact(log)
for offset, key, value in after:
    print(offset, key, value)
state = {k: v for _, k, v in after if v is not None}
print("table:", state)`,
            out: `2 user-1 Ann B.
4 user-2 None
5 user-3 Cyd
table: {'user-1': 'Ann B.', 'user-3': 'Cyd'}`
          },
          tips: [
            "Compaction is not instant: the active segment is never compacted, and `min.cleanable.dirty.ratio` / `min.compaction.lag.ms` control when it runs. Readers can still see older values.",
            "Records without a key cannot go into a compacted topic; the broker rejects them."
          ],
          qa: [
            ["What is log compaction and when would you use it?", "**Compaction** keeps at least the latest record for each key and removes older versions. Use it when the topic represents **current state** (user profile, config, a table changelog for Kafka Streams or CDC), so a new consumer can rebuild the full state without reading every historical update."],
            ["What is a tombstone in Kafka?", "A record with a key and a **null value**. In a compacted topic it means “delete this key”. The cleaner removes earlier values for that key, keeps the tombstone for `delete.retention.ms` so consumers can see the delete, and then drops it too."],
            ["Can Kafka be used as permanent storage?", "Yes, with `retention.ms=-1` or compaction, and tiered storage makes it cheaper. It suits event sourcing and replay. But it is not a query engine: you still build projections in databases for lookups."]
          ]
        },
        {
          id: "retries-dlt", t: "Retries, poison pills & dead-letter topics", level: "mid",
          tldr: "Retry transient errors with backoff, send messages that keep failing to a dead-letter topic, and never let one bad record block a partition forever.",
          points: [
            "A **poison pill** is a record that always fails (bad format, bug). Endless retry blocks the partition and grows lag.",
            "Split errors: **transient** (timeout, 503, lock) → retry with backoff; **permanent** (deserialization, validation) → straight to the DLT.",
            "**Blocking retry**: retry in place a few times. Keeps order but stalls the partition.",
            "**Non-blocking retry**: publish to `orders-retry-1`, `orders-retry-2` topics with increasing delays, then a **dead-letter topic (DLT/DLQ)**. The main flow continues, but per-key order is lost.",
            "Put the error reason, stack trace, original topic/partition/offset and attempt count in **headers** of the DLT record. Alert on DLT growth and provide a tool to **re-drive** messages.",
            "Built-ins: Spring Kafka `DefaultErrorHandler` + `DeadLetterPublishingRecoverer` or `@RetryableTopic`; Kafka Connect `errors.deadletterqueue.topic.name`; RabbitMQ dead-letter exchanges; SQS redrive policy (`maxReceiveCount`)."
          ],
          code: [
            {
              title: "Non-blocking retry chain (simulation)", lang: "js",
              src: `// Non-blocking retries: main -> retry-1 (1s) -> retry-2 (10s) -> DLT
const topics = ['orders', 'orders-retry-1s', 'orders-retry-10s', 'orders-dlt'];

function handle(msg) {
  if (msg.body === 'bad-json') throw new SyntaxError('cannot parse');   // never fixes itself
  if (msg.body === 'flaky' && msg.attempt < 2) throw new Error('timeout'); // works on 3rd try
  return 'ok';
}

function consume(msg) {
  const trail = [];
  for (let stage = 0; stage < topics.length - 1; stage++) {
    trail.push(topics[stage]);
    try {
      handle(msg);
      return msg.body + ': ' + trail.join(' > ') + ' => done';
    } catch (e) {
      if (e instanceof SyntaxError) break;   // non-retryable: skip straight to DLT
      msg.attempt++;
    }
  }
  return msg.body + ': ' + trail.join(' > ') + ' => ' + topics[3];
}

for (const body of ['good', 'flaky', 'bad-json']) console.log(consume({ body, attempt: 0 }));`,
              out: `good: orders => done
flaky: orders > orders-retry-1s > orders-retry-10s => done
bad-json: orders => orders-dlt`
            },
            {
              title: "Spring Kafka retry topics (illustrative)", lang: "java",
              src: `@RetryableTopic(
    attempts = "4",                                   // 1 try + 3 retries
    backoff = @Backoff(delay = 1000, multiplier = 5.0),
    exclude = { DeserializationException.class, ValidationException.class })
@KafkaListener(topics = "orders", groupId = "billing")
public void onOrder(OrderEvent event) {
    billing.charge(event);                            // throws on transient failure
}

@DltHandler
public void onDeadLetter(OrderEvent event,
                         @Header(KafkaHeaders.EXCEPTION_MESSAGE) String reason) {
    alerts.raise("order went to DLT: " + reason);
}`
            }
          ],
          tips: [
            "Deserialization errors happen **before** your listener; configure an `ErrorHandlingDeserializer` or the consumer will loop on the bad record.",
            "A DLT nobody watches is a silent data-loss bucket. Dashboards + alerts + a replay runbook are part of the design."
          ],
          qa: [
            ["What is a dead-letter queue/topic?", "A separate queue or topic where messages go after they **fail permanently** or exceed the retry limit. It keeps the main flow moving, keeps the failed data for inspection and lets you **re-drive** it after a fix. Store why it failed in headers and alert on it."],
            ["How do you handle a poison-pill message in Kafka?", "Detect it (deserialization error, repeated failure count), stop retrying, publish it with error metadata to a **DLT**, then commit its offset so the partition moves on. For deserialization, use an error-handling deserializer so the bad bytes reach your handler instead of crashing `poll()`."],
            ["Blocking vs non-blocking retries?", "**Blocking**: retry the record in place with backoff; order is kept but the whole partition waits. **Non-blocking**: forward the record to delay/retry topics and continue; throughput stays high but later records with the same key may be processed first. Choose by whether per-key order matters more than latency."]
          ]
        }
      ]
    },
    {
      g: "RabbitMQ & Choosing a Broker",
      items: [
        {
          id: "rabbitmq", t: "RabbitMQ: exchanges, queues & bindings", level: "basic",
          tldr: "Producers publish to an exchange; the exchange type and bindings decide which queues get a copy; consumers read from queues.",
          points: [
            "Model (AMQP 0-9-1): **producer → exchange → (bindings) → queue → consumer**. Producers never write to a queue directly.",
            "**Direct** exchange: routes when the routing key **equals** the binding key. The nameless **default exchange** is direct and binds each queue by its own name.",
            "**Fanout**: copies to every bound queue, ignoring the key. **Topic**: pattern match on dot-separated keys (`*` = one word, `#` = zero or more). **Headers**: match on header values (`x-match=all|any`).",
            "**Queue types**: classic (single node), **quorum** (Raft-replicated, the choice for durable data; classic mirroring was removed in 4.0) and **streams** (append-only log with replay).",
            "Durability needs three things: durable exchange/queue, **persistent** messages (`delivery_mode=2`) and **publisher confirms**.",
            "If nothing matches, the message is dropped unless the publisher sets `mandatory` (returned) or the exchange has an **alternate exchange**."
          ],
          table: {
            title: "Exchange types",
            head: ["Type", "Routes by", "Example"],
            rows: [
              ["Direct", "Exact routing key", "`pdf.render` → render-queue"],
              ["Fanout", "Nothing (broadcast)", "cache-invalidation to every node"],
              ["Topic", "Wildcard pattern on key", "`order.*.eu`, `order.#`"],
              ["Headers", "Header values, `x-match` all/any", "`format=pdf, type=report`"]
            ]
          },
          code: {
            title: "How a topic exchange matches keys (simulation)", lang: "py",
            src: `def matches(binding, routing_key):
    # '*' = exactly one word, '#' = zero or more words (words split on '.')
    def walk(b, r):
        if not b:
            return not r
        if b[0] == "#":
            return any(walk(b[1:], r[i:]) for i in range(len(r) + 1))
        if r and (b[0] == "*" or b[0] == r[0]):
            return walk(b[1:], r[1:])
        return False
    return walk(binding.split("."), routing_key.split("."))

bindings = {
    "eu-orders": "order.*.eu",
    "all-orders": "order.#",
    "audit": "#",
    "payments": "payment.created",
}
for key in ["order.created.eu", "order.created.us", "order", "payment.created"]:
    queues = [q for q, b in bindings.items() if matches(b, key)]
    print(f"{key:18} -> {queues}")`,
            out: `order.created.eu   -> ['eu-orders', 'all-orders', 'audit']
order.created.us   -> ['all-orders', 'audit']
order              -> ['all-orders', 'audit']
payment.created    -> ['audit', 'payments']`
          },
          tips: [
            "`#` alone makes a topic exchange behave like fanout; a key with no wildcards makes it behave like direct.",
            "RabbitMQ 4.x speaks AMQP 1.0 natively as well as 0-9-1; most interview questions still use 0-9-1 terms."
          ],
          qa: [
            ["Explain the RabbitMQ exchange types.", "**Direct** routes to queues whose binding key equals the routing key. **Fanout** copies to all bound queues. **Topic** matches dotted routing keys against patterns with `*` (one word) and `#` (zero or more). **Headers** matches on message headers instead of the key. The default exchange is a direct exchange where the routing key is the queue name."],
            ["What is a binding?", "A rule that links an exchange to a queue (or another exchange), optionally with a **binding key** or header arguments. The exchange uses its bindings to decide which queues get a copy of each message."],
            ["Classic vs quorum queues?", "A **classic** queue lives on one node. A **quorum** queue is replicated with Raft across nodes, survives node loss, and is the recommended type for data you cannot lose. Classic mirrored queues were removed in RabbitMQ 4.0, so quorum queues (or streams) are the HA option."]
          ],
          hood: {
            impl: "The exchange is just a routing table evaluated on publish; queues are the only place messages are stored.",
            diagram: `            routing key "order.created.eu"
┌──────────┐      ┌──────────────────┐ order.*.eu  ┌───────────┐   ┌─────────┐
│ Producer │─────►│ exchange: orders │────────────►│ eu-orders │──►│ worker  │
└──────────┘      │ type:     topic  │ order.#     ├───────────┤   └─────────┘
                  │                  │────────────►│ all-orders│──► analytics
                  └──────────────────┘ #           ├───────────┤
                           │──────────────────────►│ audit     │──► auditor
                           │ unroutable?           └───────────┘
                           └─► alternate exchange / return (mandatory)`,
            points: [
              "Each matching queue gets its **own copy**; a message is stored once per queue.",
              "Exchanges hold no messages, so publishing to an exchange with no bindings simply drops the message.",
              "Topic exchanges cache routing decisions using a trie of binding words, so many bindings stay fast."
            ]
          }
        },
        {
          id: "rabbit-acks-prefetch", t: "RabbitMQ acks, prefetch, confirms & DLX", level: "mid",
          tldr: "Consumers ack each delivery; prefetch limits unacked messages per consumer; publisher confirms make publishing safe; DLX catches rejects.",
          points: [
            "**Consumer acks**: `basic.ack` (done), `basic.nack`/`basic.reject` with `requeue=true` (put back) or `false` (drop or dead-letter). **Auto-ack** = at-most-once.",
            "Unacked messages are redelivered (with `redelivered=true`) if the channel/connection closes. Consumers that hold a delivery too long hit `consumer_timeout` (30 min default) and the channel is closed.",
            "**Prefetch** (`basic.qos`): max unacked messages per consumer/channel. The protocol default `0` means **unlimited**, which can flood one consumer. Typical values are 10–300.",
            "**Publisher confirms**: the broker acks a publish once it is safely stored (and replicated for quorum queues). Without them a publish can be lost silently.",
            "**Dead-letter exchange (DLX)**: set `x-dead-letter-exchange` on a queue; rejected (no requeue), expired (TTL) or over-limit messages are republished there.",
            "Quorum queues count deliveries; since 4.0 the default **delivery limit is 20**, after which the message is dropped or dead-lettered. This stops infinite requeue loops."
          ],
          code: {
            title: "Python (pika) consumer with prefetch, manual ack and DLX (illustrative)", lang: "py",
            src: `import pika

conn = pika.BlockingConnection(pika.ConnectionParameters("localhost"))
ch = conn.channel()
ch.exchange_declare(exchange="orders", exchange_type="topic", durable=True)
ch.exchange_declare(exchange="orders.dlx", exchange_type="fanout", durable=True)
ch.queue_declare(queue="eu-orders", durable=True, arguments={
    "x-queue-type": "quorum",
    "x-dead-letter-exchange": "orders.dlx",
})
ch.queue_bind(queue="eu-orders", exchange="orders", routing_key="order.*.eu")
ch.basic_qos(prefetch_count=20)          # at most 20 unacked messages for this consumer

def on_message(channel, method, properties, body):
    try:
        handle(body)
        channel.basic_ack(delivery_tag=method.delivery_tag)
    except Exception:
        # requeue=False -> message goes to the dead-letter exchange
        channel.basic_nack(delivery_tag=method.delivery_tag, requeue=False)

ch.basic_consume(queue="eu-orders", on_message_callback=on_message)  # manual ack
ch.start_consuming()`
          },
          tips: [
            "`nack(requeue=true)` on a permanent error creates a hot loop: the message comes straight back. Use a delivery limit or DLX.",
            "Prefetch too high → one consumer hoards messages while others idle; too low → round-trip latency limits throughput."
          ],
          qa: [
            ["What is prefetch in RabbitMQ and how do you choose it?", "`basic.qos` **prefetch count** caps how many unacknowledged messages a consumer may hold. It gives fair dispatch and backpressure. Too low and the consumer waits on network round trips; too high (or the default unlimited) and one consumer grabs everything. Start around 10–50 for slow jobs, higher for fast ones, and measure."],
            ["What are publisher confirms?", "A channel mode where the broker sends an **ack** to the publisher once it has taken responsibility for a message (persisted, and replicated for quorum queues), or a **nack** if it could not. It is the publish-side counterpart of consumer acks; without it you cannot know a message reached the broker."],
            ["ack vs nack vs reject?", "`ack` tells the broker the message is done and can be deleted. `reject` refuses one message; `nack` is RabbitMQ's extension that can refuse several at once. Both take `requeue`: true puts it back in the queue, false drops it or sends it to the DLX."]
          ]
        },
        {
          id: "broker-comparison", t: "Kafka vs RabbitMQ vs SQS", level: "basic",
          tldr: "Kafka is a replayable high-throughput log; RabbitMQ is a flexible routing broker; SQS is a fully managed, simple queue.",
          points: [
            "Pick **Kafka** for event streaming, many independent consumers, replay, CDC and stream processing at high throughput.",
            "Pick **RabbitMQ** for task queues, complex routing, per-message acks/TTL/priority, request-reply and lower volume with low latency.",
            "Pick **SQS** (often with SNS for fan-out) on AWS when you want zero ops and a plain work queue.",
            "SQS **standard**: at-least-once, best-effort order, near-unlimited throughput. **FIFO**: ordered per message group, dedup within 5 minutes, lower throughput.",
            "SQS mechanics: **visibility timeout** (30 s default) hides a received message until it is deleted; retention 4 days default, 14 max; max message 1 MiB; **long polling** up to 20 s.",
            "Managed options: Amazon MSK / Confluent Cloud for Kafka, Amazon MQ / CloudAMQP for RabbitMQ."
          ],
          table: {
            title: "At a glance",
            head: ["", "Kafka", "RabbitMQ", "Amazon SQS"],
            rows: [
              ["Model", "Partitioned append-only log", "Exchanges + queues (smart broker)", "Managed queue"],
              ["Consumption", "Pull, offset per group", "Push to consumers with prefetch", "Pull (long polling)"],
              ["After read", "Kept until retention", "Deleted on ack", "Deleted by consumer"],
              ["Replay", "Yes", "Only with streams", "No"],
              ["Ordering", "Per partition", "Per queue (single consumer)", "FIFO per group id; standard none"],
              ["Routing", "By topic + key", "Rich (direct/topic/headers)", "None (use SNS filters)"],
              ["Throughput", "Very high (millions/s per cluster)", "High (tens of thousands/s per queue)", "Standard: nearly unlimited"],
              ["Delivery", "At-least-once; EOS with transactions", "At-least-once with acks + confirms", "Standard at-least-once; FIFO exactly-once processing"],
              ["Ops", "Cluster to run (or MSK/Confluent)", "Cluster to run (or Amazon MQ)", "Serverless"]
            ]
          },
          tips: [
            "“Smart broker, dumb consumer” (RabbitMQ) vs “dumb broker, smart consumer” (Kafka) is a helpful one-liner.",
            "Don't pick Kafka for a simple job queue of 50 msgs/s; the partition model and ops cost don't pay off."
          ],
          qa: [
            ["When would you choose Kafka over RabbitMQ?", "When I need **high throughput**, **replay**, many independent consumer groups reading the same events, long retention, or stream processing (Kafka Streams, Flink, CDC with Debezium). Kafka's log keeps data after reading, so new services can backfill from history."],
            ["When would you choose RabbitMQ over Kafka?", "For **task/work queues** with per-message acks, retries, TTL and priorities, for **complex routing** (topic/headers exchanges), request-reply, and moderate volumes where low latency and flexible delivery matter more than replay."],
            ["How does SQS visibility timeout work?", "When a consumer receives a message, SQS hides it for the **visibility timeout** (30 s default, up to 12 h). If the consumer deletes it in time, it is gone. If not (crash or slow), it becomes visible again and another consumer gets it, which is why SQS is at-least-once. Extend the timeout for long jobs with `ChangeMessageVisibility`."],
            ["SQS standard vs FIFO?", "**Standard** gives nearly unlimited throughput, at-least-once delivery and best-effort ordering, so duplicates and reordering happen. **FIFO** guarantees order within a **message group id** and deduplicates within a 5-minute window, at a lower throughput limit."]
          ]
        }
      ]
    },
    {
      g: "Patterns & Operations",
      items: [
        {
          id: "outbox", t: "Transactional outbox & CDC", level: "adv",
          tldr: "Write the state change and the event to the same database in one transaction, then publish the event from there.",
          points: [
            "**Dual-write problem**: `db.save(order); kafka.send(event)` is two systems with no shared transaction. A crash between them leaves the DB and events inconsistent.",
            "**Outbox**: insert the event into an `outbox` table in the **same local transaction** as the business change. Either both commit or neither does.",
            "A **relay** publishes outbox rows: either a poller (`SELECT … WHERE published_at IS NULL`) or **CDC** that tails the DB log (Debezium + its outbox event router).",
            "The relay may publish a row twice (crash after send, before marking), so it is **at-least-once**. Consumers must be idempotent; include a unique event id.",
            "Use the aggregate id as the Kafka **key** so events for one entity stay ordered.",
            "Clean the table regularly (delete published rows) or let CDC read inserts and delete immediately."
          ],
          code: {
            title: "Outbox in one transaction (SQLite)", lang: "sql",
            src: `CREATE TABLE orders (id INTEGER PRIMARY KEY, item TEXT, status TEXT);
CREATE TABLE outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  aggregate_id INTEGER, event_type TEXT, payload TEXT,
  published_at TEXT            -- NULL until the relay has sent it
);

-- 1. Business change + event in ONE local transaction
BEGIN;
INSERT INTO orders VALUES (42, 'book', 'PLACED');
INSERT INTO outbox (aggregate_id, event_type, payload)
VALUES (42, 'OrderPlaced', '{"orderId":42,"item":"book"}');
COMMIT;

-- 2. The relay polls unpublished rows in order ...
SELECT id, event_type, payload FROM outbox WHERE published_at IS NULL ORDER BY id;

-- 3. ... sends them to the broker, then marks them as published
UPDATE outbox SET published_at = '2026-01-01T10:00:00Z' WHERE id = 1;
SELECT COUNT(*) AS pending FROM outbox WHERE published_at IS NULL;`,
            out: `id  event_type   payload                     
--  -----------  ----------------------------
1   OrderPlaced  {"orderId":42,"item":"book"}
pending
-------
0`
          },
          tips: [
            "Publishing the event first and then writing the DB has the same problem in reverse (event for an order that does not exist).",
            "The **inbox** pattern is the mirror image on the consumer side: store incoming message ids in the same transaction as the handling."
          ],
          qa: [
            ["What is the dual-write problem?", "Updating two systems (a database and a broker) without a shared transaction. If the service crashes after the DB commit but before the publish, the event is lost; in the other order, you publish an event for a change that never committed. Retries alone do not fix it."],
            ["How does the transactional outbox pattern work?", "In the same DB transaction as the business change, insert an event row into an **outbox table**. A separate **relay** (polling or CDC like Debezium) reads new rows and publishes them to the broker, then marks or deletes them. Atomicity comes from the local DB transaction; delivery is at-least-once, so consumers dedupe by event id."],
            ["Polling publisher vs CDC for the outbox?", "**Polling** is simple and needs no extra infra, but adds DB load and latency and needs care with ordering and locking across relay instances. **CDC** (Debezium reading the WAL/binlog) has low latency, keeps commit order and does not query the table, but adds Kafka Connect and Debezium to operate."]
          ],
          hood: {
            impl: "Atomicity comes from one local transaction; delivery comes from a separate relay with at-least-once semantics.",
            diagram: `┌──────────── Order Service ────────────┐
│ BEGIN                                 │
│   INSERT INTO orders …                │
│   INSERT INTO outbox (event) …        │
│ COMMIT  (both or neither)             │
└───────────────────┬───────────────────┘
                    │ WAL / binlog  or  SELECT … WHERE unpublished
                    ▼
          ┌───────────────────┐   key = aggregate id   ┌──────────────┐
          │ Relay / Debezium  │───────────────────────►│ Kafka topic  │
          └───────────────────┘   (may resend on crash)└──────┬───────┘
                                                              ▼
                              idempotent consumers (dedupe by event id)`,
            points: [
              "Debezium's outbox event router maps columns like aggregate id and type to the Kafka key and topic.",
              "Ordering: one relay per partition of the outbox (or CDC, which follows commit order) keeps per-aggregate order."
            ]
          }
        },
        {
          id: "idempotent-consumers", t: "Idempotent consumers", level: "mid",
          tldr: "Since at-least-once delivery means duplicates, make handling a message twice have the same effect as handling it once.",
          points: [
            "Duplicates come from producer retries without idempotence, consumer crashes before commit, rebalances, outbox relays and SQS visibility timeouts.",
            "**Naturally idempotent** operations: `SET status = 'PAID'`, upserts, deletes by id. Not idempotent: `balance = balance + 50`, sending an email, inserting with a generated id.",
            "**Dedup table**: store each processed **message id** with a unique constraint, in the same DB transaction as the side effect. A duplicate insert fails, so you skip the work.",
            "**Version checks**: carry an aggregate version or sequence; ignore events with a version ≤ the one already applied.",
            "For external calls, pass an **idempotency key** to the downstream API (most payment APIs support this).",
            "Expire dedup rows after a window longer than the maximum redelivery delay to keep the table small."
          ],
          code: {
            title: "Dedup table makes a non-idempotent update safe (SQLite)", lang: "sql",
            src: `CREATE TABLE processed_messages (message_id TEXT PRIMARY KEY);
CREATE TABLE balance (account TEXT PRIMARY KEY, amount INTEGER);
INSERT INTO balance VALUES ('acc-1', 100);

-- The same "credit 50" message (id m-1) is delivered twice.
-- Each delivery runs in one transaction; changes() is 1 only if the id was new.
BEGIN;
INSERT OR IGNORE INTO processed_messages VALUES ('m-1');
UPDATE balance SET amount = amount + 50 WHERE account = 'acc-1' AND changes() = 1;
COMMIT;

BEGIN;
INSERT OR IGNORE INTO processed_messages VALUES ('m-1');   -- duplicate: ignored
UPDATE balance SET amount = amount + 50 WHERE account = 'acc-1' AND changes() = 1;
COMMIT;

SELECT account, amount FROM balance;
SELECT COUNT(*) AS processed FROM processed_messages;`,
            out: `account  amount
-------  ------
acc-1    150   
processed
---------
1`
          },
          tips: [
            "The dedup insert and the business write **must** be in one transaction; otherwise a crash between them recreates the problem.",
            "Use a producer-assigned event id (UUID) for dedup, not the Kafka offset, which changes if the event is republished."
          ],
          qa: [
            ["What is an idempotent consumer and why do you need one?", "A consumer where processing the same message more than once has the **same effect** as processing it once. Most brokers give **at-least-once** delivery, so duplicates are normal (retries, rebalances, crashes). Idempotency is what turns at-least-once delivery into effectively-once processing."],
            ["How do you implement idempotency for a 'credit account' event?", "Give each event a unique id. In one DB transaction, insert the id into a `processed_messages` table with a primary key, and apply the credit only if the insert succeeded. A redelivery hits the unique constraint and is skipped. Alternatively, record credits as rows keyed by event id and compute the balance from them."],
            ["Can you rely on Kafka's idempotent producer instead?", "No. It only removes duplicates caused by **producer retries** within one session. Consumer-side duplicates from crashes, rebalances or a service re-publishing the same business event are not covered."]
          ]
        },
        {
          id: "saga-es-cqrs", t: "Saga, event sourcing & CQRS", level: "adv",
          tldr: "A saga replaces a distributed transaction with local steps plus compensations; event sourcing stores events as the source of truth; CQRS splits write and read models.",
          points: [
            "**Saga**: a business transaction across services is a sequence of **local transactions**. If a step fails, run **compensating** actions for completed steps (refund, release stock).",
            "**Choreography**: services react to each other's events; no central brain. Simple for 2–4 steps, hard to follow as it grows.",
            "**Orchestration**: a saga orchestrator (state machine, e.g. Temporal, Camunda or a custom service) sends commands and tracks state. Easier to reason about and monitor.",
            "Sagas give **ACD without I**: other transactions can see intermediate state. Use semantic locks (status `PENDING`), commutative updates or re-reads.",
            "**Event sourcing**: store every state change as an immutable event; current state = fold of the events. Gives audit trail and time travel; needs snapshots and event versioning.",
            "**CQRS**: separate the **command** (write) model from **query** (read) models. Read models are projections updated from events, so they are **eventually consistent**."
          ],
          table: {
            title: "Choreography vs orchestration",
            head: ["", "Choreography", "Orchestration"],
            rows: [
              ["Control", "Distributed, event-driven", "Central orchestrator"],
              ["Coupling", "Services know events of others", "Services know only the orchestrator's commands"],
              ["Visibility", "Flow is implicit, spread out", "Flow is explicit in one place"],
              ["Risk", "Cyclic dependencies, hard debugging", "Orchestrator becomes a bottleneck/god service"],
              ["Fits", "Few steps, simple flows", "Many steps, complex compensation"]
            ]
          },
          code: {
            title: "Event sourcing: state is a fold over events; a projection is a read model", lang: "py",
            src: `from functools import reduce

# Write side: an append-only list of events is the source of truth.
events = [
    {"type": "AccountOpened", "id": "acc-1", "owner": "Ann"},
    {"type": "MoneyDeposited", "id": "acc-1", "amount": 100},
    {"type": "MoneyWithdrawn", "id": "acc-1", "amount": 30},
    {"type": "MoneyDeposited", "id": "acc-1", "amount": 5},
]

def apply(state, e):
    if e["type"] == "AccountOpened":
        return {"owner": e["owner"], "balance": 0, "version": 1}
    delta = e["amount"] if e["type"] == "MoneyDeposited" else -e["amount"]
    return {**state, "balance": state["balance"] + delta, "version": state["version"] + 1}

print("current :", reduce(apply, events, None))
print("as of v2:", reduce(apply, events[:2], None))   # time travel = replay a prefix

# Read side (CQRS): a projection built from the same events, shaped for one query.
deposits = {}
for e in events:
    if e["type"] == "MoneyDeposited":
        deposits[e["id"]] = deposits.get(e["id"], 0) + e["amount"]
print("deposits view:", deposits)`,
            out: `current : {'owner': 'Ann', 'balance': 75, 'version': 4}
as of v2: {'owner': 'Ann', 'balance': 100, 'version': 2}
deposits view: {'acc-1': 105}`
          },
          tips: [
            "Compensations must be **idempotent** and should not fail permanently; if they can, you need manual intervention paths.",
            "Kafka is a good event **transport** for event sourcing but a weak event **store** for per-aggregate reads with optimistic concurrency; dedicated stores (EventStoreDB) or a DB table are common."
          ],
          qa: [
            ["What is the saga pattern and why use it instead of 2PC?", "A **saga** splits a cross-service transaction into local transactions, each publishing an event or reply; on failure, earlier steps are undone with **compensating transactions**. Two-phase commit needs all participants and a coordinator to lock resources and be available at once, which does not scale and is unsupported by most brokers and NoSQL stores."],
            ["Choreography vs orchestration sagas?", "In **choreography** each service listens for events and emits its own, so the flow emerges from subscriptions. In **orchestration** a coordinator tells each service what to do and handles failures. Choreography is looser but hard to trace; orchestration is explicit and easier to change for long flows."],
            ["What is event sourcing?", "Persisting an entity as the **sequence of events** that changed it instead of its latest state. Current state is rebuilt by replaying (with **snapshots** for speed). You get a full audit log, time travel and easy new projections, at the cost of event schema evolution, eventual consistency of reads and a learning curve."],
            ["What is CQRS and does it require event sourcing?", "**Command Query Responsibility Segregation** uses separate models for writes and reads, often separate stores, with read models updated asynchronously. It does **not** require event sourcing, but they pair well because events naturally feed projections."]
          ]
        },
        {
          id: "schema-registry", t: "Schemas: Schema Registry, Avro & Protobuf", level: "mid",
          tldr: "Messages are a contract; a schema registry stores versioned schemas and enforces compatibility so producers can evolve without breaking consumers.",
          points: [
            "Without schemas, a renamed JSON field silently breaks consumers. Schemas make the contract explicit and payloads compact.",
            "**Schema Registry** (Confluent, Apicurio, AWS Glue): stores schemas per **subject** (by default `<topic>-value`), assigns ids and checks compatibility on register.",
            "Wire format (Confluent): magic byte `0` + 4-byte **schema id** + binary payload. Consumers fetch and cache the schema by id.",
            "**Avro**: JSON-defined schema, compact binary, reader/writer schema resolution; add fields **with defaults** for safe evolution.",
            "**Protobuf**: field **numbers** identify fields; never reuse or change a number, mark removed ones `reserved`. Adding fields is safe.",
            "Compatibility modes: **BACKWARD** (default; new schema reads old data, upgrade consumers first), **FORWARD** (old schema reads new data, upgrade producers first), **FULL** (both), plus `_TRANSITIVE` variants and `NONE`."
          ],
          table: {
            title: "Compatibility modes",
            head: ["Mode", "Guarantee", "Safe changes", "Deploy first"],
            rows: [
              ["BACKWARD", "New readers read old data", "Delete fields, add optional fields", "Consumers"],
              ["FORWARD", "Old readers read new data", "Add fields, delete optional fields", "Producers"],
              ["FULL", "Both directions", "Add/delete optional fields only", "Any order"],
              ["NONE", "No checks", "Anything", "Coordinate manually"]
            ]
          },
          code: [
            {
              title: "Avro schema with a safely added field", lang: "json",
              src: `{
  "type": "record",
  "name": "OrderPlaced",
  "namespace": "com.shop.events",
  "fields": [
    { "name": "orderId",  "type": "string" },
    { "name": "amount",   "type": { "type": "bytes", "logicalType": "decimal", "precision": 10, "scale": 2 } },
    { "name": "currency", "type": "string", "default": "EUR" },
    { "name": "coupon",   "type": ["null", "string"], "default": null }
  ]
}`
            },
            {
              title: "Protobuf evolution rules",
              src: `syntax = "proto3";
package shop.events;

message OrderPlaced {
  reserved 3;                 // was "string note = 3;" - number may never be reused
  reserved "note";
  string order_id = 1;
  int64  amount_cents = 2;
  string currency = 4;        // new field: old readers just ignore it
}`
            }
          ],
          tips: [
            "BACKWARD only checks against the **previous** version; use `BACKWARD_TRANSITIVE` if consumers may read very old data (long retention, replay).",
            "Put the event type and version in headers or the schema name so consumers can route different event types on one topic."
          ],
          qa: [
            ["Why use a schema registry with Kafka?", "It turns message formats into **versioned contracts**. Producers register schemas, the registry rejects incompatible changes, and each message carries only a small **schema id** instead of the full schema. Consumers deserialize safely even as producers evolve, and teams can see what is on each topic."],
            ["Backward vs forward compatibility?", "**Backward**: consumers using the **new** schema can read data written with the old one, so you upgrade consumers first. **Forward**: consumers on the **old** schema can read data from the new one, so producers can upgrade first. **Full** means both."],
            ["Avro vs Protobuf vs JSON for events?", "**JSON** is readable and flexible but large and unvalidated unless you add JSON Schema. **Avro** is compact, has strong schema resolution and is the traditional Kafka choice. **Protobuf** is compact, has great multi-language codegen and is common when teams already use gRPC. Both binary formats need the schema to decode."]
          ]
        },
        {
          id: "backpressure-lag", t: "Backpressure & monitoring consumer lag", level: "adv",
          tldr: "When consumers can't keep up, slow the intake instead of falling over, and watch lag per partition to catch it early.",
          points: [
            "**Backpressure** = a slow consumer can signal or force the producer side to slow down. Brokers give natural buffering, but buffers are finite.",
            "Kafka is **pull-based**: the consumer only takes what it asks for (`max.poll.records`, `fetch.max.bytes`). Use `pause()`/`resume()` on partitions when internal queues are full, while still calling `poll()`.",
            "RabbitMQ: **prefetch** bounds in-flight work; when memory/disk alarms fire, the broker **blocks publishers** (flow control). Queue length limits can reject or dead-letter overflow.",
            "Producer side: `buffer.memory` full → `send()` blocks up to `max.block.ms`, then throws. Broker **quotas** can throttle clients.",
            "**Consumer lag** per partition = log-end offset − committed offset. Watch both the **value** and the **trend**; constant lag is fine, rising lag is not.",
            "Tools: `kafka-consumer-groups.sh --describe`, consumer metric `records-lag-max`, Burrow, Prometheus exporters, Confluent Control Center / cloud consoles. Alert on lag in **time** (seconds behind) where possible."
          ],
          code: [
            {
              title: "Reading lag (simulation)", lang: "py",
              src: `# lag = log-end offset (next offset to be written) - committed offset of the group
partitions = {
    0: {"log_end": 1500, "committed": 1495},
    1: {"log_end": 2300, "committed": 900},
    2: {"log_end": 800, "committed": 800},
}
total = 0
for p, o in partitions.items():
    lag = o["log_end"] - o["committed"]
    total += lag
    flag = "  <-- hot or stuck partition" if lag > 1000 else ""
    print(f"P{p}: log_end={o['log_end']:5} committed={o['committed']:5} lag={lag:5}{flag}")
print("total lag:", total)

# Is the lag going down? Compare produce rate with consume rate.
produce_per_s, consume_per_s = 1200, 1000
print("lag grows by", produce_per_s - consume_per_s, "msgs/s -> add consumers (up to #partitions) or speed up handling")`,
              out: `P0: log_end= 1500 committed= 1495 lag=    5
P1: log_end= 2300 committed=  900 lag= 1400  <-- hot or stuck partition
P2: log_end=  800 committed=  800 lag=    0
total lag: 1405
lag grows by 200 msgs/s -> add consumers (up to #partitions) or speed up handling`
            },
            {
              title: "CLI and pause/resume (illustrative)", lang: "java",
              src: `// $ kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group billing
// GROUP    TOPIC   PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG   CONSUMER-ID ...

// Backpressure inside a consumer that hands work to a bounded pool:
while (running) {
    ConsumerRecords<String, String> records = consumer.poll(Duration.ofMillis(200));
    records.forEach(r -> workQueue.add(r));         // bounded queue feeding workers

    if (workQueue.size() > HIGH_WATERMARK) {
        consumer.pause(consumer.assignment());      // keep polling (heartbeats), fetch nothing
    } else if (workQueue.size() < LOW_WATERMARK) {
        consumer.resume(consumer.paused());
    }
    commitCompletedOffsets(consumer);               // only offsets whose records are done
}`
            }
          ],
          tips: [
            "Lag on **one** partition points to a hot key or a poison pill; lag on **all** partitions points to slow processing or too few consumers.",
            "Adding consumers beyond the partition count does nothing for a classic group. Scale processing per consumer or add partitions (remember key remapping)."
          ],
          qa: [
            ["What is consumer lag and how do you monitor it?", "**Lag** is how far a consumer group is behind: for each partition, log-end offset minus committed offset. Monitor it per partition with `kafka-consumer-groups.sh --describe`, the client metric `records-lag-max`, or Burrow/Prometheus exporters, and alert when it keeps **rising** or exceeds an SLA expressed in time."],
            ["Lag keeps growing. How do you troubleshoot?", "Check whether it is **all partitions** (consumers too slow or too few → profile handling, batch DB writes, add consumers up to the partition count, add partitions) or **one partition** (hot key, poison pill, stuck consumer). Also look for **rebalance loops** (processing longer than `max.poll.interval.ms`) and downstream slowness (DB, API)."],
            ["How do you implement backpressure in a Kafka consumer?", "Kafka is pull-based, so the simplest backpressure is to **poll less**: smaller `max.poll.records`, and when the internal work queue is full, `pause()` the assigned partitions while still calling `poll()` to stay in the group, then `resume()` when it drains. Never block the poll loop beyond `max.poll.interval.ms`."],
            ["How does RabbitMQ apply backpressure?", "On the consumer side, **prefetch** bounds unacked deliveries. On the publisher side, when memory or disk crosses a threshold the broker raises an alarm and **blocks publishing connections** until it recovers; per-connection credit flow also slows fast publishers. Queue `max-length` with `reject-publish` or dead-lettering can cap queue size."]
          ]
        }
      ]
    }
  ]
});
