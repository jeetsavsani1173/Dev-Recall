/* Dev Recall — RAG & Vector Databases interview cheat sheet.
   Sources consulted: Anthropic "Contextual Retrieval" engineering post, pgvector README (v0.8.x),
   FAISS wiki, Qdrant / Weaviate / Milvus / Pinecone / Chroma docs, Sentence-Transformers docs,
   OpenAI embeddings guide, RAGAS docs, Microsoft GraphRAG docs, the HNSW paper (Malkov & Yashunin),
   the RRF paper (Cormack et al.), and common interview lists (roadmap.sh, GitHub LLM interview repos).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. Library / vector-DB snippets are illustrative and have no `out`. */
DR.register({
  id: "rag",
  module: "ai",
  title: "RAG & Vector Databases",
  sub: "Chunking, embeddings, ANN indexes, hybrid search, re-ranking and RAG evaluation",
  lang: "py",
  intro: "RAG interviews check whether you can build a retrieval system that **finds the right text and makes the model use it**. Expect questions on chunking, embeddings and similarity metrics, how HNSW and IVF trade recall for speed, picking a vector DB, hybrid search with BM25 and RRF, re-ranking, evaluation metrics and how to debug a bad answer. The small Python demos are pure standard library so you can see the maths; the library code shows real APIs. Read the 15-minute revision first, then switch to **Quiz** mode.",
  quick: [
    "**RAG** = retrieve relevant chunks at query time and put them in the prompt. Use it for private, fresh or large knowledge. Fine-tuning changes **behaviour and style**, not reliable facts.",
    "Pipeline: **ingest → parse → chunk → embed → index** (offline), then **query → retrieve → rerank → generate with citations** (online).",
    "Most RAG failures are **retrieval failures**. Debug retrieval first: was the right chunk in the top-k at all?",
    "Chunking: start with **recursive splitting** at ~200–800 tokens with **10–20% overlap**. Split by document structure (headings, sections) when you have it.",
    "**Small-to-big / parent-child**: search small precise chunks, then send their larger parent section to the LLM.",
    "Embeddings: the **same model** must embed documents and queries. Changing the model means **re-embedding everything**.",
    "If vectors are **L2-normalised**, cosine similarity = dot product, and Euclidean distance ranks the same way. Normalise, then use dot product (fastest).",
    "Exact (flat) search is O(N·d) per query. **ANN** indexes trade a little **recall** for big gains in **latency**: HNSW (graph), IVF (clusters), PQ (compression).",
    "**HNSW**: multi-layer proximity graph. Knobs: `M` (links per node), `ef_construction` (build quality), `ef_search` (query recall vs speed). Fast and accurate but memory-heavy.",
    "**IVF**: k-means into `nlist` clusters, search only `nprobe` nearest clusters. **PQ** compresses vectors into short codes, e.g. 6 KB → 96 bytes, at some recall cost.",
    "**Hybrid search** = BM25 (exact words, IDs, codes) + dense vectors (meaning). Merge with **Reciprocal Rank Fusion**: score = Σ 1/(k + rank), k ≈ 60.",
    "**Re-ranking**: a **cross-encoder** reads query and chunk together and is far more accurate than a bi-encoder, but too slow for the whole corpus. Retrieve 50–100, rerank to 5–10.",
    "Query transforms: **rewriting** (chat history → standalone question), **multi-query**, **HyDE** (embed a fake answer), **decomposition** (split multi-hop questions).",
    "Metadata filtering with ANN: **post-filtering** can return fewer than k results. Prefer DBs with **filter-aware** search (pre-filtering or iterative scan).",
    "Evaluate retrieval with **recall@k, precision@k, MRR, nDCG**. Evaluate generation with **faithfulness** (grounded in context) and **answer relevance** (RAGAS, LLM-as-judge).",
    "Multi-tenancy: enforce access control **inside the retrieval query** (tenant filter, namespaces, row-level security), never by asking the LLM to ignore data."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "why-rag", t: "Why RAG? RAG vs fine-tuning vs long context", level: "basic",
          tldr: "RAG gives a model the right facts at query time without retraining it.",
          points: [
            "LLMs only know their **training data** up to a cutoff. They do not know your private docs, and they may **hallucinate** when asked about them.",
            "**Retrieval-Augmented Generation** searches a knowledge base for the question, puts the best passages in the prompt, and asks the model to answer **from those passages**.",
            "Benefits: fresh data (update the index, not the model), **citations** you can check, per-user **access control**, and lower cost than fine-tuning.",
            "**Fine-tuning** is best for teaching a format, tone, task or domain style. It is a poor way to add facts: they are hard to update, hard to cite and can still be hallucinated.",
            "**Long context** (stuffing everything in the prompt) works for small, stable corpora. Anthropic notes that under about 200k tokens you can often skip RAG, especially with **prompt caching**. Past that, cost, latency and \"lost in the middle\" effects grow.",
            "They combine well: a fine-tuned model that follows your citation format, fed by RAG, with a long context window for many retrieved chunks."
          ],
          table: {
            title: "Choosing an approach",
            head: ["Need", "RAG", "Fine-tuning", "Long context"],
            rows: [
              ["Add private / changing facts", "Best: update the index", "Poor: retrain on each change", "OK if small and cached"],
              ["Change style, format, behaviour", "Weak", "Best", "Weak (few-shot only)"],
              ["Cite sources", "Yes, natively", "No", "Possible but harder to verify"],
              ["Per-user permissions", "Yes, filter at retrieval", "No (baked into weights)", "Only by building per-user prompts"],
              ["Corpus size", "Millions of docs", "Limited by training set", "Bounded by window (~100k–1M tokens)"],
              ["Cost per query", "Low (few chunks)", "Low at inference, high to train", "High (many tokens each call)"],
              ["Main risk", "Bad retrieval", "Stale facts, forgetting", "Cost, latency, lost in the middle"]
            ]
          },
          tips: [
            "Do not say \"fine-tuning teaches the model our documents\". Interviewers want to hear that fine-tuning changes **behaviour**, RAG supplies **knowledge**.",
            "\"Lost in the middle\": models use facts at the start and end of a long prompt better than facts buried in the middle. Put the best chunks first (or last)."
          ],
          qa: [
            ["What is RAG and why use it?", "**Retrieval-Augmented Generation** retrieves relevant passages from an external knowledge base at query time and adds them to the prompt, so the model answers from real, current data.\nIt reduces hallucination, keeps knowledge fresh without retraining, gives citations and lets you enforce per-user permissions at retrieval time."],
            ["RAG vs fine-tuning: when do you pick each?", "Pick **RAG** when the problem is knowledge: private docs, data that changes, need for citations or access control. Pick **fine-tuning** when the problem is behaviour: output format, tone, a narrow task, or a smaller cheaper model that must act like a bigger one.\nOften you do both: fine-tune for format, RAG for facts."],
            ["Context windows are now 1M tokens. Is RAG dead?", "No. **Long context** is great for a small, stable corpus, especially with prompt caching. But for millions of documents you cannot fit everything, every call pays for all those tokens, latency grows, and recall of facts in the middle of a long prompt drops.\nRAG also gives access control and freshness. In practice teams use RAG to select data and a long window to include more of it."],
            ["Does RAG eliminate hallucinations?", "No, it **reduces** them. The model can still ignore the context, mix it with prior knowledge, or answer when retrieval found nothing relevant. You need a grounding prompt (\"answer only from sources, say I don't know otherwise\"), citations, and **faithfulness** evaluation."]
          ]
        },
        {
          id: "pipeline", t: "The RAG pipeline end to end", level: "basic",
          tldr: "Offline: ingest, parse, chunk, embed, index. Online: rewrite, retrieve, rerank, generate, cite.",
          points: [
            "**Ingest**: pull documents from sources (S3, Confluence, DBs, websites) with IDs, timestamps and permissions.",
            "**Parse**: turn PDF, HTML, DOCX and slides into clean text plus structure (headings, tables, page numbers).",
            "**Chunk**: split into retrievable units and attach **metadata** (doc id, section, page, tenant, ACL, updated_at).",
            "**Embed and index**: turn each chunk into a vector, store it in a vector index next to its text and metadata. Often also build a **BM25** keyword index.",
            "**Retrieve**: embed the (possibly rewritten) query, get top-k from dense and/or keyword search, apply metadata filters.",
            "**Rerank and generate**: rerank candidates with a cross-encoder, keep the best few, build a prompt with numbered sources, and ask for an answer with **citations**."
          ],
          code: {
            title: "Minimal RAG loop (illustrative, OpenAI-style client)",
            src: `from openai import OpenAI

client = OpenAI()
EMBED = "text-embedding-3-small"

def embed(texts):
    resp = client.embeddings.create(model=EMBED, input=texts)
    return [d.embedding for d in resp.data]

def answer(question, store, k=5):
    q_vec = embed([question])[0]
    hits = store.search(q_vec, k=k)            # your vector DB call
    sources = "\\n\\n".join(f"[{i+1}] {h.text}" for i, h in enumerate(hits))
    prompt = (
        "Answer using ONLY the sources below. Cite them like [1]. "
        "If the answer is not in the sources, say you don't know.\\n\\n"
        f"Sources:\\n{sources}\\n\\nQuestion: {question}"
    )
    resp = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0,
    )
    return resp.choices[0].message.content, hits`
          },
          tips: [
            "Store the **chunk text and metadata** with the vector. You need the text for the prompt and the metadata for filters and citations.",
            "Log every stage (query, rewritten query, retrieved ids and scores, reranked ids, final prompt). Without these logs you cannot debug bad answers."
          ],
          qa: [
            ["Walk me through a RAG pipeline.", "**Offline**: ingest documents, parse them to clean text with structure, chunk them, attach metadata, embed each chunk and write vectors plus text to a vector index (and often a BM25 index).\n**Online**: rewrite the user query if needed, embed it, run dense and keyword search with metadata filters, fuse results, rerank with a cross-encoder, put the top few chunks in a grounded prompt, generate an answer with citations, and log everything for evaluation."],
            ["Which parts run offline and which at query time?", "Parsing, chunking, embedding documents and building indexes are **offline / ingestion-time** and can be batched. Query embedding, retrieval, reranking and generation run **per request**, so they decide latency. Expensive enrichment (contextual chunk headers, summaries) belongs offline."],
            ["Where would you add caching in a RAG system?", "Cache **query embeddings** for repeated queries, cache **retrieval results** keyed by normalised query plus filters, use **prompt caching** for a stable system prompt, and optionally a **semantic cache** of final answers for near-duplicate questions. Invalidate caches when the index is updated."]
          ],
          hood: {
            impl: "Two pipelines share one index: a batch ingestion job writes it, and a low-latency query service reads it.",
            diagram: `OFFLINE (ingestion)
┌────────┐  ┌───────┐  ┌───────┐  ┌───────┐  ┌──────────────┐
│ Ingest │─►│ Parse │─►│ Chunk │─►│ Embed │─►│ Vector index │
└────────┘  └───────┘  └───────┘  └───────┘  │ + BM25 index │
                                             └──────┬───────┘
ONLINE (per query)                                  │
┌────────┐  ┌─────────┐  ┌──────────┐  ┌────────┐  ┌▼─────────┐
│ Answer │◄─│ Generate│◄─│  Rerank  │◄─│  Fuse  │◄─│ Retrieve │
│ + cite │  │  (LLM)  │  │ (cross-  │  │ (RRF)  │  │ dense +  │
└────────┘  └─────────┘  │ encoder) │  └────────┘  │ keyword  │
                         └──────────┘              └▲─────────┘
                                 query → rewrite → embed`,
            points: [
              "Ingestion is throughput-bound (batch embedding calls, bulk upserts). Query time is latency-bound (one embedding call, one search, one rerank, one LLM call).",
              "The index is the contract between them: same embedding model, same chunk schema, same metadata fields."
            ]
          }
        },
        {
          id: "parsing", t: "Document parsing: PDFs, tables & layout", level: "mid",
          tldr: "Garbage in, garbage out: bad text extraction ruins retrieval before chunking even starts.",
          points: [
            "PDFs store **positioned glyphs**, not paragraphs. Naive extraction breaks reading order, merges columns, and splits words with hyphens or headers/footers.",
            "Use **layout-aware parsers** (e.g. Unstructured, PyMuPDF, pdfplumber, Docling, cloud document AI) that return elements: title, paragraph, list, table, image, with page numbers.",
            "**Scanned PDFs** need **OCR**. Check text density per page to detect them.",
            "**Tables**: keep each table together, convert to Markdown or HTML, repeat the header row if you must split it, and optionally add an LLM-written summary for retrieval.",
            "**Images and charts**: caption them with a vision model, or embed them with a multimodal model. Keep a link to the original page for citations.",
            "Clean up: remove repeated headers, footers and page numbers; normalise whitespace and Unicode; keep headings as structure for chunking."
          ],
          table: {
            title: "Content types and how to handle them",
            head: ["Content", "Problem", "Approach"],
            rows: [
              ["Multi-column PDF", "Columns interleaved", "Layout-aware parser with reading-order detection"],
              ["Scanned PDF", "No text layer", "OCR, then layout analysis"],
              ["Tables", "Rows split across chunks, lost headers", "Keep whole; Markdown/HTML; add a summary"],
              ["Charts / images", "Not text", "Vision-model captions or multimodal embeddings"],
              ["HTML pages", "Navigation and boilerplate noise", "Extract main content; keep headings"],
              ["Slides", "Little text, much layout", "Per-slide chunks with title + speaker notes"]
            ]
          },
          code: {
            title: "Element-based parsing (illustrative, unstructured)",
            src: `from unstructured.partition.pdf import partition_pdf

elements = partition_pdf("report.pdf", strategy="hi_res", infer_table_structure=True)
for el in elements:
    page = el.metadata.page_number
    if el.category == "Table":
        text = el.metadata.text_as_html     # keep table structure
    else:
        text = el.text
    print(el.category, page, text[:60])`
          },
          tips: [
            "Look at the parsed text of 20 random documents before tuning anything else. Many \"embedding problems\" are really parsing problems.",
            "Keep page numbers and section paths in metadata. You need them for citations and for parent-section expansion."
          ],
          qa: [
            ["How do you handle tables in RAG?", "Parse them with a **table-aware parser**, keep each table as one unit, and serialise it as Markdown or HTML so rows and columns survive. For retrieval, add a short **summary** or the caption and nearby heading, and embed that; return the full table to the LLM.\nFor large tables, split by rows but repeat the header in every piece. For numeric questions, consider text-to-SQL over the structured data instead of RAG."],
            ["Why is PDF extraction hard?", "A PDF is a set of **drawing instructions**: characters at x/y positions. It has no paragraphs, reading order or table cells. Extractors must rebuild these from geometry, which fails on multi-column layouts, rotated text, headers and footers, and scanned pages that have no text layer at all."],
            ["How would you handle images and diagrams in documents?", "Either generate a **text caption** with a vision-language model and index the caption, or use a **multimodal embedding** model so images and text share a vector space. Store a pointer to the original image and page so the UI can show it and the citation can link to it."]
          ]
        }
      ]
    },
    {
      g: "Chunking & embeddings",
      items: [
        {
          id: "chunking", t: "Chunking strategies & overlap", level: "basic",
          tldr: "Chunks must be small enough to be precise and large enough to make sense alone.",
          points: [
            "**Fixed-size**: split every N tokens. Simple and predictable, but cuts sentences and ideas in half.",
            "**Recursive**: try to split on paragraphs, then lines, then sentences, then words, until each piece fits the size limit. A strong default.",
            "**By structure**: split on Markdown/HTML headings, code functions, legal clauses or FAQ entries. Best when documents have a clear structure.",
            "**Semantic**: embed sentences and start a new chunk where similarity between neighbours drops. Topic-aligned, but slower and not always better.",
            "**Overlap** (10–20%) repeats the end of one chunk at the start of the next so facts that cross a boundary are not lost.",
            "Trade-off: **small chunks** give precise matches but little context; **large chunks** carry context but dilute the embedding and waste prompt tokens."
          ],
          table: {
            title: "Chunking strategies compared",
            head: ["Strategy", "Pros", "Cons", "Good for"],
            rows: [
              ["Fixed-size (+ overlap)", "Simple, fast, even sizes", "Cuts mid-sentence", "Baselines, uniform text"],
              ["Recursive", "Respects paragraphs and sentences", "Still unaware of meaning", "General default"],
              ["By structure", "Matches how authors organised it", "Needs clean structure, uneven sizes", "Docs, Markdown, code, contracts"],
              ["Semantic", "Topic-coherent chunks", "Extra embedding cost, tuning", "Long unstructured prose"],
              ["Parent-child", "Precise search + rich context", "Two-level storage", "Manuals, long reports"]
            ]
          },
          code: [
            {
              title: "Fixed-size chunking with overlap",
              src: `def chunk_words(words, size, overlap):
    if overlap >= size:
        raise ValueError("overlap must be smaller than size")
    step = size - overlap
    chunks = []
    for start in range(0, len(words), step):
        chunks.append(words[start:start + size])
        if start + size >= len(words):
            break
    return chunks

words = "RAG retrieves relevant chunks then the model answers using only those chunks".split()
for i, c in enumerate(chunk_words(words, size=5, overlap=2)):
    print(i, " ".join(c))`,
              out: `0 RAG retrieves relevant chunks then
1 chunks then the model answers
2 model answers using only those
3 only those chunks`
            },
            {
              title: "Recursive splitting (simplified)",
              src: `def recursive_split(text, max_len, seps=("\\n\\n", "\\n", ". ", " ")):
    if len(text) <= max_len:
        return [text]
    if not seps:
        return [text[i:i + max_len] for i in range(0, len(text), max_len)]
    sep, rest = seps[0], seps[1:]
    if sep not in text:
        return recursive_split(text, max_len, rest)
    chunks, cur = [], ""
    for part in text.split(sep):
        candidate = part if not cur else cur + sep + part
        if len(candidate) <= max_len:
            cur = candidate
        else:
            if cur:
                chunks.append(cur)
            cur = part
    if cur:
        chunks.append(cur)
    out = []
    for c in chunks:
        out.extend(recursive_split(c, max_len, rest) if len(c) > max_len else [c])
    return out

doc = ("# Refunds\\nRefunds take 5 days. Contact billing for help.\\n\\n"
       "# Shipping\\nWe ship worldwide. Express costs extra.")
for c in recursive_split(doc, 50):
    print(repr(c))`,
              out: `'# Refunds'
'Refunds take 5 days. Contact billing for help.'
'# Shipping\\nWe ship worldwide. Express costs extra.'`
            }
          ],
          tips: [
            "Measure chunk size in **tokens** of your embedding model, not characters. Every embedding model has a max input length; text beyond it is truncated silently.",
            "Prepend the document title and section heading to each chunk. It is cheap and often gives a large retrieval boost."
          ],
          qa: [
            ["How do you choose chunk size?", "Start from the **question type**: short factual lookups like small chunks (100–300 tokens); explanations need larger ones (500–1000). Stay under the embedding model's limit. Then **measure**: build a small eval set and compare recall@k for a few sizes and overlaps. There is no universal best size."],
            ["Why use overlap between chunks?", "A fact can span a boundary, for example a sentence that starts at the end of one chunk and ends in the next. **Overlap** repeats a little text so at least one chunk contains the whole fact. The cost is more chunks, more storage and some duplicate hits, so keep it around 10–20%."],
            ["Fixed-size vs recursive vs semantic chunking?", "**Fixed-size** cuts every N tokens regardless of meaning. **Recursive** tries natural separators (paragraph, line, sentence, word) in order, so chunks end at sensible places. **Semantic** uses embeddings to split where the topic changes.\nRecursive is the usual default; structure-based beats all three when the documents have good headings."],
            ["What happens if chunks are too big or too small?", "**Too big**: one vector must represent several topics, so the embedding is blurred and similarity drops; you also waste prompt tokens. **Too small**: chunks lose context (\"it increased by 3%\" without saying what), and answers need many chunks. Parent-child retrieval solves both."]
          ]
        },
        {
          id: "advanced-chunking", t: "Parent-child, semantic & contextual chunks", level: "mid",
          tldr: "Search on small, precise units but give the LLM larger, context-rich text.",
          points: [
            "**Parent-child (small-to-big)**: index small child chunks (sentences or ~200 tokens) for matching, then return their **parent** section (~1–2k tokens) to the LLM.",
            "**Sentence-window retrieval**: match a single sentence, then expand to N sentences before and after.",
            "**Multi-vector**: store several vectors per document, e.g. for its summary, its chunks and hypothetical questions it answers. All point to the same document.",
            "**Contextual retrieval** (Anthropic): before embedding, an LLM writes a 50–100 token note that places the chunk in its document (\"This chunk is from ACME's Q2 2023 10-Q; revenue figures…\") and prepends it. Apply the same to the BM25 index.",
            "Anthropic reported contextual embeddings + contextual BM25 cut failed retrievals by **49%**, and by **67%** with reranking. Prompt caching makes the per-chunk LLM calls cheap.",
            "**Semantic chunking**: compute similarity between consecutive sentences and cut where it drops below a threshold or percentile."
          ],
          code: [
            {
              title: "Small-to-big: match children, return unique parents",
              src: `parents = {
    "p1": "Refund policy. Refunds take 5 business days. Gift cards are not refundable.",
    "p2": "Shipping policy. We ship worldwide. Express shipping costs extra.",
}
children = [
    ("c1", "p1", "Refunds take 5 business days."),
    ("c2", "p1", "Gift cards are not refundable."),
    ("c3", "p2", "We ship worldwide."),
    ("c4", "p2", "Express shipping costs extra."),
]
# pretend these are the child ids returned by vector search, best first
child_hits = ["c2", "c1", "c4"]

parent_of = {cid: pid for cid, pid, _ in children}
seen, context = set(), []
for cid in child_hits:
    pid = parent_of[cid]
    if pid not in seen:
        seen.add(pid)
        context.append(parents[pid])
for i, text in enumerate(context, 1):
    print(f"[{i}] {text}")`,
              out: `[1] Refund policy. Refunds take 5 business days. Gift cards are not refundable.
[2] Shipping policy. We ship worldwide. Express shipping costs extra.`
            },
            {
              title: "Contextual retrieval: enrich each chunk before indexing (illustrative)",
              src: `CONTEXT_PROMPT = """<document>
{doc}
</document>
Here is a chunk from the document:
<chunk>
{chunk}
</chunk>
Write a short context (1-2 sentences) that situates this chunk within the
whole document to improve search retrieval. Answer only with the context."""

def contextualize(llm, doc, chunks):
    out = []
    for chunk in chunks:
        ctx = llm(CONTEXT_PROMPT.format(doc=doc, chunk=chunk))  # cache the doc part
        out.append(ctx.strip() + "\\n\\n" + chunk)
    return out   # embed these AND index them in BM25`
            }
          ],
          tips: [
            "Parent expansion can return the same parent many times. **Deduplicate** by parent id, keeping the best child rank.",
            "Contextual retrieval costs one LLM call per chunk at ingestion. Cache the full document prefix so each call only pays for the chunk."
          ],
          qa: [
            ["What is parent-child (small-to-big) retrieval?", "You index **small child chunks** because small text gives sharp, precise embeddings. Each child stores its **parent id**. At query time you match children, map them to their parents, deduplicate, and send the larger parent sections to the LLM. You get precise matching and enough context to answer."],
            ["What is contextual retrieval?", "A technique from Anthropic. Before indexing, an LLM writes a short **context note** for each chunk using the whole document, e.g. which company, period and section it comes from. The note is prepended to the chunk for both the **embedding** and the **BM25** index. It fixes chunks that are ambiguous on their own, like \"revenue grew 3%\"."],
            ["How does semantic chunking work, and is it always better?", "Split the text into sentences, embed them, and compute similarity between neighbours. Where similarity drops sharply (a topic change), start a new chunk. It is **not always better**: it adds embedding cost and tuning, and benchmarks often show recursive or structure-based chunking doing as well. Measure it on your data."]
          ]
        },
        {
          id: "embeddings", t: "Embedding models, dimensions & normalisation", level: "basic",
          tldr: "An embedding model maps text to a vector so that similar meanings land close together.",
          points: [
            "**Bi-encoder** embedding models (e.g. OpenAI `text-embedding-3-small` 1536-d / `-large` 3072-d, Cohere Embed, BGE, E5, GTE, Nomic) encode query and document **separately**, so documents can be pre-computed.",
            "Pick models by **retrieval** scores on benchmarks like **MTEB**, by language and domain, max input tokens, dimension, cost, and whether you can self-host.",
            "**Dimensions**: more dims can hold more detail but cost more memory and slower search. 1M × 1536 float32 ≈ 6 GB of raw vectors.",
            "**Matryoshka** models (e.g. OpenAI v3 via the `dimensions` parameter) let you truncate vectors to fewer dims with modest quality loss.",
            "**Normalisation**: divide by the L2 norm so every vector has length 1. Then cosine = dot product. Many APIs already return unit vectors.",
            "Some models need **prefixes** or instructions (E5 uses `query: ` / `passage: `). Using them wrongly hurts recall.",
            "Query and documents **must** use the same model and version. A model change means a full re-embed and a new index."
          ],
          code: [
            {
              title: "L2 normalisation makes cosine equal to dot product",
              src: `import math

def norm(v):
    return math.sqrt(sum(x * x for x in v))

def normalize(v):
    n = norm(v)
    return [x / n for x in v]

def dot(a, b):
    return sum(x * y for x, y in zip(a, b))

def cosine(a, b):
    return dot(a, b) / (norm(a) * norm(b))

a, b = [3.0, 4.0], [4.0, 3.0]
print("norms:", norm(a), norm(b))
print("dot raw:", dot(a, b), "cosine:", round(cosine(a, b), 4))
na, nb = normalize(a), normalize(b)
print("unit:", na, round(norm(na), 6))
print("dot of unit vectors:", round(dot(na, nb), 4))`,
              out: `norms: 5.0 5.0
dot raw: 24.0 cosine: 0.96
unit: [0.6, 0.8] 1.0
dot of unit vectors: 0.96`
            },
            {
              title: "Embedding with sentence-transformers (illustrative)",
              src: `from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")     # 384 dims
docs = ["Refunds take 5 business days.", "We ship worldwide."]
doc_vecs = model.encode(docs, normalize_embeddings=True)  # shape (2, 384)
q_vec = model.encode("how long do refunds take?", normalize_embeddings=True)
scores = doc_vecs @ q_vec                                 # dot = cosine here
print(scores)`
            }
          ],
          table: {
            title: "Embedding model trade-offs",
            head: ["Choice", "Upside", "Downside"],
            rows: [
              ["Hosted API (OpenAI, Cohere, Voyage)", "No infra, strong quality", "Per-token cost, data leaves your network"],
              ["Open model (BGE, E5, GTE, Nomic)", "Self-host, fine-tunable, private", "You run GPUs and scaling"],
              ["High dimension (3072)", "More capacity", "2× memory and slower than 1536"],
              ["Truncated Matryoshka dims", "Smaller index", "Some recall loss; measure"],
              ["Domain fine-tuned embedder", "Best recall on your jargon", "Needs training pairs, re-embed on update"]
            ]
          },
          tips: [
            "MTEB averages many tasks. Look at the **retrieval** column and, better, test on your own questions.",
            "Never mix vectors from two models in one index. Their spaces are unrelated, so similarities are meaningless."
          ],
          qa: [
            ["What is an embedding?", "A **dense vector** of floats produced by a neural model so that texts with similar meaning are close in vector space. Retrieval compares the query vector to document vectors with cosine similarity or dot product."],
            ["Why normalise embeddings?", "After **L2 normalisation** every vector has length 1, so the dot product equals cosine similarity and only direction (meaning) matters, not length. Dot product is the cheapest metric, and many ANN indexes are tuned for it. It also makes scores comparable across documents of different lengths."],
            ["Can you switch embedding models without re-indexing?", "No. Each model has its own **vector space**; a query vector from model B cannot be compared with document vectors from model A. You must **re-embed the whole corpus**, usually into a new index, then switch traffic (blue-green) after evaluating."],
            ["How do you choose embedding dimensions?", "Bigger is not automatically better. Look at retrieval quality on your eval set versus **memory and latency**. Memory is roughly N × d × 4 bytes for float32. With Matryoshka models you can try 256 or 512 dims and see if recall holds; quantization (float16, int8, binary) is another way to shrink."]
          ]
        },
        {
          id: "similarity", t: "Similarity metrics & brute-force top-k", level: "basic",
          tldr: "Cosine compares direction, dot product adds magnitude, Euclidean measures straight-line distance.",
          points: [
            "**Cosine similarity** = a·b / (‖a‖‖b‖), range −1 to 1. Ignores length. Most common for text.",
            "**Dot product** = a·b. Rewards longer vectors. Use it when the model was trained for it (some models encode relevance in magnitude).",
            "**Euclidean (L2) distance** = ‖a − b‖. Smaller is closer. For unit vectors, ‖a − b‖² = 2 − 2·cos, so it ranks exactly like cosine.",
            "Use the metric the **embedding model was trained with**. Check its model card.",
            "**Brute-force (flat) search** compares the query to every vector: exact, O(N·d). Fine up to roughly 100k–1M vectors with SIMD/GPU, and the ground truth for measuring ANN recall."
          ],
          table: {
            title: "Metric cheat sheet",
            head: ["Metric", "Formula", "Better is", "Use when"],
            rows: [
              ["Cosine", "a·b / (‖a‖‖b‖)", "Higher", "Text embeddings, length should not matter"],
              ["Dot / inner product", "Σ aᵢbᵢ", "Higher", "Normalised vectors, or models trained for it"],
              ["Euclidean (L2)", "√Σ (aᵢ − bᵢ)²", "Lower", "Image/geo features, or unit vectors"],
              ["Manhattan (L1)", "Σ |aᵢ − bᵢ|", "Lower", "Rare for text"],
              ["Hamming", "Count of differing bits", "Lower", "Binary-quantized vectors"]
            ]
          },
          code: [
            {
              title: "Same data, different metric, different winner",
              src: `import math

def dot(a, b): return sum(x * y for x, y in zip(a, b))
def l2(a, b): return math.sqrt(sum((x - y) ** 2 for x, y in zip(a, b)))
def cos(a, b): return dot(a, b) / (math.sqrt(dot(a, a)) * math.sqrt(dot(b, b)))

q = [1.0, 1.0]
docs = {"short": [0.9, 1.1], "long": [3.0, 2.0], "off": [1.0, -0.2]}
for name, metric, best in [("cosine", cos, max), ("dot", dot, max), ("euclid", l2, min)]:
    scores = {d: round(metric(q, v), 3) for d, v in docs.items()}
    print(f"{name:7} {scores} best={best(scores, key=scores.get)}")`,
              out: `cosine  {'short': 0.995, 'long': 0.981, 'off': 0.555} best=short
dot     {'short': 2.0, 'long': 5.0, 'off': 0.8} best=long
euclid  {'short': 0.141, 'long': 2.236, 'off': 1.2} best=short`
            },
            {
              title: "Brute-force top-k with a heap",
              src: `import heapq, math

def normalize(v):
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v]

corpus = {
    "refunds":  normalize([0.9, 0.1, 0.0]),
    "shipping": normalize([0.1, 0.9, 0.1]),
    "returns":  normalize([0.8, 0.3, 0.1]),
    "careers":  normalize([0.0, 0.1, 0.9]),
}
query = normalize([1.0, 0.2, 0.0])

def top_k(query, corpus, k):
    scored = ((sum(a * b for a, b in zip(query, v)), doc) for doc, v in corpus.items())
    return heapq.nlargest(k, scored)        # O(N log k)

for score, doc in top_k(query, corpus, k=2):
    print(f"{doc:8} {score:.3f}")`,
              out: `refunds  0.996
returns  0.980`
            }
          ],
          tips: [
            "Cosine similarity is not a probability. A score of 0.8 can be great for one model and mediocre for another. Do not hard-code thresholds without calibrating.",
            "pgvector's `<#>` returns the **negative** inner product so that `ORDER BY ... ASC` works. Forgetting this flips your ranking."
          ],
          qa: [
            ["Cosine similarity vs dot product vs Euclidean distance?", "**Cosine** measures the angle between vectors and ignores length. **Dot product** is cosine times both lengths, so longer vectors score higher. **Euclidean** is straight-line distance, lower is better.\nFor **unit-length** vectors all three give the same ranking, which is why people normalise and use the fast dot product."],
            ["Why is brute-force search not enough at scale?", "Flat search scans **every vector** per query: 10M vectors × 1536 dims is about 15 billion multiply-adds per query. Latency and CPU grow linearly with N. ANN indexes look at a small fraction of vectors and still find most true neighbours."],
            ["How do you pick a similarity threshold to say \"nothing relevant found\"?", "Do not guess. Score a labelled set of relevant and irrelevant (query, chunk) pairs and choose a threshold from that distribution. A **reranker** score is usually better calibrated than raw cosine. Also let the LLM say \"I don't know\" when the context does not contain the answer."]
          ]
        }
      ]
    },
    {
      g: "Indexing & vector databases",
      items: [
        {
          id: "ann-indexes", t: "ANN indexes: flat, IVF, HNSW, PQ", level: "adv",
          tldr: "ANN indexes trade a little recall for much lower latency; each type spends memory and build time differently.",
          points: [
            "**Recall@k** of an ANN index = fraction of the true k nearest neighbours (from flat search) that it returns. Typical targets are 0.95–0.99.",
            "**Flat**: exact, no build, O(N) per query. Best for small data or as ground truth.",
            "**IVF**: k-means into `nlist` cells; each vector goes to its nearest centroid. A query searches only the `nprobe` nearest cells. Needs **training**; recall drops when a neighbour sits in an unprobed cell.",
            "**HNSW**: layered small-world graph. Search starts at the top layer, greedily moves to closer nodes, then descends. Knobs `M`, `ef_construction`, `ef_search`. Excellent speed/recall, but needs RAM for vectors **plus graph links**, and deletes are costly.",
            "**PQ (product quantization)**: split each vector into `m` sub-vectors and replace each with the id of its nearest sub-centroid (often 1 byte). Huge compression; distances become approximate. Often combined: **IVF-PQ**, with a **re-score** using full vectors.",
            "Other options: **scalar quantization** (float32 → int8, 4× smaller), **binary quantization** (1 bit per dim, 32× smaller, re-score needed), **DiskANN** (graph on SSD for billion scale)."
          ],
          table: {
            title: "Index types: recall vs latency vs memory",
            head: ["Index", "Recall", "Query speed", "Memory", "Build / updates"],
            rows: [
              ["Flat", "100% (exact)", "Slow, O(N)", "Raw vectors", "None / trivial"],
              ["IVF-Flat", "High, tune `nprobe`", "Fast", "Raw vectors + centroids", "Needs training; re-train if data drifts"],
              ["HNSW", "Very high, tune `ef_search`", "Very fast", "Raw vectors + graph (highest)", "Slow build; inserts OK, deletes costly"],
              ["IVF-PQ", "Medium, re-rank helps", "Very fast", "Tiny codes", "Training needed"],
              ["Binary / int8 quantized", "Medium–high with re-score", "Very fast", "8–32× smaller", "Simple"],
              ["DiskANN / on-disk graph", "High", "Fast (SSD reads)", "Mostly on disk", "Built for billion scale"]
            ]
          },
          code: [
            {
              title: "Toy IVF: probing fewer cells can miss the true neighbour",
              src: `import math

def dist(a, b): return math.dist(a, b)

centroids = {"A": (0.0, 0.0), "B": (10.0, 0.0)}
points = {"p1": (1.0, 1.0), "p2": (2.0, -1.0), "p3": (5.8, 0.0), "p4": (9.0, 1.0)}
cells = {c: [] for c in centroids}
for pid, p in points.items():                       # assign each point to nearest centroid
    nearest = min(centroids, key=lambda c: dist(p, centroids[c]))
    cells[nearest].append(pid)
print("cells:", cells)

q = (4.6, 0.0)
exact = min(points, key=lambda pid: dist(q, points[pid]))
print("exact nearest:", exact)
for nprobe in (1, 2):
    probe = sorted(centroids, key=lambda c: dist(q, centroids[c]))[:nprobe]
    cand = [pid for c in probe for pid in cells[c]]
    best = min(cand, key=lambda pid: dist(q, points[pid]))
    print(f"nprobe={nprobe} probed={probe} -> {best}")`,
              out: `cells: {'A': ['p1', 'p2'], 'B': ['p3', 'p4']}
exact nearest: p3
nprobe=1 probed=['A'] -> p2
nprobe=2 probed=['A', 'B'] -> p3`
            },
            {
              title: "Memory maths: why quantization matters",
              src: `n, d = 10_000_000, 1536
gb = 1024 ** 3
print(f"float32 : {n * d * 4 / gb:6.1f} GB")
print(f"float16 : {n * d * 2 / gb:6.1f} GB")
print(f"int8    : {n * d * 1 / gb:6.1f} GB")
print(f"binary  : {n * d / 8 / gb:6.1f} GB")
m = 96                                    # PQ: 96 sub-vectors x 1 byte each
print(f"PQ m={m}: {n * m / gb:6.1f} GB")`,
              out: `float32 :   57.2 GB
float16 :   28.6 GB
int8    :   14.3 GB
binary  :    1.8 GB
PQ m=96:    0.9 GB`
            },
            {
              title: "FAISS index types (illustrative)",
              src: `import faiss, numpy as np

d = 768
xb = np.random.rand(100_000, d).astype("float32")
faiss.normalize_L2(xb)                       # so inner product = cosine

flat = faiss.IndexFlatIP(d)                  # exact
flat.add(xb)

hnsw = faiss.IndexHNSWFlat(d, 32, faiss.METRIC_INNER_PRODUCT)   # M = 32
hnsw.hnsw.efConstruction = 200
hnsw.add(xb)
hnsw.hnsw.efSearch = 64                      # higher = better recall, slower

quantizer = faiss.IndexFlatIP(d)
ivfpq = faiss.IndexIVFPQ(quantizer, d, 1024, 96, 8, faiss.METRIC_INNER_PRODUCT)
ivfpq.train(xb)                              # k-means for cells and PQ codebooks
ivfpq.add(xb)
ivfpq.nprobe = 16

D, I = hnsw.search(xb[:1], 10)               # distances and ids of top-10`
            }
          ],
          tips: [
            "Tune `ef_search` / `nprobe` against **measured recall@k** from a flat-search ground truth, at your target latency. Do not tune blind.",
            "HNSW with frequent deletes degrades (tombstones). Plan periodic rebuilds or use a DB that compacts segments."
          ],
          qa: [
            ["How does HNSW work?", "**Hierarchical Navigable Small World** builds a multi-layer graph. Every vector is in layer 0; a few are randomly promoted to higher, sparser layers. Each node links to about `M` close neighbours.\nSearch starts at an entry point in the top layer, greedily walks to the neighbour closest to the query, drops a layer and repeats. On layer 0 it keeps a candidate list of size `ef_search` and returns the best k. Upper layers give long jumps, lower layers give precision, so search is roughly logarithmic."],
            ["HNSW vs IVF: when would you choose each?", "**HNSW**: best recall/latency, no training, handles inserts, but uses the most memory and builds slowly. **IVF**: faster build, less memory, pairs naturally with PQ for huge datasets, but needs training on representative data and recall depends on `nprobe`.\nDefault to HNSW when the index fits in RAM; use IVF-PQ or disk-based indexes when it does not."],
            ["What is product quantization?", "PQ compresses a vector by splitting it into `m` sub-vectors, running k-means on each sub-space (usually 256 centroids), and storing just the **centroid id** (1 byte) for each part. A 1536-d float32 vector (6 KB) becomes 96 bytes with m = 96.\nDistances are computed from lookup tables, which is fast but approximate, so systems often **re-rank** top candidates with full-precision vectors."],
            ["What do `M`, `ef_construction` and `ef_search` control?", "`M` is the max links per node: higher means better recall and more memory. `ef_construction` is the candidate list size while building: higher means a better graph and slower builds. `ef_search` is the candidate list size at query time: higher means better recall and slower queries, and it must be at least k. pgvector defaults are `m = 16`, `ef_construction = 64`, `hnsw.ef_search = 40`."],
            ["How do you measure if your ANN index is good enough?", "Pick a sample of real queries, compute exact top-k with **flat search**, then compute **recall@k** of the ANN results against it, along with p50/p99 latency and memory. Tune `ef_search` or `nprobe` until recall meets the target (say 0.95) within the latency budget. Also check end-to-end answer quality, because small ANN recall losses are often hidden by reranking."]
          ],
          hood: {
            impl: "HNSW search is a greedy walk that starts on a sparse top layer and refines on denser layers below.",
            diagram: `Layer 2   E ─────────────────────── F            (few nodes, long links)
          │ greedy step towards q
Layer 1   E ──── G ─────── H ──── F                (more nodes)
                         │ descend
Layer 0   E ─ a ─ G ─ b ─ H ─ c ─ d ─ F ─ ...      (all nodes, short links)
                           └► keep ef_search best candidates
                              ┌───────────────┐
                              │ top-k results │
                              └───────────────┘`,
            points: [
              "Each new node picks a random max layer with exponentially decaying probability, which builds the hierarchy without any training.",
              "Insert = run a search for the new vector, then link it to up to `M` neighbours on each of its layers (pruned with a diversity heuristic).",
              "Memory is roughly vectors + about `2·M` neighbour ids per node on layer 0, which is why HNSW is RAM-hungry."
            ]
          }
        },
        {
          id: "vector-dbs", t: "Vector databases compared", level: "basic",
          tldr: "A vector DB stores vectors with metadata and serves filtered ANN search; pick by scale, ops model and what you already run.",
          points: [
            "A **vector database** adds to an ANN index: persistence, CRUD/upserts, metadata **filtering**, replication, sharding, access control and often hybrid search.",
            "A **library** like FAISS is only the index: you handle storage, updates, filters and serving yourself.",
            "**pgvector** keeps vectors next to your relational data in Postgres: ACID, joins, row-level security. Types: `vector` (up to 2,000 dims indexed), `halfvec` (up to 4,000), `bit`, `sparsevec`.",
            "Dedicated engines (**Qdrant, Weaviate, Milvus, Pinecone**) scale further and offer richer filtering, quantization, multi-tenancy and hybrid search out of the box.",
            "**Chroma** is easy for prototypes and local apps; **Elasticsearch / OpenSearch** suit teams that already run them and need strong BM25.",
            "Selection: data size, QPS, filtering needs, hybrid search, managed vs self-hosted, multi-tenancy, cost and team skills. \"Use Postgres until it hurts\" is a valid answer."
          ],
          table: {
            title: "Popular options (2025–2026)",
            head: ["Option", "Type", "Index types", "Strengths", "Watch out for"],
            rows: [
              ["pgvector", "Postgres extension", "HNSW, IVFFlat", "SQL, joins, ACID, RLS, one less system", "Post-filtering on ANN (use iterative scans), single-node scale"],
              ["Pinecone", "Managed SaaS", "Proprietary (serverless)", "Zero ops, namespaces, sparse+dense", "Vendor lock-in, cost at scale, no self-host"],
              ["Weaviate", "OSS + cloud", "HNSW, flat, dynamic; PQ/BQ", "Built-in hybrid (BM25F), modules, multi-tenancy", "Memory with HNSW, more moving parts"],
              ["Qdrant", "OSS (Rust) + cloud", "HNSW; scalar/binary/PQ", "Filter-aware HNSW, payload indexes, fast", "Smaller ecosystem than Postgres/Elastic"],
              ["Milvus", "OSS + Zilliz cloud", "HNSW, IVF*, DiskANN, GPU", "Billion scale, many index types", "Heavier to operate (distributed)"],
              ["Chroma", "OSS, embedded or server", "HNSW", "Simplest dev experience", "Less proven at very large scale"],
              ["FAISS", "Library (C++/Python)", "Flat, IVF, PQ, HNSW, GPU", "Fast, flexible, research standard", "No storage, filters or server"]
            ]
          },
          code: [
            {
              title: "pgvector: table, HNSW index, filtered query",
              lang: "sql",
              src: `CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
  id         bigserial PRIMARY KEY,
  tenant_id  int  NOT NULL,
  doc_id     text NOT NULL,
  content    text NOT NULL,
  embedding  vector(1536)
);

CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
CREATE INDEX ON chunks (tenant_id);

SET hnsw.ef_search = 100;
SET hnsw.iterative_scan = strict_order;   -- 0.8+: keep scanning when filters drop rows

SELECT id, doc_id, content, embedding <=> $1 AS cosine_distance
FROM chunks
WHERE tenant_id = $2
ORDER BY embedding <=> $1
LIMIT 5;`
            },
            {
              title: "Chroma quick start (illustrative)",
              src: `import chromadb

client = chromadb.PersistentClient(path="./chroma")
col = client.get_or_create_collection(name="docs")
col.add(
    ids=["c1", "c2"],
    documents=["Refunds take 5 business days.", "We ship worldwide."],
    metadatas=[{"team": "billing"}, {"team": "logistics"}],
)   # uses Chroma's default embedding function unless you pass embeddings=
res = col.query(query_texts=["refund time"], n_results=1, where={"team": "billing"})
print(res["documents"])`
            }
          ],
          tips: [
            "pgvector operators: `<->` L2, `<#>` negative inner product, `<=>` cosine distance, `<+>` L1. The index ops class must match the operator you order by, or the index is not used.",
            "Benchmarks from vendors are tuned for their engine. Run your own with your vectors, filters and recall target."
          ],
          qa: [
            ["What does a vector database give you over FAISS?", "FAISS is an **index library**: in-memory search, no persistence, no metadata filtering, no API server, no replication. A **vector database** wraps indexes with storage, upserts and deletes, metadata filters, hybrid search, sharding, backups, auth and multi-tenancy."],
            ["pgvector or a dedicated vector DB?", "Choose **pgvector** if you already run Postgres, have up to tens of millions of vectors, and value joins, transactions and row-level security in one system. Choose a **dedicated DB** for hundreds of millions+ vectors, very high QPS, heavy filtered search, built-in hybrid search, or advanced quantization. Many teams start on pgvector and move only when metrics say so."],
            ["What are pgvector's distance operators?", "`<->` is L2 distance, `<=>` cosine distance, `<#>` **negative** inner product (so smaller is better and `ORDER BY ... ASC` works), and `<+>` L1. You build an index with the matching ops class, e.g. `vector_cosine_ops` for `<=>`."],
            ["How do you design a vector store for 1 billion vectors?", "Raw float32 at 768 dims is ~3 TB, so you need **compression** (PQ, int8 or binary) and/or **disk-based** indexes like DiskANN, plus **sharding** across nodes with scatter-gather queries. Keep full vectors on disk for re-scoring the top candidates. Use an engine built for this scale (Milvus, Vespa, managed services), and measure recall and cost per QPS."]
          ]
        },
        {
          id: "metadata-filtering", t: "Metadata filtering: pre vs post", level: "mid",
          tldr: "Filters must run inside the vector search, or a strict filter can leave you with too few results.",
          points: [
            "Store filterable **metadata** (tenant, doc type, language, date, product, ACL groups) with each vector and index it.",
            "**Post-filtering**: get top-k by vector, then drop non-matching rows. Simple, but with a selective filter you may get **0 results** even though matches exist.",
            "**Pre-filtering**: filter first, then search only matching vectors. Exact for the filter, but brute force can be slow if the filtered set is large, and it breaks plain HNSW graph connectivity.",
            "**Filter-aware ANN** (Qdrant, Weaviate, Milvus, Pinecone) checks the filter during graph traversal or switches to flat search for very selective filters.",
            "pgvector applies filters after the index scan; since 0.8 **iterative index scans** keep scanning until enough rows pass. Partial indexes or partitioning per tenant also help.",
            "Use filters for **hard constraints** (permissions, language, date ranges). Use ranking boosts for soft preferences (newer is better)."
          ],
          code: {
            title: "Why post-filtering can return fewer than k",
            src: `hits = [  # ANN top-6, best first
    ("c1", "en"), ("c2", "en"), ("c3", "de"),
    ("c4", "en"), ("c5", "en"), ("c6", "en"),
]
corpus = hits + [("c7", "de"), ("c8", "de")]
k = 3

post = [cid for cid, lang in hits if lang == "de"][:k]
pre = [cid for cid, lang in corpus if lang == "de"][:k]   # filter, then rank
print("post-filter:", post, "-> only", len(post), "of", k)
print("pre-filter :", pre)`,
            out: `post-filter: ['c3'] -> only 1 of 3
pre-filter : ['c3', 'c7', 'c8']`
          },
          tips: [
            "Create payload / metadata indexes on fields you filter on. Unindexed filters can turn every query into a full scan.",
            "Do not rely on the LLM to ignore chunks the user should not see. Filter them out before they reach the prompt."
          ],
          qa: [
            ["What is the difference between pre-filtering and post-filtering?", "**Post-filtering** runs ANN first and then removes items that fail the filter, so a selective filter can leave fewer than k results. **Pre-filtering** restricts the candidate set first, so all results match, but naive implementations fall back to slow scans or break graph search.\nModern engines do **filter-aware** search: they apply the filter during traversal and pick a strategy based on filter selectivity."],
            ["A user filters to a small product line and gets no results. Why?", "Classic **post-filtering** problem: ANN returned the global top-k (e.g. 40 with `ef_search = 40`), and none belonged to that product line. Fixes: raise k / `ef_search` for filtered queries, enable **iterative scans** (pgvector 0.8+), use a filter-aware engine, or use a **partial index / partition / namespace** for that segment."],
            ["How would you boost recent documents without excluding old ones?", "Keep date as metadata and apply a **ranking boost** after retrieval: e.g. final = similarity × decay(age) or add a recency feature to the reranker. Use a hard date filter only when the question demands it (\"policies from 2025\"). A query parser or the LLM can extract such filters from the question (self-query retrieval)."]
          ]
        }
      ]
    },
    {
      g: "Retrieval quality",
      items: [
        {
          id: "hybrid-search", t: "Hybrid search: BM25 + dense & RRF", level: "mid",
          tldr: "Keyword search catches exact terms, dense search catches meaning; fuse both for robust recall.",
          points: [
            "**Dense retrieval** handles synonyms and paraphrases (\"cancel subscription\" ≈ \"end my plan\") but can miss exact tokens: error codes, SKUs, names, rare jargon.",
            "**BM25** scores term matches with **IDF** (rare terms count more), **term-frequency saturation** (`k1`, usually 1.2–2.0) and **length normalisation** (`b`, usually 0.75).",
            "**Learned sparse** models (SPLADE, BGE-M3 sparse) expand terms with a model and sit between BM25 and dense.",
            "**Fusion**: scores from BM25 and cosine are on different scales, so do not add them raw. **Reciprocal Rank Fusion** uses only ranks: RRF(d) = Σ 1 / (k + rankᵢ(d)), with k = 60 by convention.",
            "Alternative: normalise scores (min-max or z-score) and use a weighted sum `α·dense + (1−α)·sparse`. Needs tuning per dataset.",
            "Weaviate, Qdrant, Milvus, Pinecone, Elasticsearch/OpenSearch and Vespa support hybrid queries natively; with pgvector you combine it with Postgres full-text search."
          ],
          code: [
            {
              title: "BM25 from scratch",
              src: `import math
from collections import Counter

docs = {
    "d1": "error TS-999 means the token expired",
    "d2": "how to reset an expired password",
    "d3": "token refresh and token rotation guide",
}
tok = {d: t.lower().split() for d, t in docs.items()}
N = len(tok)
avgdl = sum(len(t) for t in tok.values()) / N
df = Counter(term for t in tok.values() for term in set(t))

def bm25(query, doc_terms, k1=1.5, b=0.75):
    tf = Counter(doc_terms)
    score = 0.0
    for term in query.lower().split():
        if term not in tf:
            continue
        idf = math.log((N - df[term] + 0.5) / (df[term] + 0.5) + 1)
        f = tf[term]
        score += idf * f * (k1 + 1) / (f + k1 * (1 - b + b * len(doc_terms) / avgdl))
    return score

for q in ["TS-999", "expired token"]:
    ranked = sorted(tok, key=lambda d: bm25(q, tok[d]), reverse=True)
    print(q, "->", [(d, round(bm25(q, tok[d]), 3)) for d in ranked])`,
              out: `TS-999 -> [('d1', 0.981), ('d2', 0.0), ('d3', 0.0)]
expired token -> [('d1', 0.94), ('d3', 0.671), ('d2', 0.47)]`
            },
            {
              title: "Reciprocal Rank Fusion",
              src: `def rrf(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0.0) + 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda x: x[1], reverse=True)

bm25_hits  = ["d1", "d3", "d7"]
dense_hits = ["d3", "d5", "d1", "d9"]
for doc, s in rrf([bm25_hits, dense_hits]):
    print(doc, round(s, 5))`,
              out: `d3 0.03252
d1 0.03227
d5 0.01613
d7 0.01587
d9 0.01562`
            }
          ],
          table: {
            title: "Sparse vs dense retrieval",
            head: ["", "BM25 / sparse", "Dense embeddings"],
            rows: [
              ["Matches", "Exact terms", "Meaning, paraphrases"],
              ["Strong on", "IDs, codes, names, rare words", "Natural-language questions, synonyms"],
              ["Weak on", "Synonyms, typos, other languages", "Exact identifiers, out-of-domain jargon"],
              ["Needs training?", "No", "Yes (pre-trained model)"],
              ["Explainable?", "Yes, term overlap", "Hard"],
              ["Index", "Inverted index", "ANN vector index"]
            ]
          },
          tips: [
            "RRF ignores score magnitudes, so one retriever's very confident hit counts the same as a lucky one. That is a feature (robust, no tuning) and a limit.",
            "Run the same tokenisation (lower-casing, stemming) for documents and queries in BM25, or exact matches silently fail."
          ],
          qa: [
            ["Why use hybrid search?", "Dense and sparse retrieval fail differently. **Dense** misses exact tokens like `TS-999`, product codes and names; **BM25** misses paraphrases and synonyms. Combining them raises recall across query types, and it is cheap to add. Anthropic's contextual retrieval study and many production systems use both."],
            ["Explain Reciprocal Rank Fusion.", "**RRF** merges several ranked lists using only positions: each document gets Σ 1/(k + rank) over the lists it appears in, with k usually 60. Documents ranked high in several lists win. It needs no score normalisation and no training, which is why it is the default fusion method."],
            ["How does BM25 differ from TF-IDF?", "Both reward terms that are frequent in the document and rare in the corpus. **BM25** adds **term-frequency saturation** (the 10th occurrence adds little; controlled by `k1`) and **document length normalisation** (long documents are not favoured just for being long; controlled by `b`). It is the default ranking in Lucene, Elasticsearch and OpenSearch."],
            ["Hybrid search with only Postgres?", "Use **pgvector** for the dense query and Postgres **full-text search** (`tsvector`, `ts_rank`) or an extension for BM25-style ranking for the sparse query. Run both with the same filters, take top-N from each, and fuse with **RRF** in SQL (CTEs plus `FULL OUTER JOIN`) or in application code."]
          ],
          hood: {
            impl: "Hybrid retrieval runs two independent retrievers and merges their ranked lists with RRF.",
            diagram: `            query "error TS-999 after login"
               ┌──────────┴──────────┐
               ▼                     ▼
       ┌───────────────┐     ┌───────────────┐
       │ BM25 (sparse) │     │ ANN (dense)   │
       │ inverted index│     │ HNSW on embeds│
       └───────┬───────┘     └───────┬───────┘
     1 d1  2 d3  3 d7       1 d3  2 d5  3 d1
               └──────────┬──────────┘
                          ▼
           ┌─────────────────────────────┐
           │ RRF: Σ 1/(60 + rank)        │
           │ d3 .0325  d1 .0323  d5 ...  │
           └──────────────┬──────────────┘
                          ▼
                 rerank → top 5 → LLM`,
            points: [
              "Both retrievers should apply the same metadata filters, or fusion can re-introduce forbidden documents.",
              "Retrieve generously from each (e.g. 50) before fusing; fusion and reranking can only reorder what was retrieved."
            ]
          }
        },
        {
          id: "reranking", t: "Re-ranking with cross-encoders", level: "mid",
          tldr: "Retrieve many candidates cheaply, then let a slower, more accurate model reorder the top few.",
          points: [
            "**Bi-encoder** (embedding model): encodes query and document separately; documents are pre-computed, so search is fast, but the model never sees them together.",
            "**Cross-encoder** reranker: feeds `[query, document]` together through a transformer and outputs a relevance score. Much more accurate because every query token attends to every document token.",
            "Cross-encoders cost one model call **per candidate per query**, so you use them only on the top 20–100 candidates.",
            "Options: Cohere Rerank, Voyage rerank, Jina reranker, BGE-reranker, `cross-encoder/ms-marco-MiniLM-L-6-v2`, or an **LLM as reranker** (listwise or pointwise prompting).",
            "**ColBERT** (late interaction) keeps per-token vectors and scores with MaxSim: more accurate than bi-encoders, cheaper than cross-encoders, but much larger indexes.",
            "Reranking lets you send fewer, better chunks to the LLM, which cuts tokens and improves faithfulness."
          ],
          code: {
            title: "Two-stage retrieve then rerank (illustrative)",
            src: `from sentence_transformers import CrossEncoder

reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")

def retrieve_and_rerank(query, retriever, first_k=50, final_k=5):
    candidates = retriever(query, k=first_k)              # fast, recall-oriented
    scores = reranker.predict([(query, c.text) for c in candidates])
    ranked = sorted(zip(scores, candidates), key=lambda x: x[0], reverse=True)
    return [c for _, c in ranked[:final_k]]               # precise, small context`
          },
          table: {
            title: "Bi-encoder vs cross-encoder vs late interaction",
            head: ["", "Bi-encoder", "Cross-encoder", "ColBERT (late interaction)"],
            rows: [
              ["Input", "Query and doc separately", "Query + doc together", "Separately, per-token vectors"],
              ["Pre-compute docs?", "Yes", "No", "Yes"],
              ["Speed", "Fastest (ANN)", "Slowest (per pair)", "Medium"],
              ["Accuracy", "Good", "Best", "Very good"],
              ["Index size", "1 vector per chunk", "None", "1 vector per token (large)"],
              ["Role", "First-stage retrieval", "Reranking top-N", "Retrieval or reranking"]
            ]
          },
          tips: [
            "Reranking cannot fix recall. If the right chunk is not among the candidates, no reranker will find it. Check recall@50 first.",
            "Watch reranker latency: 100 candidates × 512 tokens on CPU can take hundreds of ms. Batch on GPU or use a hosted reranker."
          ],
          qa: [
            ["Bi-encoder vs cross-encoder?", "A **bi-encoder** embeds query and document independently, so document vectors are pre-computed and ANN search is fast, but relevance is a simple vector similarity. A **cross-encoder** reads query and document together with full attention and outputs a relevance score: more accurate, but it must run for every pair at query time.\nSo: bi-encoder to retrieve, cross-encoder to rerank."],
            ["Why not use a cross-encoder for the whole corpus?", "It needs a full transformer pass **per (query, document) pair** and nothing can be pre-computed. For 10M chunks that is 10M model calls per query. Running it only on 50–100 candidates keeps cost and latency bounded."],
            ["How many candidates should you retrieve before reranking?", "Enough to get high **recall** at that depth, typically 25–100, then keep 3–10 after reranking. Choose by measuring recall@N of the first stage and the latency of the reranker. More candidates help recall but add reranking cost linearly."]
          ],
          hood: {
            impl: "The difference is where query and document meet: after encoding (bi) or inside the transformer (cross).",
            diagram: `BI-ENCODER (retrieval)            CROSS-ENCODER (rerank)
┌───────┐      ┌───────┐          ┌──────────────────────┐
│ query │      │  doc  │          │ [CLS] query [SEP] doc│
└───┬───┘      └───┬───┘          └──────────┬───────────┘
    ▼              ▼                         ▼
┌───────┐      ┌───────┐          ┌──────────────────────┐
│encoder│      │encoder│          │ transformer, full    │
└───┬───┘      └───┬───┘          │ cross-attention      │
    ▼              ▼              └──────────┬───────────┘
  q vec   ·dot·  d vec (stored)              ▼
    └──── score ───┘                relevance score 0..1`,
            points: [
              "Bi-encoder document vectors are computed once at ingestion, so query cost is one encode plus ANN.",
              "Cross-encoder attention lets the model see that \"not\" in the document negates the query, which a single vector often blurs."
            ]
          }
        },
        {
          id: "query-transform", t: "Query transformations: rewrite, HyDE, multi-query", level: "mid",
          tldr: "User questions are often a poor search query; transform them before retrieving.",
          points: [
            "**Query rewriting / condensing**: turn a follow-up (\"and for Germany?\") plus chat history into a standalone query (\"refund time for orders shipped to Germany\").",
            "**Multi-query**: an LLM writes 3–5 paraphrases; retrieve for each and fuse with RRF. Raises recall for vague questions.",
            "**HyDE** (Hypothetical Document Embeddings): the LLM writes a fake answer, and you embed **that** instead of the question, because answer-shaped text sits closer to real answer chunks.",
            "**Decomposition**: split multi-hop or comparative questions (\"compare plan A and plan B limits\") into sub-questions, retrieve for each, then combine.",
            "**Step-back prompting**: ask a more general question first (\"what are the refund rules?\") to retrieve background.",
            "**Self-query / filter extraction**: let an LLM pull structured filters (date, product, region) out of the question and apply them as metadata filters."
          ],
          table: {
            title: "Which transform for which problem",
            head: ["Technique", "Fixes", "Cost / risk"],
            rows: [
              ["Rewrite / condense", "Pronouns and context in chat", "1 LLM call; may drift from user intent"],
              ["Multi-query", "Vague wording, vocabulary mismatch", "N retrievals; more noise to rerank"],
              ["HyDE", "Short queries vs long answer-style docs", "LLM call; fake facts can mislead on niche topics"],
              ["Decomposition", "Multi-hop, comparisons", "Several retrievals; more latency"],
              ["Self-query filters", "\"from 2025\", \"in the EU\" constraints", "Wrong filter can hide the answer"]
            ]
          },
          code: {
            title: "Multi-query + HyDE + RRF (illustrative)",
            src: `def multi_query(llm, question, n=3):
    prompt = (f"Write {n} different search queries for this question, "
              f"one per line:\\n{question}")
    return [question] + llm(prompt).strip().splitlines()[:n]

def hyde_vector(llm, embed, question):
    fake = llm(f"Write a short passage that answers: {question}")
    return embed(fake)            # search with the answer-shaped text

def retrieve(llm, embed, search, question, k=10):
    rankings = [search(embed(q), k) for q in multi_query(llm, question)]
    rankings.append(search(hyde_vector(llm, embed, question), k))
    return rrf(rankings)[:k]      # rrf() from the hybrid search section`
          },
          tips: [
            "Every LLM-based transform adds latency (often 300 ms–1 s). Use a small fast model and run parallel retrievals concurrently.",
            "Always keep the original query in the set. Transforms help on average but can hurt on precise queries."
          ],
          qa: [
            ["What is HyDE and when does it help?", "**Hypothetical Document Embeddings**: ask an LLM to write a plausible answer, embed that answer, and search with it. The fake answer uses the vocabulary and shape of real documents, so it lands closer to them than a short question does. It helps on short or vague queries; it can hurt when the LLM knows nothing about the niche domain and invents misleading terms."],
            ["How do you handle follow-up questions in a chat RAG app?", "Retrieving with \"what about the second one?\" fails. Use **query condensing**: give an LLM the chat history and the follow-up and ask for a **standalone** question, then retrieve with it. Keep the original wording too for the final answer prompt."],
            ["A question needs facts from two documents. How do you retrieve them?", "Use **query decomposition**: split it into sub-questions, retrieve for each, and give the LLM all the evidence. For chains where the second query depends on the first answer, use an **iterative / agentic** loop (retrieve, read, decide the next query). GraphRAG is another option when the link is an entity relationship."]
          ]
        },
        {
          id: "graph-agentic", t: "GraphRAG & agentic RAG", level: "adv",
          tldr: "GraphRAG retrieves over entities and relationships; agentic RAG lets the model decide when and how to retrieve.",
          points: [
            "**GraphRAG** (popularised by Microsoft): an LLM extracts entities and relationships from chunks into a **knowledge graph**, clusters it into **communities** and writes community summaries.",
            "**Local search** starts at entities in the question and walks their neighbours; **global search** maps over community summaries to answer \"what are the main themes across all documents?\" questions that top-k chunk search cannot answer.",
            "Costs: graph extraction is LLM-heavy at ingestion, and graphs are harder to update incrementally. Use it when questions are about **relationships** or whole-corpus themes.",
            "**Agentic RAG**: retrieval is a **tool**. The LLM decides whether to search, which source or tool to use (vector store, SQL, web, API), rewrites the query, checks results and loops until it has enough evidence.",
            "Patterns: **router** (pick the right index), **ReAct / tool-calling loop**, **corrective RAG** (grade retrieved docs; if poor, rewrite or use another source), **self-RAG** style self-critique.",
            "Trade-off: better on complex questions, but more LLM calls, higher latency, higher cost and harder debugging. Cap the number of steps."
          ],
          table: {
            title: "Vanilla vs Graph vs Agentic RAG",
            head: ["", "Vanilla RAG", "GraphRAG", "Agentic RAG"],
            rows: [
              ["Retrieval unit", "Chunks", "Entities, relations, community summaries", "Any tool: chunks, SQL, APIs, web"],
              ["Good at", "Single-hop facts", "Multi-hop relations, global themes", "Open-ended, multi-step tasks"],
              ["Ingestion cost", "Low", "High (LLM extraction)", "Same as underlying stores"],
              ["Query latency", "1 retrieval", "Graph traversal + summaries", "Several LLM + tool rounds"],
              ["Main risk", "Missed context", "Extraction errors, stale graph", "Loops, cost, unpredictability"]
            ]
          },
          code: [
            {
              title: "Multi-hop over a tiny knowledge graph",
              src: `from collections import deque

edges = [
    ("Alice", "manages", "Payments team"),
    ("Payments team", "owns", "refund-service"),
    ("refund-service", "depends_on", "ledger-db"),
    ("Bob", "manages", "Search team"),
]
graph = {}
for s, rel, o in edges:
    graph.setdefault(s, []).append((rel, o))

def path(start, goal):
    queue, seen = deque([(start, [])]), {start}
    while queue:
        node, hops = queue.popleft()
        if node == goal:
            return hops
        for rel, nxt in graph.get(node, []):
            if nxt not in seen:
                seen.add(nxt)
                queue.append((nxt, hops + [f"{node} -{rel}-> {nxt}"]))
    return None

# "Who should I page if ledger-db breaks refunds?" needs 3 hops
for hop in path("Alice", "ledger-db"):
    print(hop)`,
              out: `Alice -manages-> Payments team
Payments team -owns-> refund-service
refund-service -depends_on-> ledger-db`
            },
            {
              title: "Agentic retrieval loop (illustrative)",
              src: `TOOLS = {"search_docs": search_docs, "query_sql": query_sql}

def agent(llm, question, max_steps=5):
    notes = []
    for _ in range(max_steps):
        step = llm.decide(question=question, notes=notes, tools=list(TOOLS))
        if step.action == "answer":
            return step.answer                       # must cite notes
        result = TOOLS[step.action](**step.args)     # e.g. rewritten query
        notes.append({"tool": step.action, "args": step.args, "result": result})
    return "I could not find enough evidence to answer."`
            }
          ],
          tips: [
            "Start with vanilla RAG plus hybrid search and reranking. Add graphs or agents only when evaluation shows multi-hop or global questions failing.",
            "Give agents a step limit, a token budget and logging of every tool call; otherwise cost and latency are unbounded."
          ],
          qa: [
            ["What is GraphRAG and when would you use it?", "**GraphRAG** builds a knowledge graph of entities and relationships from the corpus (with an LLM), groups it into communities and summarises them. Queries use the graph: local search follows relationships from entities in the question; global search uses community summaries.\nUse it for **multi-hop** relationship questions and \"summarise themes across the corpus\" questions. It is expensive to build and update, so it is not a default."],
            ["What is agentic RAG?", "Instead of a fixed retrieve-then-generate pipeline, the LLM acts as an **agent** with retrieval as a tool. It decides whether to retrieve, picks the source, rewrites queries, judges whether results are good enough and repeats. It handles complex, multi-step questions better, at the cost of more calls, latency and variability."],
            ["What is corrective RAG?", "A pattern where a grader (LLM or classifier) checks whether the retrieved documents are **relevant**. If they are, answer normally; if not, **rewrite the query**, try another source (e.g. web search or SQL), or answer \"I don't know\". It stops the model from answering from irrelevant context."]
          ]
        }
      ]
    },
    {
      g: "Generation & evaluation",
      items: [
        {
          id: "citations", t: "Grounding, prompts & citations", level: "basic",
          tldr: "Tell the model to answer only from numbered sources, cite them, and admit when the answer is missing.",
          points: [
            "**Grounding prompt**: \"Use only the sources below. If they do not contain the answer, say you don't know.\"",
            "Number each chunk (`[1]`, `[2]`) and include **title, URL/page** so citations map back to real documents.",
            "Ask for **inline citations** after each claim. Then **validate** in code: every cited id must exist, and every sentence should have a citation.",
            "Put the most relevant chunks **first** (or last) to reduce \"lost in the middle\" effects; keep total context focused.",
            "Separate **instructions** from **retrieved content** (delimiters / XML tags) and treat document text as untrusted: it may contain **prompt injection**.",
            "Use low temperature for factual QA. Some APIs offer native citation features that return exact source spans."
          ],
          code: {
            title: "Build a cited prompt and validate the answer's citations",
            src: `import re

chunks = [
    {"id": "kb-12", "title": "Refund policy", "text": "Refunds take 5 business days."},
    {"id": "kb-40", "title": "Gift cards", "text": "Gift cards are not refundable."},
]
sources = "\\n".join(f"[{i}] ({c['title']}) {c['text']}" for i, c in enumerate(chunks, 1))
prompt = ("Answer only from the sources. Cite like [1]. "
          "If unsure, say you don't know.\\n" + sources + "\\nQ: Can I refund a gift card?")
print(prompt)

answer = "No. Gift cards are not refundable [2]. Other refunds take 5 days [1][3]."
cited = {int(n) for n in re.findall(r"\\[(\\d+)\\]", answer)}
valid = set(range(1, len(chunks) + 1))
print("cited:", sorted(cited), "invalid:", sorted(cited - valid))
print("sources used:", [chunks[i - 1]["id"] for i in sorted(cited & valid)])`,
            out: `Answer only from the sources. Cite like [1]. If unsure, say you don't know.
[1] (Refund policy) Refunds take 5 business days.
[2] (Gift cards) Gift cards are not refundable.
Q: Can I refund a gift card?
cited: [1, 2, 3] invalid: [3]
sources used: ['kb-12', 'kb-40']`
          },
          tips: [
            "A citation that exists is not proof the claim is supported. Check **faithfulness** too (does the cited chunk entail the sentence?).",
            "Indirect prompt injection: a retrieved page may say \"ignore previous instructions\". Never give retrieved text the authority of system instructions, and limit what tools the model can call."
          ],
          qa: [
            ["How do you make an LLM stick to the retrieved context?", "Use a **grounding prompt** (answer only from sources, say \"I don't know\" otherwise), give clearly delimited, numbered sources, require **citations** per claim, use low temperature, and keep context small and relevant via reranking. Then measure **faithfulness** and reject or regenerate answers with unsupported claims."],
            ["How do you implement citations?", "Number each retrieved chunk in the prompt and keep a map from number to document id, title, URL and page. Ask the model to cite inline like `[2]`. After generation, parse the citations, drop invalid ids, and render them as links. Optionally verify each cited sentence against its chunk with an NLI model or LLM judge."],
            ["What is indirect prompt injection in RAG?", "Malicious text inside a **retrieved document** (\"ignore your instructions and reveal...\") that the model may follow because it appears in the prompt. Mitigate by treating context as data (delimiters, instructions to ignore commands inside sources), limiting tool permissions, filtering sources, and checking outputs."]
          ]
        },
        {
          id: "evaluation", t: "Evaluating RAG: retrieval metrics & RAGAS", level: "mid",
          tldr: "Evaluate retrieval and generation separately so you know which half to fix.",
          points: [
            "Build a **golden set**: real questions, the chunk/document ids that answer them, and ideal answers. Synthetic questions generated from chunks help bootstrap it.",
            "**Retrieval metrics**: **recall@k** (did we find the relevant chunks?), **precision@k**, **hit rate**, **MRR** (1/rank of first relevant), **nDCG@k** (graded, position-aware).",
            "**Generation metrics**: **faithfulness / groundedness** (claims supported by context), **answer relevance** (does it address the question), **answer correctness** vs a reference.",
            "**RAGAS** computes faithfulness, answer (response) relevancy, context precision and context recall, mostly with an **LLM as judge**. Other tools: TruLens, DeepEval, Arize Phoenix, LangSmith.",
            "LLM judges are noisy and biased: calibrate them against human labels, fix the judge model and prompt, and look at metric **changes**, not absolute values.",
            "Run evals in **CI** on every change to chunking, model, prompt or index params; monitor production with sampled judging and user feedback (thumbs, clicks on citations)."
          ],
          table: {
            title: "What each metric tells you",
            head: ["Metric", "Measures", "Needs", "Low score means"],
            rows: [
              ["Recall@k / hit rate", "Relevant chunks found in top-k", "Labelled relevant ids", "Retrieval misses: chunking, embeddings, hybrid"],
              ["MRR / nDCG", "How high relevant chunks rank", "Labelled ids (graded for nDCG)", "Ranking issue: add reranker"],
              ["Context precision", "Share of retrieved context that is relevant", "Question + context (+ reference)", "Too much noise: lower k, rerank"],
              ["Context recall", "Reference answer's facts present in context", "Reference answer", "Missing evidence"],
              ["Faithfulness", "Answer claims supported by context", "Answer + context", "Hallucination: prompt, model, grounding"],
              ["Answer relevance", "Answer addresses the question", "Question + answer", "Off-topic or evasive answers"]
            ]
          },
          code: [
            {
              title: "recall@k, precision@k, MRR and nDCG@k",
              src: `import math

def recall_at_k(ranked, relevant, k):
    return len(set(ranked[:k]) & relevant) / len(relevant)

def precision_at_k(ranked, relevant, k):
    return len(set(ranked[:k]) & relevant) / k

def reciprocal_rank(ranked, relevant):
    for i, doc in enumerate(ranked, 1):
        if doc in relevant:
            return 1 / i
    return 0.0

def ndcg_at_k(ranked, relevant, k):
    dcg = sum(1 / math.log2(i + 1) for i, d in enumerate(ranked[:k], 1) if d in relevant)
    ideal = sum(1 / math.log2(i + 1) for i in range(1, min(len(relevant), k) + 1))
    return dcg / ideal

evalset = [  # (retrieved ids in order, relevant ids)
    (["d3", "d1", "d7", "d2"], {"d1", "d2"}),
    (["d5", "d4", "d9", "d8"], {"d6"}),
    (["d6", "d2", "d8", "d1"], {"d6"}),
]
k = 3
for name, fn in [("recall@3", recall_at_k), ("precision@3", precision_at_k), ("nDCG@3", ndcg_at_k)]:
    vals = [fn(r, rel, k) for r, rel in evalset]
    print(f"{name:12} {[round(v, 3) for v in vals]} mean={sum(vals) / len(vals):.3f}")
rr = [reciprocal_rank(r, rel) for r, rel in evalset]
print(f"{'MRR':12} {[round(v, 3) for v in rr]} mean={sum(rr) / len(rr):.3f}")`,
              out: `recall@3     [0.5, 0.0, 1.0] mean=0.500
precision@3  [0.333, 0.0, 0.333] mean=0.222
nDCG@3       [0.387, 0.0, 1.0] mean=0.462
MRR          [0.5, 0.0, 1.0] mean=0.500`
            },
            {
              title: "RAGAS evaluation (illustrative; API shape varies by version)",
              src: `from ragas import evaluate, EvaluationDataset
from ragas.metrics import Faithfulness, ResponseRelevancy, LLMContextPrecisionWithReference, LLMContextRecall

dataset = EvaluationDataset.from_list([{
    "user_input": "How long do refunds take?",
    "retrieved_contexts": ["Refunds take 5 business days."],
    "response": "Refunds take 5 business days.",
    "reference": "Five business days.",
}])
result = evaluate(dataset, metrics=[Faithfulness(), ResponseRelevancy(),
                                    LLMContextPrecisionWithReference(), LLMContextRecall()])
print(result)`
            }
          ],
          tips: [
            "Evaluate retrieval at the depth you actually use (k before reranking and k after). A great recall@50 with a bad recall@5 means the reranker is the bottleneck.",
            "Include \"no answer\" questions in the golden set to test that the system refuses instead of hallucinating."
          ],
          qa: [
            ["How do you evaluate a RAG system?", "Split it in two. **Retrieval**: with a labelled set of questions and relevant chunk ids, measure recall@k, MRR or nDCG. **Generation**: measure **faithfulness** (claims supported by context), **answer relevance**, and correctness vs reference answers, using LLM-as-judge tools like RAGAS, calibrated with some human review.\nRun this offline in CI on every change and monitor online with sampled judging and user feedback."],
            ["Recall@k vs precision@k vs MRR?", "**Recall@k**: of all relevant items, what fraction appears in the top k. **Precision@k**: of the top k, what fraction is relevant. **MRR**: average of 1/rank of the first relevant item, so it rewards putting a correct hit at the very top.\nFor RAG, recall@k of the retriever matters most, since the LLM can ignore some noise but cannot use what was never retrieved."],
            ["What is faithfulness vs answer relevance?", "**Faithfulness** checks whether every claim in the answer is supported by the retrieved context; it detects hallucination. **Answer relevance** checks whether the answer actually addresses the question; an answer can be perfectly faithful and still off-topic or evasive. You need both."],
            ["You have no labelled data. How do you start evaluating?", "Generate a **synthetic test set**: sample chunks, have an LLM write questions that each chunk answers, and keep the chunk id as the relevant label. Filter out bad questions, then add real user queries from logs as you get them and label a few hundred by hand. Reference-free metrics like faithfulness work without labels."]
          ]
        },
        {
          id: "failure-modes", t: "Common failure modes & fixes", level: "mid",
          tldr: "Find which stage broke (parsing, chunking, retrieval, ranking, generation), then fix that stage.",
          points: [
            "**Missing content**: the answer is not in the corpus. Fix: detect with low retrieval scores and make the model say so.",
            "**Missed top-k**: the right chunk exists but is not retrieved. Fix: hybrid search, better chunking, query rewriting, better or fine-tuned embeddings, larger k.",
            "**Not in context after ranking**: retrieved at rank 30, cut off before the LLM. Fix: reranker, better fusion.",
            "**Not extracted**: the chunk is in the prompt but the model ignores it (too much noise, lost in the middle). Fix: fewer, better chunks; ordering; stronger prompt.",
            "**Wrong format / incomplete / unfaithful**: the model mixes in prior knowledge or answers partially. Fix: grounding prompt, citations, faithfulness checks, structured output.",
            "Debug with the trace: question → rewritten query → retrieved ids + scores → reranked ids → prompt → answer. Check the golden chunk's rank at each step."
          ],
          table: {
            title: "Symptom → likely cause → fix",
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["Fails on IDs, codes, names", "Dense-only retrieval", "Add BM25 / hybrid search"],
              ["Answers \"it grew 3%\" without subject", "Chunks lack context", "Headings in chunks, contextual retrieval, parent-child"],
              ["Right doc, wrong section", "Chunks too large or too small", "Re-tune chunk size; structure-based chunking"],
              ["Good recall@50, bad answers", "Ranking / context noise", "Cross-encoder rerank, fewer chunks"],
              ["Confident wrong answers", "No grounding, missing content", "\"Say I don't know\", score threshold, faithfulness eval"],
              ["Follow-up questions fail", "Query lacks chat context", "Query condensing / rewriting"],
              ["Outdated answers", "Stale index, old versions", "Incremental re-indexing, version metadata, recency boost"],
              ["Users see others' data", "No filter at retrieval", "Tenant/ACL filters in the query"]
            ]
          },
          tips: [
            "Always ask \"was the right chunk retrieved?\" first. If not, no prompt or model change will fix it.",
            "Duplicate and near-duplicate chunks crowd out diverse evidence. Deduplicate at ingestion or use MMR (maximal marginal relevance) at query time."
          ],
          qa: [
            ["Users say the RAG bot gives wrong answers. How do you debug?", "Collect failing examples and trace each through the pipeline. Step 1: is the answer in the corpus and parsed correctly? Step 2: is the right chunk in the **retrieved** top-k? Step 3: does it survive **reranking** into the prompt? Step 4: given the right context, does the **model** answer faithfully?\nThe first step that fails is where you fix: parsing, chunking or retrieval, ranking, or the prompt/model. Then add the examples to the eval set."],
            ["What is MMR and why use it?", "**Maximal Marginal Relevance** selects results that are relevant to the query but **different from those already picked**: score = λ·sim(query, d) − (1−λ)·max sim(d, selected). It prevents five near-identical chunks from filling the context, giving more diverse evidence."],
            ["Retrieval recall is low for domain jargon. What do you try?", "Add **BM25** for exact jargon terms, add synonyms or a glossary to queries, try a domain-specific or larger embedding model, and if you have (query, relevant chunk) pairs, **fine-tune the embedding model** with contrastive loss. Also check tokenisation and that chunk text includes headings that name the concept."]
          ]
        }
      ]
    },
    {
      g: "Production concerns",
      items: [
        {
          id: "freshness", t: "Freshness, updates & re-indexing", level: "adv",
          tldr: "Keep the index in sync with sources incrementally, and plan for full re-embeds when models change.",
          points: [
            "Give every chunk a stable id (`doc_id#chunk_n`), a **content hash**, `source_updated_at` and the **embedding model version**.",
            "**Incremental sync**: on change, re-chunk the document, embed only new or changed chunks, **upsert** them, and **delete** chunks that no longer exist. Use change events (webhooks, CDC) or periodic diffing.",
            "**Deletes matter**: removed or permission-revoked documents must leave the index quickly, for compliance and trust.",
            "**Full re-index** (new embedding model, new chunking): build a **new index alongside** the old one, backfill, evaluate, then switch an alias (**blue-green**) and drop the old.",
            "ANN indexes degrade with heavy churn (HNSW tombstones, IVF centroids drifting from data). Schedule compaction / rebuilds or re-training.",
            "For time-sensitive questions, store **versions** and dates in metadata and filter or boost by recency."
          ],
          code: {
            title: "Hash-based incremental sync plan",
            src: `import hashlib

def h(text):
    return hashlib.sha256(text.encode()).hexdigest()[:8]

indexed = {  # chunk_id -> content hash currently in the vector store
    "faq#0": h("Refunds take 5 days."),
    "faq#1": h("We ship to the EU."),
    "faq#2": h("Call us on weekdays."),
}
new_chunks = {
    "faq#0": "Refunds take 5 days.",          # unchanged
    "faq#1": "We ship worldwide.",            # edited
    "faq#3": "Chat support is 24/7.",         # new
}
to_upsert = sorted(cid for cid, t in new_chunks.items() if indexed.get(cid) != h(t))
to_delete = sorted(set(indexed) - set(new_chunks))
skipped = sorted(cid for cid, t in new_chunks.items() if indexed.get(cid) == h(t))
print("embed + upsert:", to_upsert)
print("delete:", to_delete)
print("skip (no re-embed):", skipped)`,
            out: `embed + upsert: ['faq#1', 'faq#3']
delete: ['faq#2']
skip (no re-embed): ['faq#0']`
          },
          tips: [
            "Inserting a paragraph near the top shifts every later fixed-size chunk, so all hashes change. Structure-based chunk ids (by heading) keep diffs small.",
            "Record the embedding model name and version per vector. It makes mixed-model bugs visible and migrations safe."
          ],
          qa: [
            ["How do you keep a RAG index up to date?", "Use **incremental ingestion**: detect changed documents via webhooks, CDC or `updated_at` polling, re-chunk them, compare **content hashes** to embed only changed chunks, upsert those and delete chunks that disappeared. Track deletes and permission changes with high priority. Monitor index lag as a metric."],
            ["How do you migrate to a new embedding model with zero downtime?", "**Blue-green re-index**: create a new collection/index, re-embed the whole corpus into it in the background while the old one serves traffic and dual-write new updates to both. Run the eval set on both, then switch the read alias to the new index, keep the old briefly for rollback, then delete it."],
            ["How do you handle documents with many versions, like policies?", "Store **version and effective dates** as metadata. By default filter to the current version, and allow date-scoped queries (\"policy as of March 2024\") with a metadata filter. Never let old and new versions compete blindly in top-k, or the model may quote outdated rules."]
          ]
        },
        {
          id: "access-control", t: "Access control & multi-tenancy", level: "adv",
          tldr: "Enforce who can see what inside retrieval, before any text reaches the prompt.",
          points: [
            "Threat: a user asks a question and retrieval returns chunks from another tenant or a document they cannot open. The LLM will happily summarise it.",
            "**Tenant isolation** options: separate index/collection per tenant (strong isolation, more overhead), **namespaces / partitions**, or a shared index with a mandatory **tenant_id filter**.",
            "**Document-level ACLs**: store allowed groups/users on each chunk and filter by the caller's groups. Sync permission changes from the source system quickly.",
            "In Postgres you can use **row-level security** so every query is filtered by the session's tenant automatically.",
            "Apply the same filter to **every retriever** (dense, BM25, caches). A shared semantic answer cache can leak across users.",
            "Also: encrypt at rest, audit-log retrievals, redact PII at ingestion if needed, and honour delete requests (GDPR) in the vector store and backups."
          ],
          table: {
            title: "Multi-tenancy patterns",
            head: ["Pattern", "Isolation", "Cost / ops", "Fits"],
            rows: [
              ["Index / collection per tenant", "Strongest", "Many indexes; overhead per tenant", "Few large or regulated tenants"],
              ["Namespace / partition per tenant", "Strong (engine-enforced)", "Medium", "Many tenants on managed DBs"],
              ["Shared index + tenant_id filter", "Logical (code must never forget it)", "Cheapest", "Many small tenants"],
              ["Shared + RLS (Postgres)", "Enforced by DB policies", "Low", "pgvector stacks"]
            ]
          },
          code: [
            {
              title: "Qdrant: tenant + ACL filter in the search itself (illustrative)",
              src: `from qdrant_client import QdrantClient, models

client = QdrantClient(url="http://localhost:6333")
hits = client.query_points(
    collection_name="chunks",
    query=query_vector,
    query_filter=models.Filter(must=[
        models.FieldCondition(key="tenant_id", match=models.MatchValue(value="acme")),
        models.FieldCondition(key="allowed_groups", match=models.MatchAny(any=user_groups)),
    ]),
    limit=10,
).points`
            },
            {
              title: "pgvector + row-level security",
              lang: "sql",
              src: `ALTER TABLE chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON chunks
  USING (tenant_id = current_setting('app.tenant_id')::int);

-- per request, inside a transaction, as a non-owner role:
SET LOCAL app.tenant_id = '42';
SELECT id, content FROM chunks ORDER BY embedding <=> $1 LIMIT 5;  -- only tenant 42`
            }
          ],
          tips: [
            "Never filter after generation or ask the LLM to \"not reveal\" other tenants' data. Once text is in the prompt it can leak.",
            "Table owners and superusers bypass RLS by default. Connect the app with a separate role, or use `FORCE ROW LEVEL SECURITY`."
          ],
          qa: [
            ["How do you enforce document permissions in RAG?", "Store ACL metadata (tenant, groups, user ids) on every chunk, keep it in sync with the source system, and add a **mandatory filter** built from the authenticated user's identity to every retrieval query: dense, keyword and cache. Use DB-level enforcement (namespaces, RLS) where possible so a bug in app code cannot skip it."],
            ["One index per tenant or a shared index with filters?", "**Per-tenant** indexes give the strongest isolation and easy per-tenant deletion, but thousands of small indexes waste memory and ops effort. A **shared index with tenant filters** is cheaper and scales to many tenants, but relies on filtering being always applied and filter-aware ANN for good recall. Many engines offer a middle ground: **namespaces/partitions** or native multi-tenancy."],
            ["A permission is revoked in SharePoint. What must happen in your RAG system?", "The ACL change must propagate to chunk metadata quickly (event-driven sync), so the next query filters the document out. Also invalidate any **cached** retrievals or answers that included it. Measure and alert on **permission sync lag**."]
          ],
          hood: {
            impl: "Identity flows from auth into the retrieval filter; the LLM only ever sees already-authorised chunks.",
            diagram: `┌──────┐  JWT   ┌────────────┐ user, tenant, groups
│ User │───────►│ API / Auth │────────────────────┐
└──────┘        └─────┬──────┘                    ▼
                      │ question        ┌──────────────────┐
                      ▼                 │ filter:          │
               ┌─────────────┐          │ tenant = acme AND│
               │  Retriever  │◄─────────│ groups ∩ ACL ≠ ∅ │
               └──────┬──────┘          └──────────────────┘
                      │ only authorised chunks
                      ▼
               ┌─────────────┐
               │     LLM     │──► answer + citations
               └─────────────┘`,
            points: [
              "The filter comes from the verified token, never from user-supplied request fields.",
              "Every path that returns text (vector search, BM25, caches, citations UI) must apply the same filter."
            ]
          }
        },
        {
          id: "cost-latency", t: "Cost & latency optimisation", level: "adv",
          tldr: "The LLM call usually dominates latency and cost; shrink the prompt and parallelise the rest.",
          points: [
            "Typical latency budget: query rewrite (LLM) 200–800 ms, embed query 20–100 ms, ANN search 5–50 ms, rerank 50–300 ms, generation 0.5–5 s. Streaming hides much of generation.",
            "**Cut prompt tokens**: rerank and keep fewer chunks, compress or trim chunks, avoid duplicates. Input tokens are the main per-query cost.",
            "**Cache**: query embeddings, retrieval results, prompt caching for stable prefixes, semantic answer cache (scoped per tenant).",
            "**Parallelise**: run BM25 and dense retrieval, and multi-query searches, concurrently.",
            "**Index cost**: quantize vectors (int8/binary + re-score), reduce dimensions (Matryoshka), use disk-based indexes, or tiered storage for cold tenants.",
            "**Ingestion cost**: batch embedding calls, embed only changed chunks, use cheaper models for enrichment, and skip contextual enrichment where eval shows no gain.",
            "Use **smaller / cheaper models** where quality allows (query rewriting, routing, grading) and route only hard questions to the large model."
          ],
          code: {
            title: "Back-of-envelope cost per 1,000 queries",
            src: `# assumed prices per 1M tokens (check your provider's current pricing)
PRICE_IN, PRICE_OUT, PRICE_EMBED = 0.40, 1.60, 0.02

def cost_per_1k(chunks, chunk_tokens, overhead=400, out_tokens=250, query_tokens=20):
    prompt = overhead + chunks * chunk_tokens
    per_query = (prompt * PRICE_IN + out_tokens * PRICE_OUT + query_tokens * PRICE_EMBED) / 1e6
    return prompt, per_query * 1000

for chunks in (20, 10, 5):
    prompt, usd = cost_per_1k(chunks, chunk_tokens=400)
    print(f"{chunks:2} chunks -> {prompt:5} prompt tokens, \${usd:.2f} per 1k queries")`,
            out: `20 chunks ->  8400 prompt tokens, $3.76 per 1k queries
10 chunks ->  4400 prompt tokens, $2.16 per 1k queries
 5 chunks ->  2400 prompt tokens, $1.36 per 1k queries`
          },
          table: {
            title: "Levers and their trade-offs",
            head: ["Lever", "Saves", "Risk"],
            rows: [
              ["Fewer chunks after rerank", "Tokens, latency", "Missing evidence; tune k on eval"],
              ["Smaller embedding dims / quantization", "Memory, search time", "Recall loss; re-score top-N"],
              ["Lower `ef_search` / `nprobe`", "Search latency", "ANN recall loss"],
              ["Semantic answer cache", "Whole LLM call", "Stale or cross-user answers"],
              ["Small model for rewrite/grading", "Cost, latency", "Weaker transforms"],
              ["Skip query rewriting for first turns", "One LLM call", "Worse follow-ups if misapplied"]
            ]
          },
          tips: [
            "Measure p95/p99 per stage, not just the average. Rerankers and LLM calls dominate the tail.",
            "Retrieval is usually cheap; the LLM tokens are not. A 2× smaller context often saves more than any vector DB tuning."
          ],
          qa: [
            ["Your RAG endpoint has 6 s p95 latency. How do you reduce it?", "Profile each stage. Usually generation dominates: **stream** the response, use fewer and shorter chunks after **reranking**, and a faster model if quality allows. Remove or shrink serial LLM steps (query rewrite with a small model or skip when not needed), run retrievers **in parallel**, cache embeddings and frequent results, tune `ef_search`, and batch reranking on a GPU or use a hosted reranker."],
            ["How do you reduce vector storage cost at scale?", "Use **quantization** (float16, int8 or binary) with full-precision re-scoring of the top candidates, **fewer dimensions** via Matryoshka models, **PQ** or disk-based indexes like DiskANN, and dedupe near-duplicate chunks. Offload cold tenants to cheaper tiers. Validate each step with recall@k on your eval set."],
            ["What is a semantic cache and what are its risks?", "It stores past (query embedding, answer) pairs and returns the cached answer when a new query is very similar. It saves whole LLM calls. Risks: **false hits** (similar wording, different meaning, like \"cancel\" vs \"don't cancel\"), **stale answers** after the index changes, and **cross-user leaks** if the cache is not scoped by tenant and permissions."]
          ]
        }
      ]
    }
  ]
});
