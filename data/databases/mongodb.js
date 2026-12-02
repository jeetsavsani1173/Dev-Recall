/* Dev Recall — MongoDB interview cheat sheet.
   Sources consulted: MongoDB Manual (CRUD, indexes, aggregation, data modeling, schema validation,
   transactions, replication, sharding, change streams, read/write concern), MongoDB 8.0 / 9.0 release
   notes and versioning docs, Atlas Search and Vector Search docs, MongoDB University data-modeling
   pattern material, and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. mongosh / driver snippets need a running server, so they carry no `out`. */
DR.register({
  id: "mongodb",
  module: "databases",
  title: "MongoDB",
  sub: "Document model, queries, schema design, indexes, aggregation, replication and sharding",
  lang: "js",
  intro: "MongoDB interviews check whether you can **design for the access pattern** instead of normalising by habit. Expect questions on the document model and BSON, CRUD and update operators, embed vs reference, compound indexes and the **ESR rule**, reading `explain()`, the aggregation pipeline, and how replica sets, sharding, transactions and read/write concerns behave under failure. Read the 15-minute revision first; the plain-JS snippets simulate server behaviour, while mongosh snippets show the real syntax.",
  quick: [
    "A **document** is a BSON object (max **16 MB**). Documents live in **collections**, collections in **databases**. No fixed schema unless you add **schema validation**.",
    "Every document needs a unique, immutable `_id` (auto-indexed). The default is a 12-byte **ObjectId**: 4-byte seconds timestamp + 5-byte random + 3-byte counter.",
    "Writes to a **single document are atomic**, including embedded arrays and sub-documents. Multi-document **ACID transactions** exist (replica sets 4.0, sharded 4.2) but cost more.",
    "Model for reads: data that is **read together is stored together**. Embed one-to-few and bounded data; reference unbounded or independently accessed data.",
    "Update with operators (`$set`, `$inc`, `$push`, `$addToSet`, `$pull`). A plain object replaces the whole document (`replaceOne`). `upsert: true` inserts when nothing matches.",
    "Array queries: `{tags: 'db'}` means **contains**. Several conditions on one array field may match **different elements**; use `$elemMatch` to force one element.",
    "Compound index field order follows **ESR**: Equality fields, then Sort fields, then Range fields. A compound index also serves its **prefixes**.",
    "Index an array field and it becomes **multikey** (one key per element). A compound index can include at most one array field per document.",
    "Special indexes: **TTL** (auto-delete by date), **partial** (only matching docs), **unique**, **text**, **wildcard** (`$**`), **hashed**, **2dsphere**.",
    "`explain('executionStats')`: look for `IXSCAN` vs `COLLSCAN`, an in-memory `SORT` stage, and the ratio of `totalKeysExamined` / `totalDocsExamined` to `nReturned` (ideal ≈ 1:1:1).",
    "Aggregation is a pipeline of stages. Put `$match` (and `$sort` + `$limit`) **first** so they can use indexes; `$lookup` is a left outer join; `$facet` runs several sub-pipelines on one input.",
    "**Replica set** = one primary that takes writes + secondaries that replay its **oplog**. If the primary is lost, a majority vote elects a new one, typically within about 10–12 seconds.",
    "Default write concern is `w: 'majority'` (since 5.0); default read concern is `local`. `majority` read + write concerns protect against rollback after failover.",
    "**Sharding** splits a collection by **shard key** into ranges (chunks) across shards; `mongos` routes queries; the **balancer** moves ranges. A monotonically increasing ranged key creates a **hot shard**.",
    "**Change streams** let apps subscribe to inserts/updates/deletes; they read the oplog and can resume from a **resume token**.",
    "Current releases (Dec 2026): **9.0** (Sept 2026) is the current major; **8.0** (2024) is the previous major still widely deployed. Avoid MongoDB for heavily relational, join-heavy or OLAP-style workloads."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "document-model", t: "Document model & MongoDB vs SQL", level: "basic",
          tldr: "MongoDB stores rich JSON-like documents in collections, so one read can return a whole business object without joins.",
          points: [
            "A **document** is a set of field/value pairs. Values can be scalars, **arrays** or **embedded documents**, so an order can hold its line items directly.",
            "A **collection** groups documents. It has no enforced shape by default (**flexible schema**), but documents in one collection should usually share a shape.",
            "This removes much of the object-relational mapping gap: the stored document looks like the object in your code.",
            "Scaling story: replica sets for **high availability**, sharding for **horizontal scale**. Both are built in.",
            "Flexible does not mean schemaless in practice. You still design the schema; you just design it around **queries**, not normal forms."
          ],
          table: {
            title: "MongoDB vs SQL terms",
            head: ["SQL / relational", "MongoDB", "Note"],
            rows: [
              ["Database", "Database", "Same idea"],
              ["Table", "Collection", "No fixed columns by default"],
              ["Row", "Document", "BSON, can nest arrays and objects"],
              ["Column", "Field", "Can differ between documents"],
              ["Primary key", "`_id`", "Always present, always indexed"],
              ["Index", "Index", "B-tree; also multikey, text, TTL, wildcard"],
              ["JOIN", "Embedding or `$lookup`", "Prefer embedding for data read together"],
              ["GROUP BY", "`$group` stage", "Inside the aggregation pipeline"],
              ["View / materialised view", "View / `$merge` output", "`$merge` writes results into a collection"],
              ["Foreign key", "Manual reference", "No referential integrity enforced"],
              ["Transaction", "Single-doc atomic write or multi-doc transaction", "Multi-doc is the exception, not the default"]
            ]
          },
          code: {
            title: "One order document instead of three joined tables",
            src: `db.orders.insertOne({
  _id: ObjectId(),
  customer: { id: 42, name: "Asha" },          // embedded sub-document
  status: "paid",
  items: [                                      // embedded array
    { sku: "pen", qty: 2, price: NumberDecimal("10.00") },
    { sku: "ink", qty: 1, price: NumberDecimal("5.00") }
  ],
  createdAt: new Date()
});

// SQL equivalent: SELECT ... FROM orders JOIN order_items JOIN customers ...
db.orders.findOne({ "customer.id": 42 });`
          },
          tips: [
            "Do not port a normalised SQL schema table-for-collection. You end up with `$lookup` everywhere and lose the main benefit.",
            "MongoDB enforces no foreign keys. If you reference another document, your code must handle the case where it was deleted."
          ],
          qa: [
            ["What is MongoDB and when is it a good fit?", "MongoDB is a **document database**. It stores BSON documents in collections, with built-in replication and sharding.\nIt fits well when data is naturally hierarchical (orders with items, user profiles, catalogs, content), when the shape changes often, and when most reads fetch one aggregate by key."],
            ["Difference between a document database and a relational database?", "A relational database splits data into **normalised tables** and joins them at read time, with a fixed schema and foreign keys.\nA **document database** stores an aggregate together in one document, so a read is usually one lookup. The schema is flexible and relationships are handled by embedding or manual references. You trade some ad-hoc join power for read speed and easier horizontal scaling."],
            ["How do you do a JOIN in MongoDB?", "First choice: **embed** the data so no join is needed. When you must combine collections, use the `$lookup` aggregation stage, which is a **left outer join**. Some apps also do the join in application code with two queries."]
          ]
        },
        {
          id: "bson-objectid", t: "BSON, _id & ObjectId", level: "basic",
          tldr: "BSON is a binary, typed, length-prefixed JSON; `_id` is the unique primary key, and ObjectId encodes a creation timestamp.",
          points: [
            "**BSON** adds types JSON lacks: `ObjectId`, `Date`, `Int32`/`Int64` (`Long`), `Double`, `Decimal128`, `Binary`, `Timestamp`, regex, `MinKey`/`MaxKey`.",
            "Each element stores its **type byte and length**, so the server can skip fields without parsing them. The cost is a little extra space for field names in every document.",
            "Limits: a document is at most **16 MB** and nesting is limited to 100 levels. Use **GridFS** for larger files.",
            "`_id` is required, **unique** (it always has a unique index) and **immutable**. It can be any type except an array. If you omit it, the driver generates an ObjectId.",
            "**ObjectId** is 12 bytes: a **4-byte timestamp** (seconds), a **5-byte random value** per process, and a **3-byte counter** that starts at a random value.",
            "Because the timestamp comes first, ObjectIds are **roughly increasing**. You can sort by `_id` to approximate insertion order and call `getTimestamp()` to see creation time."
          ],
          code: {
            title: "Decoding an ObjectId (plain JS)",
            src: `// 12 bytes = 24 hex chars: 4-byte time | 5-byte random | 3-byte counter
function decodeObjectId(hex) {
  return {
    created: new Date(parseInt(hex.slice(0, 8), 16) * 1000).toISOString(),
    random: hex.slice(8, 18),
    counter: parseInt(hex.slice(18), 16)
  };
}
const id = '65f1a2b3c4d5e6f708090a0b';
console.log(decodeObjectId(id));

// The time is the high-order part, so a later second always sorts later
const later = '65f1a2b4000000000000000a';
console.log([later, id].sort()[0] === id);`,
            out: `{
  created: '2024-03-13T12:57:23.000Z',
  random: 'c4d5e6f708',
  counter: 592395
}
true`
          },
          tips: [
            "Store money as `Decimal128` (`NumberDecimal`), not `Double`. In mongosh a bare number like `10` is a double.",
            "ObjectIds are only **roughly** ordered across machines (clock skew, same-second ties). Do not use them as a strict sequence.",
            "Using a natural key as `_id` (e.g. an email or SKU) saves an extra index, but `_id` can never be changed later."
          ],
          qa: [
            ["What is the structure of an ObjectId?", "12 bytes: a **4-byte Unix timestamp in seconds**, a **5-byte random value** unique to the machine and process, and a **3-byte incrementing counter** initialised to a random value.\nIt is generated by the driver, so no round trip to the server is needed, and it is unique enough to avoid coordination."],
            ["Why does MongoDB use BSON instead of JSON?", "**BSON** is binary and typed. It supports dates, 64-bit integers, decimals and binary data that JSON cannot represent, and it stores lengths so the server can traverse and skip fields quickly. It is designed for fast encoding and scanning, not for being the smallest format."],
            ["What is the maximum document size and how do you store bigger data?", "**16 MB** per document. For large files use **GridFS**, which splits a file into chunks stored in two collections. For large growing lists, change the schema (bucket or reference) instead of growing one document."]
          ],
          hood: {
            impl: "A BSON document is a length-prefixed list of typed elements ending with a null byte; nested documents and arrays use the same layout.",
            diagram: `{ "a": 1, "b": "hi" }  as BSON (little-endian):

┌──────────┬──────────────────┬───────────────────────┬────┐
│ int32    │ element 1        │ element 2             │ 00 │
│ total=22 │ 10 'a' 00 int32  │ 02 'b' 00 len=3 'hi'00│end │
└──────────┴──────────────────┴───────────────────────┴────┘
   ▲            ▲                 ▲
   │            │                 └─ 0x02 = string type
   │            └─ 0x10 = int32 type, then field name, then value
   └─ lets a reader jump over the whole document`,
            points: [
              "Arrays are stored as documents whose keys are `\"0\"`, `\"1\"`, … which is why field names cost space in every document.",
              "Because of the length prefixes, the server can skip sub-documents it does not need without decoding them.",
              "Field order is preserved, so `{a:1, b:1}` and `{b:1, a:1}` are different values when compared as whole embedded documents."
            ]
          }
        }
      ]
    },
    {
      g: "CRUD & querying",
      items: [
        {
          id: "crud-projection", t: "CRUD & projection", level: "basic",
          tldr: "Use insertOne/Many, find/findOne, updateOne/Many, replaceOne and deleteOne/Many; project only the fields you need.",
          points: [
            "Create: `insertOne(doc)`, `insertMany(docs, { ordered })`. With `ordered: false` the server keeps going after a failed document.",
            "Read: `find(filter, projection)` returns a **cursor** (batched, lazily fetched); `findOne` returns the first match or `null`. Chain `.sort()`, `.skip()`, `.limit()`.",
            "Update: `updateOne` / `updateMany` take **update operators**; `replaceOne` swaps the whole document (keeps `_id`). `findOneAndUpdate` returns the document before or after the change.",
            "Delete: `deleteOne` / `deleteMany`. `deleteMany({})` empties the collection but keeps its indexes; `drop()` removes everything.",
            "**Projection** picks fields: `{ name: 1, email: 1 }` (inclusion) or `{ password: 0 }` (exclusion). You cannot mix the two styles, except to exclude `_id`.",
            "`bulkWrite` batches mixed inserts, updates and deletes into fewer round trips."
          ],
          table: {
            title: "Projection forms",
            head: ["Projection", "Result", "Note"],
            rows: [
              ["`{ name: 1 }`", "`_id` + `name`", "`_id` is included unless you exclude it"],
              ["`{ name: 1, _id: 0 }`", "`name` only", "The only allowed mix of 1 and 0"],
              ["`{ password: 0 }`", "Everything except `password`", "Exclusion style"],
              ["`{ comments: { $slice: -5 } }`", "Last 5 array elements", "Trim big arrays in reads"],
              ["`{ 'items.$': 1 }`", "First array element matched by the filter", "Positional projection"],
              ["`{ full: { $concat: ['$first', ' ', '$last'] } }`", "Computed field", "Aggregation expressions allowed in `find` projection (4.4+)"]
            ]
          },
          code: {
            title: "CRUD in mongosh",
            src: `db.users.insertMany([
  { name: "Asha", email: "asha@x.io", age: 31, tags: ["admin"] },
  { name: "Ravi", email: "ravi@x.io", age: 24 }
], { ordered: false });

db.users.find({ age: { $gte: 25 } }, { name: 1, email: 1, _id: 0 })
  .sort({ name: 1 }).limit(10);

db.users.updateOne({ email: "ravi@x.io" }, { $set: { age: 25 } });
db.users.replaceOne({ email: "ravi@x.io" }, { name: "Ravi", email: "ravi@x.io" });

db.users.findOneAndUpdate(
  { email: "asha@x.io" },
  { $inc: { logins: 1 } },
  { returnDocument: "after" }                 // default is "before"
);

db.users.deleteMany({ lastLogin: { $lt: ISODate("2024-01-01") } });`
          },
          tips: [
            "`skip(n)` still walks the skipped documents, so deep pages get slow. Use **range-based pagination**: `find({ _id: { $gt: lastSeenId } }).limit(20)`.",
            "Passing a document without operators to `updateOne` is an error in modern drivers; use `replaceOne` when you really mean replace."
          ],
          qa: [
            ["Difference between `updateOne`, `replaceOne` and `findOneAndUpdate`?", "`updateOne` applies **operators** like `$set` to one matching document and returns counts.\n`replaceOne` replaces the whole document body except `_id`.\n`findOneAndUpdate` does the same atomic update but **returns the document**, either before or after the change (`returnDocument`)."],
            ["Why should you avoid large `skip()` values for pagination?", "The server must still find and discard all skipped documents, so cost grows with page depth. **Keyset (range) pagination** remembers the last sort key and queries `$gt` that value with an index, so every page costs the same."],
            ["What is a cursor in MongoDB?", "A **cursor** is a server-side pointer to query results. The driver fetches results in **batches** (first batch up to 101 docs by default for `find`, then by size) as you iterate. Idle cursors time out after 10 minutes by default."]
          ]
        },
        {
          id: "query-operators", t: "Query operators & arrays", level: "basic",
          tldr: "Filters are documents of field conditions; dot notation reaches into sub-documents, and arrays match if any element matches.",
          points: [
            "Comparison: `$eq $ne $gt $gte $lt $lte $in $nin`. Logical: `$and $or $nor $not`. Fields in one filter are implicitly ANDed.",
            "Element: `$exists` (field present) and `$type` (BSON type). `{ x: null }` matches documents where `x` is null **or missing**.",
            "**Dot notation** queries nested fields and array positions: `'address.city'`, `'items.sku'`, `'items.0.sku'`. It must be quoted.",
            "Arrays: `{ tags: 'db' }` matches if the array **contains** `'db'`. `$all` requires all listed values; `$size` checks exact length.",
            "`$elemMatch` requires **one element** to satisfy every condition. Without it, each condition may match a different element.",
            "Others: `$regex` (anchored prefix regexes like `/^abc/` can use an index), `$expr` (compare two fields), `$text` (needs a text index)."
          ],
          code: {
            title: "Array matching rules (plain-JS simulation)",
            src: `const docs = [
  { _id: 1, scores: [70, 90] },    // 90 > 80 and 70 < 85, but different elements
  { _id: 2, scores: [82] },
  { _id: 3, scores: [95, 99] }
];
// { scores: { $gt: 80, $lt: 85 } } -> each condition may hit a DIFFERENT element
const plain = docs.filter(d => d.scores.some(s => s > 80) && d.scores.some(s => s < 85));
// { scores: { $elemMatch: { $gt: 80, $lt: 85 } } } -> ONE element must pass all
const elem = docs.filter(d => d.scores.some(s => s > 80 && s < 85));
console.log('plain    :', plain.map(d => d._id));
console.log('elemMatch:', elem.map(d => d._id));

// { tags: 'db' } = contains; { tags: ['db'] } = exact array, same order
const t = [{ tags: ['db', 'nosql'] }, { tags: ['db'] }];
const contains = t.filter(d => d.tags.includes('db')).length;
const exact = t.filter(d => JSON.stringify(d.tags) === JSON.stringify(['db'])).length;
console.log(contains, exact);`,
            out: `plain    : [ 1, 2 ]
elemMatch: [ 2 ]
2 1`
          },
          tips: [
            "`$ne` and `$nin` match documents **missing** the field too, and they are not selective, so indexes help little.",
            "Matching an embedded document exactly (`{ address: { city: 'Pune', zip: '411001' } }`) depends on field order and completeness. Use dot notation instead.",
            "`$or` can use a different index per clause; each clause needs its own index or the whole query becomes a collection scan."
          ],
          qa: [
            ["When do you need `$elemMatch`?", "When several conditions must be true for the **same array element**. `{ items: { $elemMatch: { sku: 'pen', qty: { $gt: 5 } } } }` finds an item that is a pen with qty > 5. Without `$elemMatch`, one item could be the pen and another could have qty > 5."],
            ["What does `{ field: null }` match?", "Documents where the field **is null or does not exist**. To find only missing fields use `{ field: { $exists: false } }`; for only explicit nulls use `{ field: { $type: 'null' } }`."],
            ["How do you compare two fields of the same document?", "Use `$expr` with aggregation expressions, e.g. `{ $expr: { $gt: ['$spent', '$budget'] } }`. Note that `$expr` comparisons have limited index use, so pair them with a selective normal filter."]
          ]
        },
        {
          id: "update-operators", t: "Update operators & upsert", level: "basic",
          tldr: "Update operators change parts of a document atomically; `upsert` inserts a new document when the filter matches nothing.",
          points: [
            "Fields: `$set`, `$unset`, `$inc`, `$mul`, `$min`, `$max`, `$rename`, `$currentDate`, `$setOnInsert` (only applied when an upsert inserts).",
            "Arrays: `$push` (append; with `$each`, `$slice`, `$sort`, `$position`), `$addToSet` (append if absent), `$pull` (remove matching), `$pop` (first/last).",
            "Positional updates: `$` updates the first element matched by the filter; `$[]` updates every element; `$[name]` with `arrayFilters` updates matching elements.",
            "`upsert: true` builds the new document from the filter's **equality fields** plus the update. Without a **unique index** on the filter fields, two racing upserts can insert duplicates.",
            "Each update on one document is **atomic**, so `$inc` counters are safe under concurrency without a transaction.",
            "Updates can also be an **aggregation pipeline** (`[{ $set: { total: { $sum: '$items.price' } } }]`) to compute from other fields. Since 8.0, `updateOne` accepts a `sort` to pick which match is updated."
          ],
          table: {
            title: "Common array updates",
            head: ["Goal", "Update", "Note"],
            rows: [
              ["Append", "`{ $push: { tags: 'db' } }`", "Allows duplicates"],
              ["Append if absent", "`{ $addToSet: { tags: 'db' } }`", "Set semantics on whole values"],
              ["Keep last 10", "`{ $push: { log: { $each: [e], $slice: -10 } } }`", "Capped array"],
              ["Remove values", "`{ $pull: { tags: 'old' } }`", "Removes all matches"],
              ["Edit matched item", "`{ $set: { 'items.$.qty': 3 } }`", "Filter must match the array"],
              ["Edit some items", "`{ $inc: { 'items.$[i].qty': 1 } }`", "With `arrayFilters: [{ 'i.sku': 'pen' }]`"]
            ]
          },
          code: [
            {
              title: "How upsert + operators behave (plain-JS simulation)",
              src: `function apply(doc, u) {
  for (const [k, v] of Object.entries(u.$set || {})) doc[k] = v;
  for (const [k, v] of Object.entries(u.$inc || {})) doc[k] = (doc[k] || 0) + v;
  for (const [k, v] of Object.entries(u.$push || {})) (doc[k] ||= []).push(v);
  for (const [k, v] of Object.entries(u.$addToSet || {})) {
    doc[k] ||= [];
    if (!doc[k].includes(v)) doc[k].push(v);
  }
}
function updateOne(coll, filter, u, opts = {}) {
  const doc = coll.find(d => Object.entries(filter).every(([k, v]) => d[k] === v));
  if (doc) { apply(doc, u); return 'updated'; }
  if (!opts.upsert) return 'no match';
  const fresh = { ...filter, ...u.$setOnInsert };   // seeded from equality filter
  apply(fresh, u);
  coll.push(fresh);
  return 'inserted';
}
const pages = [];
const u = { $inc: { views: 1 }, $addToSet: { tags: 'db' }, $setOnInsert: { by: 'admin' } };
console.log(updateOne(pages, { slug: 'intro' }, u));
console.log(updateOne(pages, { slug: 'intro' }, u, { upsert: true }));
console.log(updateOne(pages, { slug: 'intro' }, u, { upsert: true }));
console.log(pages);`,
              out: `no match
inserted
updated
[ { slug: 'intro', by: 'admin', views: 2, tags: [ 'db' ] } ]`
            },
            {
              title: "Real syntax in mongosh",
              src: `db.pages.updateOne(
  { slug: "intro" },
  { $inc: { views: 1 }, $addToSet: { tags: "db" }, $setOnInsert: { createdAt: new Date() } },
  { upsert: true }
);

// Raise qty only for the 'pen' line items
db.orders.updateOne(
  { _id: 1 },
  { $inc: { "items.$[it].qty": 1 } },
  { arrayFilters: [{ "it.sku": "pen" }] }
);

// Keep only the 50 newest events
db.feeds.updateOne(
  { user: 42 },
  { $push: { events: { $each: [{ t: new Date(), type: "like" }], $sort: { t: -1 }, $slice: 50 } } }
);`
            }
          ],
          tips: [
            "Read-modify-write in app code (`find`, change in JS, `replaceOne`) loses concurrent updates. Use operators, or add a version field and filter on it (optimistic locking).",
            "`$addToSet` compares whole values. Two embedded documents with the same fields in a different order count as different."
          ],
          qa: [
            ["Difference between `$push` and `$addToSet`?", "`$push` always appends, so duplicates are possible. `$addToSet` appends only if an **equal value is not already present**. Both accept `$each` to add several values; only `$push` supports `$slice`, `$sort` and `$position`."],
            ["What is an upsert and what is the race condition with it?", "An **upsert** updates the matching document or inserts one if nothing matches. The new document gets the filter's equality fields plus the update and any `$setOnInsert` fields.\nTwo concurrent upserts can both see no match and both insert. Put a **unique index** on the filter fields; the loser then gets a duplicate-key error and can retry as an update."],
            ["How do you implement a safe counter or inventory decrement?", "Use one atomic update with a guard: `updateOne({ _id: sku, stock: { $gte: 1 } }, { $inc: { stock: -1 } })`. If `modifiedCount` is 0 there was no stock. No transaction is needed because single-document updates are atomic."]
          ]
        }
      ]
    },
    {
      g: "Schema design",
      items: [
        {
          id: "embed-vs-reference", t: "Embed vs reference", level: "mid",
          tldr: "Embed what you read together and what stays bounded; reference what grows without limit or is shared and updated independently.",
          points: [
            "**Embed** for one-to-one and **one-to-few** (addresses on a user). One read, one atomic write, no join.",
            "**Reference** when the child list is unbounded, the child is accessed on its own, or the same data is shared by many parents and changes often.",
            "**One-to-many**: store an array of child ids in the parent (e.g. product → part ids) when the list is in the hundreds.",
            "**One-to-squillions**: store the parent id **in each child** (log lines → host). Never keep a growing array of millions of ids.",
            "**Many-to-many**: arrays of ids on one or both sides, chosen by which side you query from.",
            "Duplicating some data (denormalising) is fine when reads far outnumber updates. Decide how stale a copy may be and how it gets refreshed."
          ],
          table: {
            title: "Choosing by relationship size",
            head: ["Relationship", "Example", "Model"],
            rows: [
              ["One-to-one", "User → profile settings", "Embed"],
              ["One-to-few", "User → 3 addresses", "Embed array of sub-documents"],
              ["One-to-many (bounded)", "Product → 200 part ids", "Array of references in parent"],
              ["One-to-squillions", "Host → millions of log entries", "Parent reference in each child"],
              ["Many-to-many", "Students ↔ courses", "Id arrays on the side you query from"],
              ["Shared, often-changing", "Product price used by many orders", "Reference (or snapshot it on purpose)"]
            ]
          },
          code: {
            title: "Three shapes of one-to-N",
            src: `// one-to-few: embed
{ _id: 1, name: "Asha", addresses: [ { city: "Pune" }, { city: "Goa" } ] }

// one-to-many: parent holds child references
{ _id: "P1", name: "Bike", parts: [ "part-11", "part-12", "part-13" ] }

// one-to-squillions: child holds parent reference
{ _id: ObjectId(), host: "web-01", level: "warn", msg: "slow", at: ISODate() }
db.logs.createIndex({ host: 1, at: -1 })`
          },
          tips: [
            "**Unbounded arrays** are the classic anti-pattern: documents grow towards 16 MB, every update rewrites a big document, and multikey indexes bloat.",
            "An order should **snapshot** the product price and name at purchase time. That duplication is correct, not a bug."
          ],
          qa: [
            ["How do you decide between embedding and referencing?", "Ask: is the data **read together**? Is the child list **bounded**? Does the child need to be **queried or updated on its own**? Is it shared by many parents?\nEmbed when read together and bounded. Reference when it is unbounded, independently accessed or shared and frequently updated."],
            ["How would you model a blog with posts and comments?", "It depends on volume. With a few comments per post, **embed** them, or embed only the latest N (subset pattern). For popular posts with thousands of comments, store comments in their own collection with a `postId` and an index on `{ postId: 1, createdAt: -1 }`, and maybe keep a `commentCount` on the post."],
            ["What is the one-to-squillions pattern?", "When a parent has a huge number of children (logs, events), store the **parent id inside each child** instead of an array of child ids in the parent. This keeps the parent small and makes children queryable with an index on the parent id."]
          ]
        },
        {
          id: "schema-patterns", t: "Schema design patterns", level: "adv",
          tldr: "Named patterns (subset, bucket, extended reference, computed, outlier and more) solve recurring size and read-cost problems.",
          points: [
            "**Subset**: keep only the most-used part of a big list in the main document (latest 10 reviews) and the rest in another collection. Keeps the working set in RAM.",
            "**Bucket**: group many small time-ordered items into one document per period or per N items (one document per sensor per hour). Fewer documents, smaller indexes, easy pre-aggregates.",
            "**Extended reference**: copy the few fields you always show (customer name, city) into the referencing document to avoid a `$lookup`.",
            "**Computed**: store derived values (totals, counts, ratings) at write time when reads far outnumber writes.",
            "**Outlier**: design for the normal case, and flag the rare huge one (`hasOverflow: true`) whose extra data spills into overflow documents.",
            "Also asked: **attribute** (array of `{k, v}` pairs to index many sparse fields), **polymorphic** (different shapes in one collection with a `type` field), **schema versioning** (`schemaVersion` field for gradual migration). For time-series, prefer built-in **time series collections**, which bucket automatically."
          ],
          table: {
            title: "Pattern cheat sheet",
            head: ["Pattern", "Problem it solves", "Trade-off"],
            rows: [
              ["Subset", "Document too large, rarely need all of the list", "Two places to read/write"],
              ["Bucket", "Millions of tiny docs, huge indexes", "More complex queries/updates"],
              ["Extended reference", "Too many `$lookup`s for display fields", "Duplicated data can go stale"],
              ["Computed", "Expensive repeated aggregation on read", "Extra write work, must stay correct"],
              ["Outlier", "A few documents break the normal design", "App must handle the flagged case"],
              ["Attribute", "Many optional fields to search on", "Values in one generic index"],
              ["Schema versioning", "Migrating shape without downtime", "Code must read several versions"]
            ]
          },
          code: {
            title: "Bucket + computed pattern (plain-JS simulation)",
            src: `const readings = [
  { sensor: 's1', ts: '2026-01-01T10:05', temp: 21 },
  { sensor: 's1', ts: '2026-01-01T10:40', temp: 23 },
  { sensor: 's1', ts: '2026-01-01T11:10', temp: 22 },
];
// One document per sensor per hour instead of one per reading
const buckets = new Map();
for (const r of readings) {
  const hour = r.ts.slice(0, 13);
  const key = r.sensor + '|' + hour;
  const b = buckets.get(key) || { sensor: r.sensor, hour, count: 0, sum: 0, readings: [] };
  b.readings.push({ min: Number(r.ts.slice(14)), temp: r.temp });
  b.count++;
  b.sum += r.temp;                     // computed pattern: totals kept on write
  buckets.set(key, b);
}
for (const b of buckets.values()) {
  console.log(b.hour, 'n=' + b.count, 'avg=' + (b.sum / b.count).toFixed(1), JSON.stringify(b.readings));
}`,
            out: `2026-01-01T10 n=2 avg=22.0 [{"min":5,"temp":21},{"min":40,"temp":23}]
2026-01-01T11 n=1 avg=22.0 [{"min":10,"temp":22}]`
          },
          tips: [
            "Patterns are tools, not goals. Name the **access pattern and its numbers** (reads/sec, list size) first, then pick the pattern.",
            "Real bucket writes use one upsert: `updateOne({ sensor, hour, count: { $lt: 200 } }, { $push: { readings: r }, $inc: { count: 1, sum: r.temp } }, { upsert: true })`."
          ],
          qa: [
            ["Explain the bucket pattern and when you would use it.", "The **bucket pattern** groups many small related items, usually time-ordered, into one document per time window or per fixed count. Example: one document per sensor per hour with an array of readings plus `count` and `sum`.\nIt cuts document and index counts dramatically and makes range reads cheap. For pure time-series data, MongoDB's **time series collections** apply this automatically."],
            ["What is the extended reference pattern?", "You keep a reference (e.g. `customerId`) but also **copy the few fields you always display** (name, city) into the referencing document. This avoids a `$lookup` on hot read paths. Copy only fields that rarely change, and update copies when they do."],
            ["A product has normally 50 reviews but a few have 100,000. How do you model it?", "Use the **subset pattern** for display (embed the latest or top 10 reviews) and keep all reviews in a `reviews` collection indexed by `productId`. The few huge products are **outliers**; flag them if you need special handling. Keep a computed `reviewCount` and `avgRating` on the product."],
            ["What is the computed pattern and its risk?", "Precompute values like totals or averages at write time so reads are cheap. The risk is **drift**: every write path must update the computed value, ideally in the same atomic update or transaction, or a job must recompute it."]
          ]
        },
        {
          id: "schema-validation", t: "Schema validation", level: "mid",
          tldr: "Collections can enforce rules with `$jsonSchema` (or query operators); the level and action decide what is checked and what happens on failure.",
          points: [
            "Set a `validator` at `createCollection` or later with `collMod`. Most teams use `$jsonSchema` (required fields, `bsonType`, enums, min/max, patterns).",
            "**validationLevel**: `strict` (default; checks all inserts and updates) or `moderate` (checks inserts and updates to documents that are already valid). `off` disables it.",
            "**validationAction**: `error` (default; reject the write) or `warn` (allow it and log a warning). Use `warn` while rolling out rules on existing data.",
            "`additionalProperties: false` forbids unknown fields; remember to list `_id`.",
            "Users with the right privilege can skip checks with `bypassDocumentValidation`, e.g. for migrations.",
            "Validation does not check referential integrity and does not replace application-level validation; it is a safety net at the data layer."
          ],
          code: {
            title: "$jsonSchema validator",
            src: `db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["email", "createdAt"],
      properties: {
        email: { bsonType: "string", pattern: "^.+@.+$" },
        age: { bsonType: "int", minimum: 0, maximum: 150 },
        role: { enum: ["user", "admin"] },
        createdAt: { bsonType: "date" }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
});

// Tighten rules later without blocking old, invalid documents
db.runCommand({ collMod: "users", validationLevel: "moderate" });`
          },
          tips: [
            "In mongosh `age: 30` is a double, so `bsonType: 'int'` rejects it. Use `NumberInt(30)` or allow `['int', 'long', 'double']`.",
            "Find documents that break a new rule with `db.users.find({ $nor: [ <validator> ] })` before you switch to `error`."
          ],
          qa: [
            ["How do you enforce a schema in MongoDB?", "Add a **validator** to the collection, usually `$jsonSchema`, with required fields, types and allowed values. Choose `validationLevel` (strict or moderate) and `validationAction` (error or warn). Combine it with app-level validation (e.g. Mongoose or Zod) and unique indexes."],
            ["Difference between `strict` and `moderate` validation levels?", "`strict` validates **every** insert and update. `moderate` validates inserts and updates to documents that are **already valid**; updates to existing invalid documents are not checked. Moderate is useful when adding rules to a collection with legacy data."],
            ["What happens with `validationAction: 'warn'`?", "The write **succeeds**, and the server logs the violation. It lets you measure how much data or traffic breaks a rule before you enforce it."]
          ]
        }
      ]
    },
    {
      g: "Indexes & aggregation",
      items: [
        {
          id: "index-types", t: "Index types", level: "basic",
          tldr: "Indexes are B-trees of field values pointing to documents; MongoDB adds multikey, text, TTL, partial, wildcard, hashed and geo variants.",
          points: [
            "Without a usable index, a query does a **collection scan** (`COLLSCAN`). With one, it walks a B-tree (`IXSCAN`), then fetches documents (`FETCH`) if needed.",
            "**Single-field** and **compound** indexes; direction matters only for multi-field sorts. A compound index serves queries on its **prefixes**.",
            "**Multikey**: created automatically when an indexed field holds an array (one key per element). A compound index cannot index two array fields in the same document.",
            "**Unique** (also on compound keys), **partial** (`partialFilterExpression`, only docs that match), **sparse** (older; only docs having the field), **TTL** (`expireAfterSeconds` on a date field).",
            "**Text** index (one per collection) for basic keyword search with `$text`; **wildcard** (`{ '$**': 1 }` or `'attrs.$**'`) for unpredictable field names; **hashed** for hash sharding; **2dsphere** for geo.",
            "Every index costs RAM and slows writes. Limit: 64 indexes per collection. Builds do not block reads and writes for their whole duration (since 4.2)."
          ],
          table: {
            title: "Which index when",
            head: ["Index", "Create", "Use case"],
            rows: [
              ["Compound", "`{ userId: 1, createdAt: -1 }`", "Filter + sort, e.g. a user's latest orders"],
              ["Unique", "`{ email: 1 }, { unique: true }`", "Business key, safe upserts"],
              ["Partial", "`{ email: 1 }, { partialFilterExpression: { active: true } }`", "Index only a hot subset"],
              ["TTL", "`{ createdAt: 1 }, { expireAfterSeconds: 3600 }`", "Sessions, OTPs, temp data"],
              ["Multikey", "`{ tags: 1 }`", "Find docs whose array contains a value"],
              ["Text", "`{ title: 'text', body: 'text' }`", "Simple keyword search"],
              ["Wildcard", "`{ 'attrs.$**': 1 }`", "User-defined attributes"],
              ["Hashed", "`{ userId: 'hashed' }`", "Even write spread for sharding"]
            ]
          },
          code: {
            title: "Creating indexes",
            src: `db.orders.createIndex({ userId: 1, createdAt: -1 });
db.users.createIndex({ email: 1 }, { unique: true });

// Unique only among non-deleted users (partial + unique)
db.users.createIndex(
  { username: 1 },
  { unique: true, partialFilterExpression: { deleted: false } }
);

// Delete sessions 30 minutes after lastSeen
db.sessions.createIndex({ lastSeen: 1 }, { expireAfterSeconds: 1800 });

// Delete each doc at its own time: store expireAt, use expireAfterSeconds: 0
db.otps.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 });

db.products.createIndex({ "attrs.$**": 1 });
db.articles.createIndex({ title: "text", body: "text" }, { weights: { title: 5 } });
db.orders.getIndexes();`
          },
          tips: [
            "TTL deletion is done by a background task that runs about **every 60 seconds**, so expired documents may live a little longer. Do not rely on it for exact timing.",
            "A query must include the partial filter condition (or a stricter one) to be allowed to use a **partial index**.",
            "Drop unused indexes. `$indexStats` shows how often each index was used since restart."
          ],
          qa: [
            ["What is a multikey index?", "An index on a field that holds an **array**. MongoDB adds one index entry per array element, so `{ tags: 'db' }` is fast. It is created automatically. Limits: in a compound multikey index, at most one indexed field may be an array in any document, and multikey indexes cannot cover queries on the array field."],
            ["Difference between a sparse and a partial index?", "A **sparse** index only skips documents that lack the field. A **partial** index takes any filter expression (e.g. `{ status: 'active' }`), so it is more flexible and is the recommended choice. Queries must match the partial filter to use it."],
            ["How does a TTL index work?", "It is a single-field index on a **date** field with `expireAfterSeconds`. A background thread on the primary deletes documents whose date plus the offset is in the past, roughly every 60 seconds. Deletes replicate to secondaries like normal deletes."]
          ]
        },
        {
          id: "esr-rule", t: "Compound indexes & the ESR rule", level: "mid",
          tldr: "Order compound index fields Equality → Sort → Range so the index both narrows the scan and returns results already sorted.",
          points: [
            "A compound index is sorted by the first field, then the second within it, and so on, like a phone book (last name, first name).",
            "**Prefix rule**: index `{ a: 1, b: 1, c: 1 }` serves queries on `a`, `a+b`, `a+b+c`, but not on `b` alone or `c` alone.",
            "**E**quality first: exact matches narrow the scan to one contiguous slice.",
            "**S**ort next: inside that slice the entries are already in sort order, so no in-memory `SORT` stage.",
            "**R**ange last: range bounds (`$gt`, `$lt`, `$in` with sort, `$regex`) on a field placed before the sort field would break the ordering.",
            "Sort direction: `{ a: 1, b: -1 }` supports sorts `{ a: 1, b: -1 }` and its full reverse `{ a: -1, b: 1 }`, not `{ a: 1, b: 1 }`."
          ],
          code: {
            title: "ESR vs ERS on the same query (plain-JS simulation)",
            src: `const docs = [
  { id: 1, status: 'A', qty: 5, at: 3 }, { id: 2, status: 'A', qty: 1, at: 1 },
  { id: 3, status: 'B', qty: 9, at: 2 }, { id: 4, status: 'A', qty: 8, at: 2 },
  { id: 5, status: 'A', qty: 3, at: 4 }, { id: 6, status: 'B', qty: 4, at: 5 },
];
// Query: find({ status: 'A', qty: { $gt: 2 } }).sort({ at: 1 })
const pred = { status: v => v === 'A', qty: v => v > 2 };
const equality = new Set(['status']);

function plan(indexFields) {
  const index = [...docs].sort((x, y) => {
    for (const f of indexFields) if (x[f] !== y[f]) return x[f] < y[f] ? -1 : 1;
    return 0;
  });
  // Bounds keep tightening only while the fields are equality matches
  const bounded = [];
  for (const f of indexFields) {
    if (!pred[f]) break;
    bounded.push(f);
    if (!equality.has(f)) break;
  }
  const keys = index.filter(d => bounded.every(f => pred[f](d[f])));
  const hits = keys.filter(d => pred.qty(d.qty));
  const ordered = hits.every((d, i) => i === 0 || hits[i - 1].at <= d.at);
  console.log(indexFields.join(','), '| keys examined:', keys.length,
    '| order:', hits.map(d => d.id).join(','), '| in-memory SORT:', !ordered);
}
plan(['status', 'at', 'qty']);   // E S R
plan(['status', 'qty', 'at']);   // E R S`,
            out: `status,at,qty | keys examined: 4 | order: 4,1,5 | in-memory SORT: false
status,qty,at | keys examined: 3 | order: 5,1,4 | in-memory SORT: true`
          },
          tips: [
            "ESR is a default, not a law. If the range is very selective and the result is tiny, E-R-S can win because sorting a few documents is cheap. Measure with `explain()`.",
            "Remove indexes that are a **prefix** of another index: `{ a: 1 }` is redundant next to `{ a: 1, b: 1 }` (unless it must be unique)."
          ],
          qa: [
            ["What is the ESR rule?", "A guideline for ordering compound index fields: **Equality** fields first, then **Sort** fields, then **Range** fields. Equality narrows the scan to a contiguous slice, the sort field is already ordered inside that slice so no in-memory sort is needed, and range filters on the last fields are applied while scanning."],
            ["You have index `{ a: 1, b: 1, c: 1 }`. Which queries use it?", "Queries filtering on the **prefixes** `a`, `a+b` or `a+b+c` use it fully. A query on `a+c` uses it for `a` and then filters `c` from index keys. Queries on `b` or `c` alone cannot use it efficiently. Sorts on `{ a: 1, b: 1 }` or `{ a: -1, b: -1 }` can also use it."],
            ["What is a covered query?", "A query where **all filtered and returned fields are in the index**, so MongoDB answers from the index alone without fetching documents (`totalDocsExamined: 0`). You must exclude `_id` in the projection unless it is in the index, and array fields cannot be covered."],
            ["Why does `{ a: 1, b: -1 }` not support `.sort({ a: 1, b: 1 })`?", "The index stores `b` descending within each `a`. It can be walked forwards (`a asc, b desc`) or backwards (`a desc, b asc`) but neither gives `a asc, b asc`. The planner would need an in-memory sort."]
          ],
          hood: {
            impl: "Index `{ status: 1, at: 1 }` is a B-tree whose keys are (status, at) tuples in order; leaves point to record ids.",
            diagram: `              ┌───────────────┬───────────┐
              │ root: ('A',4) │ ('B',2)   │
              └──────┬────────┴─────┬─────┘
          ┌──────────┘              └──────────┐
┌─────────▼───────────────────┐ ┌──────────────▼──────────┐
│('A',1)('A',2)('A',3)('A',4) │ │('B',2)('B',5) ...       │
└──┬───────┬──────┬──────┬────┘ └─────────────────────────┘
   ▼       ▼      ▼      ▼    record ids → FETCH documents
status='A'  → one contiguous run, already ordered by 'at'
status='A' AND at>1 → start at ('A',1)+, stop at ('B',…)`,
            points: [
              "The planner turns the filter into **index bounds** per field, e.g. `status: [['A','A']]`, `at: [(1, inf]]`.",
              "Once a field has a non-point range, the later fields' order is no longer global, which is exactly why Sort must come before Range.",
              "WiredTiger stores indexes with **prefix compression**, so repeated leading values (like status) are cheap."
            ]
          }
        },
        {
          id: "explain", t: "explain() & query performance", level: "mid",
          tldr: "`explain()` shows the winning plan and how much work it did; compare keys and documents examined with documents returned.",
          points: [
            "Verbosity: `queryPlanner` (chosen plan only), `executionStats` (runs it and reports work), `allPlansExecution` (also the trial runs of rejected plans).",
            "Stages to recognise: `COLLSCAN` (full scan), `IXSCAN` (index walk), `FETCH` (load documents), `SORT` (in-memory sort), `PROJECTION_COVERED` (no fetch), `SHARD_MERGE` (sharded).",
            "Health ratio: `nReturned` ≈ `totalKeysExamined` ≈ `totalDocsExamined` is ideal. Many more docs than returned means the index is not selective enough.",
            "The **plan cache**: for a new query shape, candidate plans race for a short trial; the winner is cached and re-evaluated if it performs poorly.",
            "Operational tools: the **database profiler** (`db.setProfilingLevel(1, { slowms: 100 })`), slow-query log lines, `$indexStats`, `currentOp`, Atlas Performance Advisor.",
            "8.0 added an **express path** that skips normal planning for simple `_id` equality lookups and **query settings** (`setQuerySettings`) to pin an index for a query shape without code changes."
          ],
          code: {
            title: "Reading executionStats",
            src: `db.orders.find({ userId: 42, status: "paid" }).sort({ createdAt: -1 })
  .explain("executionStats");

// Trimmed output, bad plan:
// winningPlan: { stage: "SORT", inputStage: { stage: "COLLSCAN" } }
// executionStats: { nReturned: 12, totalKeysExamined: 0, totalDocsExamined: 480000 }

db.orders.createIndex({ userId: 1, status: 1, createdAt: -1 });   // E E S

// Good plan:
// winningPlan: { stage: "FETCH", inputStage: { stage: "IXSCAN",
//   indexName: "userId_1_status_1_createdAt_-1" } }
// executionStats: { nReturned: 12, totalKeysExamined: 12, totalDocsExamined: 12 }`
          },
          tips: [
            "An in-memory `SORT` must fit within a memory limit (100 MB) or spill to disk; either way it is slow. Fix it with an index that matches the sort.",
            "Use `hint()` to test a specific index, not as a permanent fix. Query settings are safer for production pinning."
          ],
          qa: [
            ["How do you find and fix a slow query in MongoDB?", "Find it with the **profiler**, slow query logs or Atlas Query Insights. Run `explain('executionStats')`. Look for `COLLSCAN`, an in-memory `SORT`, or `totalDocsExamined` much higher than `nReturned`. Then add or reorder a compound index (ESR), add a projection, or change the query or schema. Re-run explain to confirm."],
            ["Difference between `queryPlanner` and `executionStats` verbosity?", "`queryPlanner` only shows the **chosen plan** without running it. `executionStats` **executes** the winning plan and reports `nReturned`, keys and docs examined and time. `allPlansExecution` also reports the trial performance of the rejected candidate plans."],
            ["How does MongoDB pick an index when several qualify?", "The planner generates candidate plans and runs them in a short **trial** period; the plan that produces results most efficiently wins and is stored in the **plan cache** for that query shape. Cached plans are evicted when indexes change or the plan stops performing well."]
          ]
        },
        {
          id: "aggregation", t: "Aggregation pipeline", level: "mid",
          tldr: "Documents flow through an ordered list of stages; each stage transforms the stream and passes it on.",
          points: [
            "`$match` filters (like WHERE), `$project` / `$set` / `$unset` reshape, `$group` aggregates by `_id` with accumulators (`$sum`, `$avg`, `$min`, `$max`, `$push`, `$addToSet`, `$first`).",
            "`$sort`, `$limit`, `$skip`, `$count`; `$unwind` emits one document per array element (`preserveNullAndEmptyArrays` keeps empty ones).",
            "`$lookup` is a **left outer join** to another collection (simple `localField`/`foreignField` or a sub-`pipeline` with `let`). Results come back as an array.",
            "`$facet` runs several sub-pipelines on the same input and returns one document (e.g. results + counts + price buckets for a search page).",
            "Output: `$out` replaces a collection; `$merge` upserts into one, which is how you build **on-demand materialised views**.",
            "Others worth knowing: `$bucket`, `$sortByCount`, `$unionWith`, `$setWindowFields` (running totals, ranks), `$graphLookup` (recursive)."
          ],
          code: [
            {
              title: "Pipeline stages as array transforms (plain-JS simulation)",
              src: `const orders = [
  { _id: 1, cust: 'c1', status: 'paid', items: [{ sku: 'pen', qty: 2, price: 10 }, { sku: 'ink', qty: 1, price: 5 }] },
  { _id: 2, cust: 'c2', status: 'paid', items: [{ sku: 'pen', qty: 1, price: 10 }] },
  { _id: 3, cust: 'c1', status: 'cancelled', items: [{ sku: 'pad', qty: 3, price: 4 }] },
];
const customers = [{ _id: 'c1', name: 'Asha' }, { _id: 'c2', name: 'Ravi' }];

const $match = pred => docs => docs.filter(pred);
const $unwind = f => docs => docs.flatMap(d => d[f].map(x => ({ ...d, [f]: x })));
const $group = (key, acc) => docs => {
  const m = new Map();
  for (const d of docs) m.set(key(d), acc(m.get(key(d)) || { _id: key(d) }, d));
  return [...m.values()];
};
const $lookup = (from, local, foreign, as) => docs =>
  docs.map(d => ({ ...d, [as]: from.filter(f => f[foreign] === d[local]) }));
const $project = fn => docs => docs.map(fn);
const $sort = cmp => docs => [...docs].sort(cmp);

const pipeline = [
  $match(d => d.status === 'paid'),
  $unwind('items'),
  $group(d => d.cust, (a, d) => ({ ...a,
    revenue: (a.revenue || 0) + d.items.qty * d.items.price,
    lines: (a.lines || 0) + 1 })),
  $lookup(customers, '_id', '_id', 'customer'),
  $project(d => ({ name: d.customer[0].name, revenue: d.revenue, lines: d.lines })),
  $sort((a, b) => b.revenue - a.revenue),
];
console.log(pipeline.reduce((docs, stage) => stage(docs), orders));`,
              out: `[
  { name: 'Asha', revenue: 25, lines: 2 },
  { name: 'Ravi', revenue: 10, lines: 1 }
]`
            },
            {
              title: "The same report in mongosh",
              src: `db.orders.aggregate([
  { $match: { status: "paid" } },
  { $unwind: "$items" },
  { $group: {
      _id: "$cust",
      revenue: { $sum: { $multiply: ["$items.qty", "$items.price"] } },
      lines: { $sum: 1 }
  } },
  { $lookup: { from: "customers", localField: "_id", foreignField: "_id", as: "customer" } },
  { $project: { _id: 0, name: { $first: "$customer.name" }, revenue: 1, lines: 1 } },
  { $sort: { revenue: -1 } }
]);

// Search page: one round trip for results, total and facets
db.products.aggregate([
  { $match: { category: "shoes" } },
  { $facet: {
      results: [{ $sort: { price: 1 } }, { $skip: 0 }, { $limit: 20 }],
      total:   [{ $count: "n" }],
      byBrand: [{ $sortByCount: "$brand" }]
  } }
]);`
            }
          ],
          tips: [
            "Field paths in expressions need a `$` prefix (`'$items.qty'`); field names on the left side of `$project` and `$group` do not.",
            "`$unwind` on a big array multiplies document count. Group back quickly or filter the array with `$filter` instead."
          ],
          qa: [
            ["What is the aggregation pipeline?", "An ordered list of **stages**; each stage takes a stream of documents, transforms it (filter, reshape, group, join, sort) and passes the result to the next stage. It runs on the server, so you move computation to the data instead of pulling all documents into the app."],
            ["Difference between `$project` and `$group`?", "`$project` reshapes **each document one-to-one** (include, exclude, compute fields). `$group` **collapses many documents into one per key**, computing accumulators like `$sum` or `$avg`."],
            ["What does `$unwind` do and when is it a problem?", "It outputs **one document per array element**, copying the parent fields. It is needed to group by array items. On large arrays it multiplies the document count and memory use; filter first or use array operators like `$filter`, `$map` and `$reduce` instead."],
            ["Difference between `$out` and `$merge`?", "`$out` **replaces** the target collection with the pipeline result. `$merge` **merges** into it: it can insert, replace, merge or keep existing documents based on a key, so it supports incremental materialised views. `$merge` can also write to a sharded collection."]
          ]
        },
        {
          id: "aggregation-advanced", t: "$lookup, $facet & pipeline optimisation", level: "adv",
          tldr: "Filter and limit early, keep joins indexed and small, and know the optimiser's reordering and memory rules.",
          points: [
            "Only the **first stages** (`$match`, `$sort`, and `$geoNear`/`$search` which must be first) can use indexes on the source collection. Once data is reshaped, indexes no longer apply.",
            "The optimiser moves `$match` ahead of stages it does not depend on, merges adjacent `$match`es, **coalesces `$sort` + `$limit`** into a top-k sort, and combines `$lookup` + `$unwind`.",
            "`$lookup` runs one lookup per input document, so index the `foreignField` and reduce input first. Sharded collections can be the `from` target since 5.1.",
            "**Memory**: each blocking stage (`$group`, `$sort`, `$bucket`) has a 100 MB limit; it spills to disk when `allowDiskUse` is on (the default since 6.0). 9.0 also adds a per-operation memory limit for queries.",
            "`$facet` sub-pipelines **cannot use indexes**, and its single output document is still bound by 16 MB. Put the shared `$match` before `$facet`.",
            "Prefer **schema changes** (embedding, computed fields, `$merge`-built summary collections) over a heavy pipeline that runs on every request."
          ],
          table: {
            title: "Stage order rules of thumb",
            head: ["Do", "Why", "Instead of"],
            rows: [
              ["`$match` first", "Uses an index, shrinks the stream", "Filtering after `$lookup`/`$unwind`"],
              ["`$sort` + `$limit` together", "Top-k sort keeps only k docs", "Sorting the whole set"],
              ["`$project` near the end (or not at all)", "Optimiser already tracks needed fields", "Early `$project` that blocks reordering"],
              ["`$lookup` after `$limit`", "Join only the page you return", "Joining all rows then limiting"],
              ["Pipeline `$lookup` with `$match` on indexed field", "Index seek per document", "Unindexed foreign field (scan per doc)"]
            ]
          },
          code: {
            title: "Paginated orders with a joined user, optimised",
            src: `db.orders.aggregate([
  { $match: { status: "paid", createdAt: { $gte: ISODate("2026-11-01") } } }, // index
  { $sort: { createdAt: -1 } },          // same index (ESR: status, createdAt)
  { $limit: 20 },                        // coalesced with $sort into top-k
  { $lookup: {                           // only 20 lookups, using users._id index
      from: "users",
      localField: "userId",
      foreignField: "_id",
      pipeline: [{ $project: { name: 1, tier: 1 } }],
      as: "user"
  } },
  { $unwind: "$user" }                   // optimiser folds this into $lookup
], { maxTimeMS: 2000 });

// Check what the optimiser did
db.orders.explain().aggregate([ /* same pipeline */ ]);`
          },
          tips: [
            "A `$lookup` to a big collection on an unindexed field is a nested-loop scan: N × M work.",
            "Use `$count` or `countDocuments` for counts; `estimatedDocumentCount` is metadata-only and fast but ignores filters."
          ],
          qa: [
            ["How do you optimise an aggregation pipeline?", "Put `$match` (and `$sort` + `$limit`) **first** so they use an index and shrink the stream. Join (`$lookup`) only after limiting, with an indexed `foreignField`. Avoid unnecessary `$unwind`. Check with `explain()` which stages used indexes and how the optimiser reordered them. For repeated heavy reports, precompute with `$merge`."],
            ["Is `$lookup` as good as a SQL join?", "It works, but it is essentially an **indexed nested-loop join** executed per input document; there are no hash or merge join strategies like in mature SQL planners. Fine for small or limited inputs; for heavy joins across large collections, reconsider the schema or the database choice."],
            ["What happens when a `$group` exceeds memory?", "Blocking stages have a **100 MB** memory limit. With `allowDiskUse` (default true since 6.0) they spill to temporary files and continue more slowly; with it disabled, the query fails. Reduce input earlier or precompute."],
            ["When would you use `$facet`?", "When one input needs several **independent summaries in one round trip**, like a search page needing results, total count and counts by brand and price range. Remember each facet re-scans the same in-memory input without indexes, so filter first."]
          ],
          hood: {
            impl: "The server parses the pipeline, runs an optimisation pass, pushes the leading `$match`/`$sort` into the query layer (index scan), and streams the rest.",
            diagram: `client pipeline                 after optimisation
┌──────────────┐               ┌───────────────────────────┐
│ $project     │               │ query layer:              │
│ $match       │  reorder ──►  │  IXSCAN + $match + top-k  │
│ $sort        │  coalesce     │  ($sort+$limit 20)        │
│ $limit 20    │               └─────────────┬─────────────┘
│ $lookup      │                             ▼
│ $unwind      │               ┌───────────────────────────┐
└──────────────┘               │ $lookup+$unwind (merged)  │
                               └─────────────┬─────────────┘
                                             ▼
                               ┌───────────────────────────┐
                               │ $project → cursor batches │
                               └───────────────────────────┘`,
            points: [
              "Stages that can run on each shard (like `$match`, `$project`) run there; the pipeline is split at the first stage that needs all data, which runs on a merging node.",
              "Many stages run in the **slot-based execution engine (SBE)** when eligible, which is faster than the classic engine for `$group` and `$lookup`."
            ]
          }
        }
      ]
    },
    {
      g: "Consistency, replication & scaling",
      items: [
        {
          id: "transactions", t: "Transactions", level: "mid",
          tldr: "Single-document writes are always atomic; multi-document ACID transactions exist for the cases a good schema cannot avoid.",
          points: [
            "Multi-document transactions: **replica sets since 4.0**, **sharded clusters since 4.2**. They give snapshot isolation and all-or-nothing commit across documents and collections.",
            "They run in a **session**. Use the driver's `withTransaction` helper; it retries on `TransientTransactionError` and retries the commit on `UnknownTransactionCommitResult`.",
            "Default maximum runtime is **60 seconds** (`transactionLifetimeLimitSeconds`); longer ones are aborted. Keep them short and touch few documents.",
            "Conflicts: if two transactions write the same document, one gets a **write conflict** and must retry. A transaction does not block plain reads.",
            "Use them for things like money transfers between two accounts, or order + inventory + ledger updates that must be consistent together.",
            "First ask whether **embedding** makes the change a single-document update; that is cheaper and naturally atomic."
          ],
          code: {
            title: "Transfer with the Node.js driver",
            src: `const session = client.startSession();
try {
  await session.withTransaction(async () => {
    const accounts = client.db("bank").collection("accounts");
    const res = await accounts.updateOne(
      { _id: "A", balance: { $gte: 100 } },
      { $inc: { balance: -100 } },
      { session }
    );
    if (res.modifiedCount !== 1) throw new Error("insufficient funds"); // aborts
    await accounts.updateOne({ _id: "B" }, { $inc: { balance: 100 } }, { session });
  }, {
    readConcern: { level: "snapshot" },
    writeConcern: { w: "majority" }
  });
} finally {
  await session.endSession();
}`
          },
          tips: [
            "Pass `{ session }` to **every** operation inside the callback; an operation without it runs outside the transaction.",
            "The callback may run more than once on retry, so keep it free of non-idempotent side effects such as sending emails."
          ],
          qa: [
            ["Does MongoDB support ACID transactions?", "Yes. Every **single-document** write is atomic. Since 4.0 (replica sets) and 4.2 (sharded clusters) there are **multi-document ACID transactions** with snapshot isolation. They are slower than single-document writes, so schema design should make them the exception."],
            ["When do you actually need a multi-document transaction?", "When an invariant spans **several documents that cannot be embedded together**: a transfer between two accounts, creating an order while decrementing stock in another collection, or keeping a ledger and a balance in sync. If one document could hold the data, prefer that."],
            ["What are the limitations of transactions?", "Default **60 s** lifetime, extra latency and cache pressure for long transactions, **write conflicts** that require retries, and cross-shard transactions use two-phase commit, which is slower. You cannot write to capped collections or system collections inside them."],
            ["What is `TransientTransactionError`?", "An error label meaning the whole transaction can be **retried from the start**, e.g. after a write conflict or a primary failover. `withTransaction` retries automatically; with the core API you must catch the label and retry yourself."]
          ]
        },
        {
          id: "read-write-concerns", t: "Read/write concerns & read preference", level: "adv",
          tldr: "Write concern says how many members must confirm a write; read concern says how durable the data you read must be; read preference says which member to read from.",
          points: [
            "**Write concern** `w`: `0` (fire and forget), `1` (primary only), `'majority'` (default since 5.0), or a number. `j: true` waits for the journal; `wtimeout` bounds the wait.",
            "A `w: 1` write acknowledged by a primary that dies before replicating can be **rolled back** when it rejoins. `majority` writes survive failover.",
            "**Read concern**: `local` (default; latest on that node, may be rolled back), `available` (like local, for sharded edge cases), `majority` (only majority-committed data), `linearizable` (primary only, reflects all prior majority writes), `snapshot` (transactions and point-in-time reads).",
            "**Read preference**: `primary` (default), `primaryPreferred`, `secondary`, `secondaryPreferred`, `nearest`; can add tag sets and `maxStalenessSeconds` (minimum 90).",
            "Reading from secondaries gives **eventually consistent** data. Use **causally consistent sessions** with majority concerns to read your own writes on a secondary.",
            "Since 8.0, `majority` writes are acknowledged once a majority has **written the oplog entry**, not necessarily applied it, which lowers latency."
          ],
          table: {
            title: "Picking settings",
            head: ["Need", "Write concern", "Read side"],
            rows: [
              ["Payments, orders", "`w: 'majority'`", "`readConcern: 'majority'`, `primary`"],
              ["Read-your-own-writes on secondaries", "`w: 'majority'`", "Causal session + `majority`"],
              ["Analytics on stale-tolerant data", "Default", "`secondary` with tags (analytics node)"],
              ["Lowest latency for geo-distributed reads", "Default", "`nearest`"],
              ["High-volume metrics you can lose", "`w: 1` (or `0`)", "`local`"]
            ]
          },
          code: {
            title: "Setting concerns in the Node.js driver",
            src: `const client = new MongoClient(uri, {
  w: "majority", journal: true, wtimeoutMS: 5000,
  readConcernLevel: "majority",
  readPreference: "primary"
});

// Per operation: analytics query from a tagged secondary
db.collection("events").find({ day: "2026-12-01" }, {
  readPreference: new ReadPreference("secondary", [{ use: "analytics" }])
});

// Read-your-writes on secondaries
const s = client.startSession({ causalConsistency: true });`
          },
          tips: [
            "`secondaryPreferred` is not free capacity: if secondaries take reads and one fails, the rest may be overloaded right when you need them.",
            "`wtimeout` expiring does **not** undo the write; it only stops waiting. The write may still replicate."
          ],
          qa: [
            ["Difference between write concern `w: 1` and `w: 'majority'`?", "`w: 1` returns after the **primary** applies the write. If that primary crashes before secondaries copy it, the write can be **rolled back** after a new primary is elected.\n`w: 'majority'` waits until a **majority** of voting members have it, so it survives any single failover. It adds latency of one replication round trip."],
            ["What is read concern `majority` vs `local`?", "`local` returns the newest data on the queried node, even if it might later be rolled back. `majority` returns only data acknowledged by a majority, so it **will never be rolled back**. It may be slightly older than the latest write."],
            ["When would you read from secondaries?", "For workloads that tolerate **stale data**: reporting, analytics on a dedicated hidden or tagged member, or geo-local reads with `nearest`. Not for read-after-write flows unless you use causal consistency. It is not a substitute for sharding when you need more capacity."],
            ["How do you guarantee read-your-own-writes in a replica set?", "Read from the **primary**, or use a **causally consistent session** with write concern `majority` and read concern `majority`. The session passes an operation time, and the secondary waits until it has caught up before answering."]
          ]
        },
        {
          id: "replica-sets", t: "Replica sets, elections & oplog", level: "mid",
          tldr: "A replica set is a group of mongod nodes with one primary and copies kept in sync through the oplog, giving automatic failover.",
          points: [
            "**Primary** takes all writes and records them in the **oplog** (`local.oplog.rs`, a capped collection). **Secondaries** pull the oplog and apply it, in parallel batches.",
            "Oplog entries are **idempotent** (e.g. `$inc` is recorded as the resulting `$set`), so replaying them is safe.",
            "Members heartbeat each other every 2 seconds. If the primary is unreachable for `electionTimeoutMillis` (default **10 s**), a secondary calls an **election**; the candidate needs votes from a **majority** of voting members. The protocol is Raft-like.",
            "Use an **odd number** of voting members (3 or 5) across failure zones. Max 50 members, max **7 voting**.",
            "Special members: **arbiter** (votes, no data; discouraged), **hidden** (no client reads, good for backups/analytics), **delayed** (lags on purpose to recover from mistakes), `priority: 0` (never becomes primary).",
            "The **oplog window** (hours of history) decides how long a member can be down and still catch up without a full initial sync, and how far back change streams can resume."
          ],
          code: {
            title: "Initiating a 3-member replica set",
            src: `rs.initiate({
  _id: "rs0",
  members: [
    { _id: 0, host: "db1:27017", priority: 2 },
    { _id: 1, host: "db2:27017", priority: 1 },
    { _id: 2, host: "db3:27017", priority: 1 }
  ]
});
rs.status();        // states, optimes, replication lag
rs.printSecondaryReplicationInfo();
rs.stepDown(60);    // planned failover for maintenance

// Apps connect with the set name; drivers discover the primary themselves
// mongodb://db1,db2,db3/?replicaSet=rs0&retryWrites=true`
          },
          tips: [
            "**Retryable writes** (on by default in modern drivers) retry a write once after a failover, so most apps survive elections without errors.",
            "Two data centres with 2+1 members: losing the site with two members leaves no majority, so no primary. Put a tie-breaker member in a third site."
          ],
          qa: [
            ["What is a replica set and why use one?", "A group of `mongod` processes holding the same data: one **primary** for writes and **secondaries** that replicate from it. It gives **high availability** (automatic failover), data redundancy, and options for reading or backing up from secondaries."],
            ["How does election work in MongoDB?", "Members exchange **heartbeats** every 2 s. If secondaries cannot reach the primary for the election timeout (10 s default), an eligible secondary increments the **term** and requests votes. It wins with a **majority of voting members**, preferring the most up-to-date and highest-priority nodes. Drivers then discover the new primary, and retryable writes cover the gap."],
            ["What is the oplog?", "The **operations log**: a capped collection on each member recording every data change as an idempotent operation. Secondaries tail the primary's oplog to replicate; change streams and point-in-time recovery also use it. Its size defines the **replication window**."],
            ["Why is an odd number of members recommended?", "Elections need a **strict majority**. With 4 members, majority is 3, so you tolerate only 1 failure, the same as with 3 members but with more cost. Odd counts maximise fault tolerance per member and avoid split votes."]
          ],
          hood: {
            impl: "Writes go to the primary's data and oplog in one storage transaction; secondaries fetch oplog batches, apply them and report progress back.",
            diagram: `          writes (w: majority)
 client ─────────────────────┐
                             ▼
                    ┌─────────────────┐
                    │    PRIMARY      │
                    │ data + oplog.rs │
                    └──┬───────────┬──┘
     tail oplog (pull) │           │ tail oplog (pull)
          ┌────────────▼──┐   ┌────▼──────────┐
          │  SECONDARY 1  │   │  SECONDARY 2  │
          │ apply batches │   │ apply batches │
          └───────┬───────┘   └───────┬───────┘
                  └─── ack progress ──┘
   majority-commit point advances when 2 of 3 have the entry
   heartbeats every 2 s; no primary for 10 s → election`,
            points: [
              "The **majority-commit point** is the newest oplog entry known to be on a majority; `majority` reads see data up to it.",
              "Secondaries can sync from another secondary (**chained replication**) to save cross-region bandwidth."
            ]
          }
        },
        {
          id: "sharding", t: "Sharding & shard keys", level: "adv",
          tldr: "Sharding partitions a collection across replica sets by shard key; the key choice decides whether load and queries spread evenly.",
          points: [
            "Components: **shards** (each a replica set), **mongos** routers (stateless, route by key), **config servers** (a replica set holding metadata; since 8.0 it can also act as a data shard, a **config shard**).",
            "Data is split into contiguous key **ranges (chunks)**; default range size is 128 MB. The **balancer** migrates ranges to keep data evenly spread.",
            "A good shard key has **high cardinality**, **low frequency** (no value dominates), **non-monotonic** writes, and appears in most queries so they are **targeted**.",
            "**Ranged** sharding keeps nearby keys together (efficient range queries) but a monotonically increasing key (timestamp, ObjectId) sends every insert to the last chunk: a **hot shard**.",
            "**Hashed** sharding spreads writes evenly but turns range queries into **scatter-gather** across all shards. A compound key like `{ tenantId: 1, _id: 'hashed' }` can mix the two.",
            "Changing your mind: refine a key by adding suffix fields (4.4+) or **reshard** online with `reshardCollection` (5.0+). Zones pin ranges to shards (e.g. data residency)."
          ],
          table: {
            title: "Shard key strategies",
            head: ["Strategy", "Good for", "Watch out for"],
            rows: [
              ["Ranged on `{ customerId: 1 }`", "Targeted queries per customer", "A giant customer = jumbo chunk"],
              ["Ranged on `{ createdAt: 1 }`", "Time-range queries", "All inserts on one shard (hot)"],
              ["Hashed on `{ _id: 'hashed' }`", "Even write distribution", "Range queries hit all shards"],
              ["Compound `{ tenantId: 1, orderId: 1 }`", "Multi-tenant SaaS", "Queries must include `tenantId`"],
              ["Zoned ranges", "Data residency, tiered storage", "Manual zone design"]
            ]
          },
          code: [
            {
              title: "Hot shard vs hashed spread (plain-JS simulation)",
              src: `// 3 shards, ranged chunks on an increasing orderId vs a hashed orderId
const ranges = [[0, 1000], [1000, 2000], [2000, Infinity]];
const fnv1a = s => {
  let h = 2166136261;
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
};
const ranged = [0, 0, 0], hashed = [0, 0, 0];
for (let orderId = 5000; orderId < 5600; orderId++) {   // new orders: ids only grow
  ranged[ranges.findIndex(([lo, hi]) => orderId >= lo && orderId < hi)]++;
  hashed[fnv1a(orderId) % 3]++;
}
console.log('ranged inserts per shard:', ranged);
console.log('hashed inserts per shard:', hashed);`,
              out: `ranged inserts per shard: [ 0, 0, 600 ]
hashed inserts per shard: [ 200, 207, 193 ]`
            },
            {
              title: "Sharding a collection",
              src: `sh.enableSharding("shop");   // optional since 6.0
db.orders.createIndex({ customerId: 1, orderId: 1 });
sh.shardCollection("shop.orders", { customerId: 1, orderId: 1 });

sh.shardCollection("shop.events", { deviceId: "hashed" });
sh.status();                 // shards, ranges, balancer state

// Targeted (has the shard key prefix) vs scatter-gather
db.orders.find({ customerId: 42 });          // one shard
db.orders.find({ status: "paid" });          // all shards

// Change the key online (5.0+)
db.adminCommand({ reshardCollection: "shop.orders", key: { region: 1, customerId: 1 } });`
            }
          ],
          tips: [
            "A **jumbo chunk** happens when one shard-key value has too much data; it cannot be split. Avoid low-cardinality keys like `status` or `country` alone.",
            "Unique indexes on a sharded collection must include the shard key as a prefix, because each shard enforces uniqueness only locally."
          ],
          qa: [
            ["How do you choose a shard key?", "Pick a field (or compound) with **high cardinality**, **even frequency**, and **non-monotonic** insert values, that is present in most queries so mongos can **target** one shard. Validate it against your top queries and write pattern. Common good choices: `{ tenantId, someId }` or a hashed id when queries are mostly by exact key."],
            ["Difference between hashed and ranged sharding?", "**Ranged** keeps documents with close key values in the same chunk, so range queries are targeted, but increasing keys create a hot shard. **Hashed** shards on a hash of the value, spreading inserts evenly, but range queries on the key must go to **every shard**."],
            ["What is a hot shard and how do you fix it?", "One shard receives a disproportionate share of traffic, usually because the shard key is **monotonically increasing** or has a dominant value. Fix it with a hashed or compound key, resharding with `reshardCollection`, or adding a higher-cardinality suffix with `refineCollectionShardKey`."],
            ["What does the balancer do?", "It runs in the background on the config server primary and **migrates ranges** between shards when data is unevenly distributed, so each shard holds a similar amount. Migrations copy data, sync later changes, then update metadata. You can schedule a balancing window to avoid peak hours."],
            ["When should you shard?", "When a single replica set can no longer hold the **data size** or **write throughput**, or the working set no longer fits in RAM, even after vertical scaling and index/query tuning. Sharding adds operational complexity, so do not start with it unless you know you will need it."]
          ],
          hood: {
            impl: "mongos caches the routing table from the config servers and sends each operation to the shards whose ranges can contain the matching shard-key values.",
            diagram: `        app ──► ┌────────┐     ┌──────────────────────┐
                │ mongos │◄───►│ config servers (RS)  │
                └───┬────┘     │ ranges → shard map   │
                    │          └──────────────────────┘
     ┌──────────────┼──────────────┐
     ▼              ▼              ▼
┌──────────┐  ┌──────────┐  ┌──────────┐
│ shard A  │  │ shard B  │  │ shard C  │   each = replica set
│ [min,100)│  │[100,500) │  │[500,max) │   ranges of shard key
└──────────┘  └──────────┘  └──────────┘
 query with key = 42      → shard A only (targeted)
 query without the key    → A, B, C then merge (scatter-gather)
 balancer: moves ranges A ⇄ B ⇄ C to even out data size`,
            points: [
              "Each shard verifies the routing **version** on every request; a stale mongos gets an error, refreshes its cache and retries.",
              "Collections that are not sharded live on the database's **primary shard** (or can be placed with `moveCollection` in 8.0)."
            ]
          }
        }
      ]
    },
    {
      g: "Real-time, search & choosing MongoDB",
      items: [
        {
          id: "change-streams", t: "Change streams", level: "adv",
          tldr: "Change streams push insert/update/delete events to your app in real time, built on the oplog and resumable after failures.",
          points: [
            "Open with `watch()` on a **collection**, **database** or the whole **deployment**. Requires a replica set or sharded cluster (they read the oplog).",
            "Each event has an `operationType` (`insert`, `update`, `replace`, `delete`, `invalidate`, …), the `documentKey`, and for updates an `updateDescription` with changed fields.",
            "`fullDocument: 'updateLookup'` fetches the current document for updates. For exact before/after values, enable **pre- and post-images** on the collection (6.0+).",
            "Every event carries a **resume token** (`_id`). Store it after processing; on restart pass `resumeAfter` / `startAfter` to continue without missing events, as long as it is still in the **oplog window**.",
            "You can filter and reshape events with a pipeline (`$match`, `$project`) so the server sends only what you need.",
            "Uses: cache invalidation, syncing to search or analytics, event-driven microservices, notifications. For delivery to external systems, the **Kafka connector** or Atlas Triggers build on the same feature."
          ],
          code: {
            title: "Resumable change stream (Node.js driver)",
            src: `const pipeline = [
  { $match: { operationType: { $in: ["insert", "update"] }, "fullDocument.status": "paid" } }
];
const token = await loadSavedToken();            // from your own store
const stream = db.collection("orders").watch(pipeline, {
  fullDocument: "updateLookup",
  ...(token && { resumeAfter: token })
});

for await (const change of stream) {
  await publishToKafka(change.fullDocument);     // make this idempotent
  await saveToken(change._id);                   // checkpoint AFTER processing
}`
          },
          tips: [
            "Processing is **at-least-once** around restarts: you may see an event again if you crashed before saving the token, so make handlers idempotent.",
            "`updateLookup` returns the document **as it is now**, which may include later changes than the event itself."
          ],
          qa: [
            ["What are change streams?", "An API to **subscribe to data changes** on a collection, database or cluster. They are built on the **oplog**, ordered, resumable with a resume token, and filtered with an aggregation pipeline. They only report majority-committed changes, so you never see events that are later rolled back."],
            ["How do you avoid losing events if your consumer crashes?", "Persist the **resume token** after each processed event and restart with `resumeAfter`. This works if the token is still within the **oplog window**, so size the oplog for your worst-case downtime and keep handlers idempotent."],
            ["Change streams vs polling the database?", "Polling adds load and latency and misses intermediate states or deletes unless you add soft-delete flags. **Change streams** push each change with low latency and ordering, at the cost of one long-lived cursor per stream."]
          ]
        },
        {
          id: "atlas-search", t: "Atlas Search & Vector Search", level: "mid",
          tldr: "Atlas Search adds Lucene full-text search and Vector Search adds semantic similarity search, both as aggregation stages next to your data.",
          points: [
            "**Atlas Search** runs a Lucene-based `mongot` process beside `mongod`, kept in sync from the oplog. Query it with the `$search` (or `$searchMeta`) stage, which must be **first** in the pipeline.",
            "It offers what `$text` lacks: analyzers per language, fuzzy matching (typos), autocomplete, relevance scoring and boosting, highlighting and facets.",
            "**Vector Search** indexes embedding arrays and runs approximate nearest-neighbour (HNSW) search via `$vectorSearch` with `queryVector`, `numCandidates`, `limit` and an optional pre-`filter`.",
            "Typical use: **RAG** for LLM apps; store chunks, metadata and embeddings in one document, then combine vector similarity with normal filters.",
            "Search indexes are separate from normal B-tree indexes and are **eventually consistent** (a short lag after writes). They are also available for self-managed deployments through `mongot`.",
            "Self-hosted alternative: sync to Elasticsearch/OpenSearch with change streams; Atlas Search avoids that extra pipeline."
          ],
          table: {
            title: "$text vs Atlas Search vs Vector Search",
            head: ["Feature", "$text index", "Atlas Search / Vector Search"],
            rows: [
              ["Engine", "Built into mongod", "Lucene in `mongot`"],
              ["Fuzzy / autocomplete", "No", "Yes (`fuzzy`, `autocomplete`)"],
              ["Relevance tuning", "Basic `textScore`, weights", "Scoring, boosts, compound clauses"],
              ["Semantic similarity", "No", "`$vectorSearch` on embeddings"],
              ["Consistency", "Updated with the write", "Eventually consistent, small lag"],
              ["Pipeline position", "`$match` with `$text` first", "`$search` / `$vectorSearch` must be first"]
            ]
          },
          code: {
            title: "Keyword and vector queries",
            src: `db.movies.aggregate([
  { $search: {
      index: "default",
      text: { query: "space advnture", path: ["title", "plot"], fuzzy: { maxEdits: 1 } }
  } },
  { $limit: 10 },
  { $project: { title: 1, score: { $meta: "searchScore" } } }
]);

db.docs.aggregate([
  { $vectorSearch: {
      index: "embedding_idx",
      path: "embedding",
      queryVector: queryEmbedding,          // e.g. 1024 floats from an embedding model
      numCandidates: 200,                    // ANN breadth; more = better recall, slower
      limit: 5,
      filter: { lang: "en" }                 // field must be indexed as type "filter"
  } },
  { $project: { text: 1, score: { $meta: "vectorSearchScore" } } }
]);`
          },
          tips: [
            "`numCandidates` is usually 10–20× `limit`. Too low hurts recall; too high costs latency.",
            "Embeddings must come from the **same model** for documents and queries, with the same dimensions as the index definition."
          ],
          qa: [
            ["Difference between a `$text` index and Atlas Search?", "`$text` is a basic built-in keyword index: stemming and stop words, one per collection, no fuzzy matching or autocomplete. **Atlas Search** is a full Lucene engine with analyzers, fuzzy, autocomplete, facets, highlighting and fine relevance control, queried with `$search`. For real product search, use Atlas Search or a dedicated engine."],
            ["How would you build a RAG feature on MongoDB?", "Chunk documents, compute **embeddings** with a model, store `{ text, metadata, embedding }` documents, and create a **vector search index** on `embedding` with filter fields. At query time, embed the question, run `$vectorSearch` with metadata filters, and pass the top chunks to the LLM. Optionally combine with `$search` for hybrid keyword + semantic ranking."],
            ["Why must `$search` and `$vectorSearch` be the first stage?", "They are executed by the **search process**, not by the normal query engine. The search engine produces the initial ranked candidate set, and the rest of the pipeline runs on `mongod` on top of it."]
          ]
        },
        {
          id: "when-and-versions", t: "When (not) to use MongoDB & versions", level: "basic",
          tldr: "Great for aggregate-shaped, evolving, high-scale operational data; a poor fit for join-heavy relational models and big ad-hoc analytics.",
          points: [
            "Good fit: catalogs, content and user profiles, IoT and event data (time series), mobile/real-time apps, multi-tenant SaaS, AI apps that need operational data and vectors together.",
            "Poor fit: **highly relational** data with many-to-many joins in most queries, heavy cross-entity **constraints** (foreign keys, complex checks), **OLAP** reporting with ad-hoc joins over large datasets, and small teams with simple relational data already served well by PostgreSQL.",
            "PostgreSQL `JSONB` covers some document needs inside a relational database; MongoDB wins on native horizontal scaling and document-first tooling.",
            "**8.0** (Oct 2024): major performance work, `_id` express path, query settings, `updateOne` `sort`, config shard, `moveCollection`/`unshardCollection`, Queryable Encryption range queries.",
            "**9.0** (released Sept 28, 2026) is the current major. It adds a per-operation query memory limit, query stats on by default, and un-deprecates server-side JS (`$function`, `$accumulator`, `$where`). Minor releases (8.2, 8.3 …) ship to Atlas first; from 9.0 self-managed users get an annual **x.5 Feature Update** release.",
            "Licensing: Community Server is under **SSPL** (not OSI open source); Enterprise Advanced and Atlas are commercial."
          ],
          table: {
            title: "MongoDB vs PostgreSQL in one glance",
            head: ["Aspect", "MongoDB", "PostgreSQL"],
            rows: [
              ["Data model", "Documents (BSON)", "Tables + JSONB"],
              ["Schema", "Flexible, optional validation", "Strict, with migrations"],
              ["Joins", "`$lookup` (limited planner)", "Rich join planner"],
              ["Horizontal scale", "Built-in sharding", "Extensions (e.g. Citus) or app-level"],
              ["Transactions", "Single-doc atomic; multi-doc available", "Full ACID by default"],
              ["Best at", "Aggregate-shaped, high-scale OLTP", "Relational integrity, complex queries"]
            ]
          },
          tips: [
            "Interview tip: never say MongoDB is \"faster\" or \"better\" in general. Say it is faster **for access patterns that match the document model**.",
            "Check the version in use with `db.version()`; minor releases can lag between Atlas and self-managed clusters."
          ],
          qa: [
            ["When would you not use MongoDB?", "When the data is **highly relational** and queried from many angles with joins, when you need strong **multi-entity constraints** everywhere, when the workload is mainly **analytical** (large ad-hoc aggregations and joins: use a warehouse), or when the team and data are small and a relational database already fits."],
            ["MongoDB vs PostgreSQL: how do you choose?", "Start from **access patterns and constraints**. If the app reads and writes self-contained aggregates, the schema evolves quickly and you expect to scale out, MongoDB fits. If integrity across many entities, complex joins and reporting dominate, PostgreSQL fits. Postgres `JSONB` can cover a little document flexibility inside a relational design."],
            ["What changed in recent MongoDB versions?", "**8.0** focused on performance (faster reads, bulk writes and replication), added query settings to pin plans, the `_id` express path, Queryable Encryption range queries and easier sharding operations (config shard, `moveCollection`, `unshardCollection`). **9.0** (Sept 2026) adds per-operation memory limits, query stats by default and an annual Feature Update release model for self-managed users."],
            ["Is MongoDB open source?", "The Community Server source is available under the **SSPL**, which the OSI does not recognise as open source. It is free to use, but offering it as a managed service has restrictions. Drivers are Apache-licensed."]
          ]
        }
      ]
    }
  ]
});
