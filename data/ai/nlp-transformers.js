/* Dev Recall — NLP & Transformers interview cheat sheet.
   Sources consulted: Hugging Face Transformers docs (tokenizer summary, pipelines, LLM course),
   "Attention Is All You Need" (Vaswani et al. 2017), BERT, GPT-2, T5, RoFormer (RoPE), GQA,
   FlashAttention and Sentence-BERT papers, Jurafsky & Martin "Speech and Language Processing",
   sbert.net docs, and common question lists (GeeksforGeeks, InterviewBit, GitHub ML interview repos).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. Library snippets (transformers, torch, nltk, gensim) have no `out`. */
DR.register({
  id: "nlp-transformers",
  module: "ai",
  title: "NLP & Transformers",
  sub: "Tokens, embeddings, attention, BERT vs GPT vs T5, and how LLMs run fast",
  lang: "py",
  intro: "NLP interviews move from the classic pipeline (tokenisation, TF-IDF, word2vec) to the **transformer**: self-attention, Q/K/V, why we scale by √d_k, multi-head, positional encodings and the encoder vs decoder split. Senior rounds add **efficiency** (O(n²) attention, FlashAttention, GQA, KV cache), decoding strategies and evaluation metrics. The small Python demos use only the standard library so you can trace every number by hand. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "Classic pipeline: **normalise → tokenise → (stop words) → stem or lemmatise → vectorise**. Transformers skip stop-word removal and stemming; they use subword tokenisers.",
    "**Stemming** chops suffixes by rules (`studies → studi`); **lemmatisation** uses a dictionary and part of speech to return a real word (`better → good`).",
    "**TF-IDF** = term frequency × log(N / document frequency). It boosts words that are frequent in one doc but rare overall. BoW and TF-IDF ignore word order unless you add **n-grams**.",
    "**word2vec**: CBOW predicts the centre word from context; skip-gram predicts context from the centre (better for rare words). **GloVe** factorises global co-occurrence counts. **FastText** adds character n-grams, so it handles unseen words.",
    "Static embeddings give one vector per word, so `bank` (river) = `bank` (money). **Contextual** embeddings (ELMo, BERT) give a different vector per occurrence.",
    "Subword tokenisers: **BPE** merges the most frequent pair (GPT, Llama); **WordPiece** merges the pair with the best likelihood score and marks continuations with `##` (BERT); **Unigram** prunes a big vocab by loss (T5, via SentencePiece).",
    "RNNs are sequential (no parallel training) and suffer **vanishing gradients**; LSTMs/GRUs help with gates but still squeeze the input into one hidden state. **Attention** lets every output look at every input.",
    "Scaled dot-product attention: `softmax(QKᵀ / √d_k) V`. Scale because dot products grow with d_k, which saturates softmax and kills gradients.",
    "**Multi-head** attention runs h smaller attentions in parallel (d_k = d_model / h) so each head can learn a different relation. Same cost as one big head.",
    "Attention is permutation-invariant, so we add **positional information**: sinusoidal (original), learned (BERT, GPT-2), **RoPE** (Llama, rotates Q and K), ALiBi (linear distance bias).",
    "A transformer block = attention + feed-forward, each wrapped in a **residual** connection and **LayerNorm**. Modern LLMs use **pre-LN** (norm before the sublayer) for stable deep training, often with RMSNorm.",
    "**Encoder-only** (BERT): bidirectional, masked LM, for understanding. **Decoder-only** (GPT, Llama): causal mask, next-token prediction, for generation. **Encoder-decoder** (T5, BART): seq2seq tasks like translation.",
    "Attention costs **O(n²)** time and memory in sequence length. Fixes: **FlashAttention** (exact, IO-aware tiling), sparse / **sliding-window** attention, and **MQA/GQA** (share K/V heads to shrink the KV cache).",
    "**KV cache**: during generation, store each layer's past keys and values so each new token costs O(n) instead of recomputing the whole prefix. Size = 2 × layers × kv_heads × head_dim × tokens × bytes.",
    "Decoding: **greedy**, **beam search**, **temperature**, **top-k**, **top-p** (nucleus). Low temperature = sharper, more deterministic.",
    "Metrics: **BLEU** (n-gram precision + brevity penalty, translation), **ROUGE** (n-gram/LCS recall, summarisation), **perplexity** = exp(mean negative log-likelihood), **F1** for NER/classification/extractive QA."
  ],
  groups: [
    {
      g: "Classic NLP",
      items: [
        {
          id: "nlp-pipeline", t: "Text preprocessing: tokens, stop words, stemming & lemmas", level: "basic",
          tldr: "Turn raw text into clean, comparable units before counting or embedding them.",
          points: [
            "**Normalisation**: lowercase, strip accents, expand contractions, handle Unicode (NFKC). Keep case when it carries meaning (NER: `Apple` vs `apple`).",
            "**Tokenisation** splits text into units: words, subwords or characters. Word splitting is hard for contractions (`isn't`), URLs, hashtags, and languages without spaces (Chinese, Japanese).",
            "**Stop words** (`the`, `is`, `of`) are very common and carry little topic signal, so classic search and topic models drop them. Never drop them blindly for sentiment: `not` flips meaning.",
            "**Stemming** (Porter, Snowball) strips suffixes with rules. It is fast but crude, and the stem may not be a word (`studies → studi`).",
            "**Lemmatisation** (WordNet, spaCy) uses a vocabulary plus the **part of speech** to return the dictionary form (`ran → run`, `better → good`). Slower but accurate.",
            "Modern transformer pipelines do almost none of this: the model's own **subword tokeniser** handles raw text, and the model learns which words matter."
          ],
          table: {
            title: "Stemming vs lemmatisation",
            head: ["", "Stemming", "Lemmatisation"],
            rows: [
              ["How", "Rule-based suffix stripping", "Dictionary lookup + part of speech"],
              ["Output", "May not be a word (`studi`)", "Always a real word (`study`)"],
              ["`better`", "`better`", "`good` (as adjective)"],
              ["Speed", "Very fast", "Slower (needs POS tagging)"],
              ["Use when", "Search recall, quick baselines", "Need readable, correct base forms"]
            ]
          },
          code: [
            {
              title: "Tokenise, drop stop words, crude stemming (stdlib)",
              src: `import re

STOP = {"the", "a", "is", "are", "and", "of", "to", "in"}
text = "The cats are running in the gardens, and the dog isn't happy!"

tokens = re.findall(r"[a-z]+(?:'[a-z]+)?", text.lower())
print(tokens)

content = [t for t in tokens if t not in STOP]
print(content)

def crude_stem(word):
    for suffix, repl in (("ies", "i"), ("ing", ""), ("ed", ""), ("s", "")):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            return word[: -len(suffix)] + repl
    return word

print([crude_stem(w) for w in content + ["studies"]])`,
              out: `['the', 'cats', 'are', 'running', 'in', 'the', 'gardens', 'and', 'the', 'dog', "isn't", 'happy']
['cats', 'running', 'gardens', 'dog', "isn't", 'happy']
['cat', 'runn', 'garden', 'dog', "isn't", 'happy', 'studi']`
            },
            {
              title: "NLTK stemmer vs lemmatiser (needs nltk + wordnet data)",
              src: `from nltk.stem import PorterStemmer, WordNetLemmatizer

stem = PorterStemmer()
lemma = WordNetLemmatizer()          # nltk.download("wordnet") once

for w in ["running", "studies", "better"]:
    print(w, stem.stem(w))
# running run / studies studi / better better

print(lemma.lemmatize("running", pos="v"))   # run
print(lemma.lemmatize("studies", pos="n"))   # study
print(lemma.lemmatize("better", pos="a"))    # good`
            }
          ],
          tips: [
            "Lemmatisers default to noun POS in NLTK, so `lemmatize('running')` returns `running`. Pass `pos='v'` or run a POS tagger first.",
            "Apply exactly the same preprocessing at training and inference time; a mismatch is a classic silent bug."
          ],
          qa: [
            ["What is the difference between **stemming** and **lemmatisation**?", "**Stemming** chops suffixes with fixed rules, so it is fast but can produce non-words like `studi`. **Lemmatisation** looks the word up in a vocabulary using its part of speech and returns the real base form, like `better → good`.\nI use stemming for quick search recall and lemmatisation when the output must be readable or exact."],
            ["Should you always remove **stop words**?", "No. They help bag-of-words search and topic models by cutting noise. But they hurt tasks where small words matter: sentiment (`not good`), question answering, and anything using word order.\nWith transformers you keep them; the model decides what matters through attention."],
            ["Why is tokenisation harder than splitting on spaces?", "Punctuation sticks to words, contractions (`don't`), hyphens, URLs, emojis and numbers all need rules. Some languages (Chinese, Japanese, Thai) do not use spaces at all.\nThat is one reason modern models use **subword tokenisers** such as BPE or SentencePiece that work on raw text or bytes."]
          ]
        },
        {
          id: "bow-tfidf", t: "Bag-of-words, TF-IDF & n-grams", level: "basic",
          tldr: "Represent a document as counts of words, weighted so rare-but-present words matter more.",
          points: [
            "**Bag-of-words (BoW)**: a vector of word counts over a fixed vocabulary. Simple and sparse, but it **loses word order** and meaning.",
            "**TF-IDF** weights each count: `tf(t, d) × idf(t)`, with `idf = log(N / df(t))`. Words that appear in every document get weight near 0.",
            "scikit-learn's `TfidfVectorizer` uses a smoothed idf (`ln((1 + N) / (1 + df)) + 1`) and L2-normalises each row by default, so numbers differ from the textbook formula.",
            "**n-grams** add short word sequences (`not good`) as features, which brings back some local order. The vocabulary grows quickly, so cap it with `min_df` / `max_features`.",
            "Similarity between documents is usually **cosine similarity** of their TF-IDF vectors.",
            "Still a strong baseline: TF-IDF + logistic regression is fast, explainable, and hard to beat on small labelled datasets. **BM25** is the TF-IDF variant used in search engines."
          ],
          code: {
            title: "BoW, TF-IDF and bigrams by hand",
            src: `import math
from collections import Counter

docs = ["the cat sat on the mat", "the dog sat on the log", "cats and dogs"]
tok = [d.split() for d in docs]
vocab = sorted({w for d in tok for w in d})
print(vocab)
for d in tok:
    c = Counter(d)
    print([c[w] for w in vocab])

N = len(docs)
df = Counter(w for d in tok for w in set(d))

def tfidf(doc):
    c = Counter(doc)
    return {w: round(c[w] / len(doc) * math.log(N / df[w]), 3) for w in c}

print(tfidf(tok[0]))

def ngrams(words, n):
    return [" ".join(words[i:i + n]) for i in range(len(words) - n + 1)]

print(ngrams(tok[0], 2))`,
            out: `['and', 'cat', 'cats', 'dog', 'dogs', 'log', 'mat', 'on', 'sat', 'the']
[0, 1, 0, 0, 0, 0, 1, 1, 1, 2]
[0, 0, 0, 1, 0, 1, 0, 1, 1, 2]
[1, 0, 1, 0, 1, 0, 0, 0, 0, 0]
{'the': 0.135, 'cat': 0.183, 'sat': 0.068, 'on': 0.068, 'mat': 0.183}
['the cat', 'cat sat', 'sat on', 'on the', 'the mat']`
          },
          tips: [
            "`cat` and `cats` are different features unless you stem or lemmatise. BoW also has no idea that `cat` and `kitten` are related; that is what embeddings fix.",
            "Fit the vectoriser on the **training set only**, then `transform` validation and test data. Fitting on everything leaks idf statistics."
          ],
          qa: [
            ["Explain **TF-IDF** and why it beats raw counts.", "**TF** is how often a term appears in a document. **IDF** is `log(N / df)`, which is small for words found in most documents. Multiplying them highlights words that are frequent here but rare elsewhere, so `the` gets almost no weight while a topic word gets a lot."],
            ["What are the limits of bag-of-words models?", "They **ignore order** (`dog bites man` = `man bites dog`), produce huge **sparse** vectors, treat synonyms as unrelated, and cannot handle words not seen when the vocabulary was built.\nn-grams fix a little of the order problem; dense embeddings fix the meaning problem."],
            ["When would you still choose TF-IDF over a transformer?", "When data is small, latency or cost must be tiny, the model must be explainable, or you need a quick baseline. It is also the lexical half of **hybrid search** (BM25 + dense vectors), because it is great at exact keywords, IDs and rare names."]
          ]
        },
        {
          id: "nlp-tasks", t: "Core NLP tasks", level: "basic",
          tldr: "Know the input, output and typical model family for each common task.",
          points: [
            "**Text classification**: one label per text (sentiment, spam, intent). Encoder + classification head on the `[CLS]` or pooled vector.",
            "**NER / token classification**: one label per token, usually in **BIO** format (`B-PER`, `I-PER`, `O`). Subword tokens need their labels aligned to words.",
            "**Extractive QA**: given a question and a context, predict the **start and end** positions of the answer span (SQuAD style).",
            "**Summarisation**: extractive (pick sentences) or abstractive (write new text, seq2seq like BART/T5 or an LLM).",
            "**Machine translation**: classic encoder-decoder task; still the reference use case for BLEU.",
            "Today a single instruction-tuned **LLM** can do all of these with a prompt, but small fine-tuned encoders are often cheaper, faster and more accurate for one narrow task."
          ],
          table: {
            title: "Tasks at a glance",
            head: ["Task", "Output", "Typical model", "Metric"],
            rows: [
              ["Classification", "Label per text", "BERT / RoBERTa + head", "Accuracy, F1"],
              ["NER", "Label per token (BIO)", "BERT + token head, CRF", "Entity-level F1"],
              ["Extractive QA", "Start/end span", "BERT / DeBERTa", "Exact match, token F1"],
              ["Summarisation", "New text", "BART, T5, Pegasus, LLM", "ROUGE"],
              ["Translation", "Text in another language", "Encoder-decoder (Marian, T5, NLLB)", "BLEU, chrF, COMET"],
              ["Generation / chat", "Free text", "Decoder-only LLM", "Perplexity, human / LLM eval"]
            ]
          },
          qa: [
            ["How does **NER** labelling work with subword tokenisers?", "Labels are given per word in **BIO** format. After tokenising, one word can become several subwords, so you use the tokenizer's `word_ids()` to map back. A common choice is to label only the first subword and set the others to `-100` so the loss ignores them."],
            ["How does a BERT model answer an extractive question?", "The input is `[CLS] question [SEP] context [SEP]`. Two small heads score every context token as a possible **start** and **end**. You pick the best valid pair (end after start, within a max length) and return that span of the context."],
            ["Extractive vs abstractive summarisation?", "**Extractive** copies the most important sentences, so it is faithful but can read choppy. **Abstractive** writes new sentences with a seq2seq model or LLM; it reads well but can **hallucinate** facts not in the source."]
          ]
        }
      ]
    },
    {
      g: "Embeddings & Tokenisation",
      items: [
        {
          id: "word-embeddings", t: "Word embeddings: word2vec, GloVe, FastText", level: "mid",
          tldr: "Dense vectors where words used in similar contexts end up close together.",
          points: [
            "**Distributional hypothesis**: a word is known by the company it keeps. Embeddings are typically 100–300 dims, versus vocab-sized one-hot vectors.",
            "**word2vec** (Mikolov et al., 2013) is a shallow network. **CBOW** predicts the centre word from the averaged context; **skip-gram** predicts each context word from the centre word.",
            "Training tricks: **negative sampling** (score the true pair against a few random words instead of a full softmax) and **subsampling** of very frequent words.",
            "**GloVe** (Stanford, 2014) fits vectors so that their dot product matches the log of global **co-occurrence counts**. It mixes count-based and predictive ideas.",
            "**FastText** (Facebook, 2016) represents a word as the sum of its character n-grams (3–6 chars), so it can build vectors for **unseen or misspelled** words and works well for rich morphology.",
            "Famous property: vector arithmetic like `king − man + woman ≈ queen`. Similarity is measured with **cosine similarity**."
          ],
          table: {
            title: "Static embedding models",
            head: ["Model", "Learns from", "OOV words", "Note"],
            rows: [
              ["word2vec CBOW", "Context → centre word", "No", "Fast, good for frequent words"],
              ["word2vec skip-gram", "Centre → context words", "No", "Better for rare words, slower"],
              ["GloVe", "Global co-occurrence matrix", "No", "Uses corpus-wide statistics"],
              ["FastText", "Skip-gram over char n-grams", "Yes", "Handles typos and morphology"]
            ]
          },
          code: [
            {
              title: "Cosine similarity and analogy on toy vectors",
              src: `import math

# toy dims: [royalty, male, female, fruit]
vec = {
    "king":  [0.9, 0.8, 0.1, 0.0],
    "queen": [0.9, 0.1, 0.8, 0.0],
    "man":   [0.1, 0.9, 0.1, 0.0],
    "woman": [0.1, 0.1, 0.9, 0.0],
    "apple": [0.0, 0.1, 0.1, 0.9],
}

def cos(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))

print(round(cos(vec["king"], vec["queen"]), 3), round(cos(vec["king"], vec["apple"]), 3))

target = [k - m + w for k, m, w in zip(vec["king"], vec["man"], vec["woman"])]
print([round(x, 2) for x in target])
best = max((w for w in vec if w not in ("king", "man", "woman")), key=lambda w: cos(vec[w], target))
print(best)`,
              out: `0.664 0.082
[0.9, 0.0, 0.9, 0.0]
queen`
            },
            {
              title: "Training word2vec / FastText with gensim 4 (not run here)",
              src: `from gensim.models import Word2Vec, FastText

sentences = [["the", "cat", "sat"], ["the", "dog", "sat"], ["cats", "and", "dogs"]]

w2v = Word2Vec(sentences, vector_size=100, window=5, min_count=1, sg=1)  # sg=1 skip-gram, 0 CBOW
print(w2v.wv.most_similar("cat", topn=3))

ft = FastText(sentences, vector_size=100, window=5, min_count=1)
print(ft.wv["caaat"][:5])   # works: built from character n-grams`
            }
          ],
          tips: [
            "Static embeddings encode **bias** from their training text (gender, ethnicity analogies). Mention it if asked about limitations.",
            "Average word vectors make a cheap sentence vector, but they ignore order and negation."
          ],
          qa: [
            ["**CBOW vs skip-gram**?", "Both are word2vec. **CBOW** averages the context words and predicts the centre word, so it trains faster and smooths over frequent words. **Skip-gram** uses the centre word to predict each context word, which gives more training signal per rare word, so it represents rare words better but is slower."],
            ["How does **GloVe** differ from word2vec?", "word2vec learns from local context windows one at a time (predictive). **GloVe** first builds a global word-by-word co-occurrence matrix, then fits vectors so that `wᵢ · wⱼ + biases ≈ log Xᵢⱼ`. So it uses corpus-wide statistics directly."],
            ["Why does **FastText** handle out-of-vocabulary words?", "It represents each word as a bag of character n-grams plus the word itself. An unseen word like `unfriendliness` still shares n-grams such as `unf`, `ness` and `friend` with known words, so its vector is the sum of those n-gram vectors."],
            ["What are the main limitations of static word embeddings?", "One vector per word, so **polysemy** is lost (`bank`, `bat`). No OOV handling (except FastText). No word order or sentence meaning. And they inherit **social bias** from the corpus. Contextual embeddings from transformers solve the first three."]
          ]
        },
        {
          id: "contextual-embeddings", t: "Contextual embeddings", level: "mid",
          tldr: "The vector for a word depends on the sentence it appears in.",
          points: [
            "**ELMo** (2018) used a bidirectional LSTM language model; a word's vector was a learned mix of its layer outputs, so it changed with context.",
            "**BERT** and other transformers produce one vector per **token per layer**. `bank` in 'river bank' and 'bank loan' gets two different vectors.",
            "These models are **pre-trained** on huge unlabelled text, then **fine-tuned** (or prompted) for a task: this transfer learning is the core shift from 2018 on.",
            "Different layers capture different things: lower layers lean towards syntax, upper layers towards task-specific meaning.",
            "To get one vector for a whole sentence you **pool** token vectors (mean pooling or `[CLS]`), but raw BERT pooling is weak for similarity; use a model trained for sentence embeddings."
          ],
          table: {
            head: ["", "Static (word2vec, GloVe)", "Contextual (ELMo, BERT)"],
            rows: [
              ["Vectors per word type", "One", "One per occurrence"],
              ["Polysemy", "Mixed into one vector", "Separated by context"],
              ["Lookup cost", "Table lookup", "Full model forward pass"],
              ["Typical use", "Features, quick similarity", "Fine-tuning, NER, QA, search"]
            ]
          },
          qa: [
            ["What is a **contextual embedding** and why does it matter?", "It is a token vector computed from the whole sentence, so the same word gets different vectors in different contexts. This resolves **polysemy** (`bank` of a river vs a bank account) and captures syntax, which made big gains on almost every NLP benchmark."],
            ["How did ELMo differ from BERT?", "**ELMo** concatenated a forward and a backward LSTM language model, so each direction was trained separately (shallow bidirectionality). **BERT** uses a transformer encoder with a **masked LM** objective, so every layer sees left and right context together (deep bidirectionality), and it is fine-tuned end to end."],
            ["Can you use BERT's `[CLS]` vector directly for semantic search?", "Not well. Plain BERT was not trained to make `[CLS]` or mean-pooled vectors comparable with cosine similarity, so results are often worse than averaged GloVe. Use a **sentence-embedding** model (Sentence-BERT style, trained contrastively) instead."]
          ]
        },
        {
          id: "subword-tokenization", t: "Subword tokenisation: BPE, WordPiece, Unigram", level: "mid",
          tldr: "Split rare words into frequent pieces so the vocabulary stays small and nothing is unknown.",
          points: [
            "Word-level vocabularies explode and still hit unknown words; character-level sequences get too long. **Subwords** sit in between: common words stay whole, rare words split (`annoyingly → annoying + ly`).",
            "**BPE**: start from characters, count adjacent pairs, **merge the most frequent pair**, repeat until the target vocab size. Encoding replays the learned merges in order. Used by GPT-2/3/4, Llama, RoBERTa.",
            "**Byte-level BPE** starts from the 256 byte values, so any string can be encoded with no `<unk>`. GPT-2's vocab is 50,257 (256 bytes + 50,000 merges + `<|endoftext|>`).",
            "**WordPiece** (BERT): also merges bottom-up, but picks the pair with the highest `freq(ab) / (freq(a) × freq(b))`. Continuation pieces start with `##` (`un ##aff ##able`).",
            "**Unigram** (T5, ALBERT, XLNet): start from a large candidate vocab and **prune** tokens whose removal hurts the corpus likelihood least. It can sample several segmentations (subword regularisation).",
            "**SentencePiece** is a library, not an algorithm: it runs BPE or Unigram on raw text, treating the space as a normal symbol `▁`, so it works for languages without spaces and decodes losslessly."
          ],
          table: {
            title: "Tokeniser comparison",
            head: ["Algorithm", "Builds vocab by", "Marker", "Used by"],
            rows: [
              ["BPE (byte-level)", "Merging most frequent pair", "`Ġ` for leading space (GPT-2)", "GPT family, Llama 3, RoBERTa"],
              ["WordPiece", "Merging pair with best likelihood score", "`##` continuation", "BERT, DistilBERT, ELECTRA"],
              ["Unigram", "Pruning a big vocab by loss", "`▁` (via SentencePiece)", "T5, ALBERT, XLNet"],
              ["SentencePiece BPE", "BPE on raw text incl. spaces", "`▁` word start", "Llama 2, Mistral"]
            ]
          },
          code: {
            title: "Train a few BPE merges and encode a new word",
            src: `from collections import Counter

corpus = {"hug": 10, "pug": 5, "pun": 12, "bun": 4, "hugs": 5}
words = {w: list(w) for w in corpus}
merges = []

def pair_counts():
    pairs = Counter()
    for w, freq in corpus.items():
        syms = words[w]
        for a, b in zip(syms, syms[1:]):
            pairs[(a, b)] += freq
    return pairs

def apply_merge(syms, a, b):
    out, i = [], 0
    while i < len(syms):
        if i + 1 < len(syms) and syms[i] == a and syms[i + 1] == b:
            out.append(a + b)
            i += 2
        else:
            out.append(syms[i])
            i += 1
    return out

for step in range(3):
    (a, b), n = pair_counts().most_common(1)[0]
    merges.append((a, b))
    words = {w: apply_merge(s, a, b) for w, s in words.items()}
    print(f"merge {step + 1}: {a}+{b} (count {n}) ->", list(words.values()))

def encode(word):
    syms = list(word)
    for a, b in merges:
        syms = apply_merge(syms, a, b)
    return syms

print(encode("bugs"), encode("hugging"))`,
            out: `merge 1: u+g (count 20) -> [['h', 'ug'], ['p', 'ug'], ['p', 'u', 'n'], ['b', 'u', 'n'], ['h', 'ug', 's']]
merge 2: u+n (count 16) -> [['h', 'ug'], ['p', 'ug'], ['p', 'un'], ['b', 'un'], ['h', 'ug', 's']]
merge 3: h+ug (count 15) -> [['hug'], ['p', 'ug'], ['p', 'un'], ['b', 'un'], ['hug', 's']]
['b', 'ug', 's'] ['hug', 'g', 'i', 'n', 'g']`
          },
          hood: {
            impl: "A tokenizer is a pipeline: normalise, pre-tokenise, run the subword model, add special tokens, then map tokens to integer IDs that index the embedding matrix.",
            diagram: ` "Tokenizers aren't hard!"
         │
         ▼
┌──────────────────┐   NFKC, maybe lowercase
│  Normaliser      │
└────────┬─────────┘
         ▼
┌──────────────────┐   split on spaces / punctuation / bytes
│  Pre-tokeniser   │   ["Tokenizers", "aren", "'", "t", "hard", "!"]
└────────┬─────────┘
         ▼
┌──────────────────┐   BPE / WordPiece / Unigram
│  Subword model   │   e.g. ["token", "##izer", "##s", "aren", ...]
└────────┬─────────┘
         ▼
┌──────────────────┐   add [CLS]/[SEP] or <s>, build attention mask
│  Post-processor  │
└────────┬─────────┘
         ▼
 input_ids [101, …, 102]  → embedding lookup`,
            points: [
              "The tokenizer must exactly match the model checkpoint. A different tokenizer gives different IDs and nonsense output.",
              "Token count drives cost and context length. Non-English text and code often need more tokens per word.",
              "Odd model behaviour (bad arithmetic, spelling, trailing-space issues) often comes from how numbers and spaces are tokenised."
            ]
          },
          tips: [
            "Vocab size is a trade-off: bigger means shorter sequences but a larger embedding/output matrix (Llama 3 moved to a ~128K vocab).",
            "Adding new tokens requires `model.resize_token_embeddings(len(tokenizer))` and the new rows start untrained."
          ],
          qa: [
            ["Why do transformers use **subword** tokenisation?", "It balances vocabulary size and sequence length. Frequent words stay as one token; rare or new words split into known pieces, so there are almost no unknown tokens. Byte-level BPE guarantees **zero** `<unk>` because any text is a sequence of bytes."],
            ["**BPE vs WordPiece**?", "Both start from characters and merge pairs. **BPE** merges the most **frequent** pair. **WordPiece** merges the pair that most increases training-data likelihood, roughly `freq(ab) / (freq(a)·freq(b))`, so it prefers pairs that co-occur more than chance. At encoding time WordPiece uses greedy longest-match-first, while BPE replays merges."],
            ["What is **SentencePiece** and why use it?", "A tokenisation library that trains BPE or Unigram directly on **raw text** without a language-specific pre-tokeniser. Spaces become the `▁` symbol, so it works for Chinese or Japanese and `decode(encode(x)) == x`. T5 and Llama 2 use it."],
            ["How does **Unigram** differ from BPE?", "BPE grows a vocab bottom-up with merges and is deterministic. **Unigram** starts big and prunes, keeping tokens that maximise corpus likelihood under a unigram language model. At encoding it picks the most probable segmentation (Viterbi) and can sample alternatives for regularisation."]
          ]
        },
        {
          id: "sentence-embeddings", t: "Sentence embeddings & semantic search", level: "mid",
          tldr: "One vector per sentence, trained so cosine similarity matches meaning.",
          points: [
            "**Sentence-BERT** (2019) fine-tunes BERT in a **siamese** setup on sentence pairs, then **mean-pools** token vectors. Comparing 10,000 sentences becomes 10,000 encodes + fast cosine, instead of ~50M cross-encoder passes.",
            "Modern models train with **contrastive loss** using in-batch negatives (e.g. `MultipleNegativesRankingLoss`): pull matching pairs together, push others apart.",
            "**Bi-encoder**: encode query and document separately, compare vectors. Fast, indexable (vector DB). **Cross-encoder**: feed both together, output a score. More accurate, too slow for millions of docs, so it is used to **re-rank** the top-k.",
            "Mean pooling must respect the **attention mask** so padding tokens do not drag the average.",
            "Normalise vectors to unit length; then dot product = cosine similarity, which vector indexes (HNSW, IVF) handle efficiently.",
            "Pick models from the **MTEB** leaderboard for your language and task; check dimension, max sequence length and licence."
          ],
          table: {
            head: ["", "Bi-encoder", "Cross-encoder"],
            rows: [
              ["Input", "Each text separately", "Query + doc together"],
              ["Output", "Vector per text", "One relevance score"],
              ["Precompute docs?", "Yes, store in a vector index", "No"],
              ["Speed at scale", "Fast (ANN search)", "Slow (one pass per pair)"],
              ["Typical role", "Retrieve top-k", "Re-rank top-k"]
            ]
          },
          code: [
            {
              title: "Masked mean pooling + cosine (stdlib)",
              src: `import math

# 2 sentences, 4 token positions, 3-dim token vectors; last tokens are padding
tokens = [
    [[1.0, 0.0, 1.0], [0.0, 1.0, 1.0], [1.0, 1.0, 0.0], [9.0, 9.0, 9.0]],
    [[1.0, 0.0, 1.0], [0.0, 1.0, 1.0], [9.0, 9.0, 9.0], [9.0, 9.0, 9.0]],
]
mask = [[1, 1, 1, 0], [1, 1, 0, 0]]

def mean_pool(vecs, m):
    kept = [v for v, keep in zip(vecs, m) if keep]
    return [sum(col) / len(kept) for col in zip(*kept)]

def normalise(v):
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v]

a, b = (normalise(mean_pool(t, m)) for t, m in zip(tokens, mask))
print([round(x, 3) for x in a], [round(x, 3) for x in b])
print("cosine:", round(sum(x * y for x, y in zip(a, b)), 3))`,
              out: `[0.577, 0.577, 0.577] [0.408, 0.408, 0.816]
cosine: 0.943`
            },
            {
              title: "sentence-transformers (not run here)",
              src: `from sentence_transformers import SentenceTransformer, util

model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2")  # 384-dim
docs = ["How do I reset my password?", "Store opening hours", "Change login credentials"]
doc_emb = model.encode(docs, normalize_embeddings=True)
q_emb = model.encode("forgot my password", normalize_embeddings=True)

scores = util.cos_sim(q_emb, doc_emb)[0]
for doc, s in sorted(zip(docs, scores.tolist()), key=lambda p: -p[1]):
    print(f"{s:.3f}  {doc}")`
            }
          ],
          tips: [
            "Use the same model for queries and documents. Some models (E5, BGE) expect prefixes like `query: ` and `passage: `; check the model card.",
            "Long documents must be **chunked**: most embedding models truncate at their max length (often 256–512 tokens) silently."
          ],
          qa: [
            ["**Bi-encoder vs cross-encoder**: when to use each?", "A **bi-encoder** embeds each text alone, so documents are pre-computed and searched with approximate nearest neighbours in milliseconds. A **cross-encoder** reads the query and document together with full attention, which is more accurate but needs one forward pass per pair.\nIn practice: bi-encoder retrieves the top 50–100, cross-encoder re-ranks them."],
            ["How are sentence-embedding models trained?", "Mostly with **contrastive learning** on pairs (question–answer, paraphrases, title–body). For a batch of pairs, each anchor should score its own positive higher than every other item in the batch (in-batch negatives). Hard negatives improve it further."],
            ["Design: semantic search over 10M support tickets with low latency.", "Chunk tickets, embed them offline with a bi-encoder, normalise, store in an **ANN index** (HNSW) in a vector DB with metadata filters. At query time embed the query, retrieve top-k, optionally combine with **BM25** (hybrid) and re-rank the top 50 with a cross-encoder. Re-embed when the model changes, and evaluate with recall@k on labelled queries."]
          ]
        }
      ]
    },
    {
      g: "From RNNs to Attention",
      items: [
        {
          id: "rnn-lstm", t: "RNNs, LSTMs and their limits", level: "basic",
          tldr: "Recurrent models read one token at a time, which is slow and forgets long-range context.",
          points: [
            "An **RNN** updates a hidden state `hₜ = f(W·xₜ + U·hₜ₋₁)` token by token. The same weights are reused at every step.",
            "**Vanishing / exploding gradients**: back-propagating through many steps multiplies many Jacobians, so gradients shrink or blow up. Long-range dependencies are hard to learn.",
            "**LSTM** adds a cell state and **forget, input and output gates**; the mostly additive cell update lets gradients flow further. **GRU** is a simpler 2-gate version.",
            "**Sequential** computation: step t needs step t−1, so you cannot parallelise over the sequence during training. GPUs sit idle.",
            "**Seq2seq bottleneck**: in the classic encoder-decoder RNN the whole source sentence is squeezed into one fixed-size vector, so quality drops on long inputs.",
            "Exploding gradients are handled with **gradient clipping**; vanishing gradients needed architecture changes (gates, then attention)."
          ],
          table: {
            title: "RNN vs LSTM vs Transformer",
            head: ["", "RNN", "LSTM / GRU", "Transformer"],
            rows: [
              ["Long-range memory", "Poor", "Better", "Direct (any token to any token)"],
              ["Training parallelism", "None over time", "None over time", "Full over sequence"],
              ["Cost per layer", "O(n·d²)", "O(n·d²)", "O(n²·d + n·d²)"],
              ["Path length between tokens", "O(n)", "O(n)", "O(1)"],
              ["Inference per new token", "O(1) state", "O(1) state", "O(n) with KV cache"]
            ]
          },
          qa: [
            ["Why did transformers replace RNNs/LSTMs?", "Three reasons. **Parallelism**: attention processes all positions at once, so training uses GPUs fully. **Long-range context**: any token reaches any other in one step instead of through n hidden states. **Scaling**: these two make it practical to train on huge corpora, and quality keeps improving with size."],
            ["What is the **vanishing gradient** problem?", "When you back-propagate through many time steps, the gradient is multiplied by the recurrent Jacobian at each step. If its values are below 1 the gradient shrinks exponentially, so early tokens get almost no learning signal. LSTMs reduce this with a gated, additive cell state."],
            ["How do LSTM gates work at a high level?", "The **forget gate** decides what to drop from the cell state, the **input gate** decides what new information to write, and the **output gate** decides what part of the cell to expose as the hidden state. Each gate is a sigmoid between 0 and 1 that scales a vector."]
          ]
        },
        {
          id: "attention", t: "The attention mechanism", level: "basic",
          tldr: "For each output, compute a weighted average of all inputs, with weights learned from relevance.",
          points: [
            "Introduced for translation by **Bahdanau et al. (2014)**: instead of one fixed context vector, the decoder builds a fresh context at each step from all encoder states.",
            "Steps: **score** each input against the current query, **softmax** the scores into weights that sum to 1, return the **weighted sum** of the values.",
            "Score functions: **additive** (Bahdanau, a small MLP) and **multiplicative / dot-product** (Luong, 2015). Transformers use scaled dot-product because it is just matrix multiplication.",
            "**Cross-attention**: queries from one sequence (decoder), keys/values from another (encoder). **Self-attention**: Q, K and V all come from the same sequence.",
            "Attention weights give a rough, not fully reliable, view of what the model focused on (e.g. word alignment in translation).",
            "The 2017 paper **'Attention Is All You Need'** dropped recurrence entirely and built the model from attention plus feed-forward layers."
          ],
          qa: [
            ["Explain attention in simple terms.", "Each position asks a question (**query**), every position offers a label (**key**) and some content (**value**). We compare the query with all keys, turn the scores into weights with softmax, and take a weighted average of the values. So each token's new representation is a mix of the tokens most relevant to it."],
            ["**Self-attention vs cross-attention**?", "In **self-attention** Q, K and V are all projections of the same sequence, so tokens attend to each other. In **cross-attention** the queries come from one sequence (the decoder) and keys/values from another (the encoder output), which is how a translation decoder looks at the source sentence."],
            ["Are attention weights a good explanation of a model's decision?", "Only partly. They show where information was mixed in one layer and head, but there are many heads and layers, values are transformed afterwards, and studies show different weights can give the same output. Use them as a hint, not proof; gradient or attribution methods are more reliable."]
          ]
        },
        {
          id: "scaled-dot-product", t: "Self-attention: Q, K, V & scaled dot-product", level: "mid",
          tldr: "`Attention(Q, K, V) = softmax(QKᵀ / √d_k) · V`.",
          points: [
            "Each token embedding `x` is projected three ways: `Q = XW_Q`, `K = XW_K`, `V = XW_V`. These are learned matrices.",
            "`QKᵀ` gives an n × n matrix of scores: how much token i should attend to token j.",
            "**Why divide by √d_k**: if q and k have independent unit-variance components, their dot product has variance d_k. Large scores push softmax into a near one-hot region where gradients are almost zero. Scaling keeps the variance around 1.",
            "Softmax is applied **row-wise**, so each query's weights sum to 1. A **mask** adds −∞ to forbidden positions (padding, or future tokens in a decoder) before softmax.",
            "Output is `weights · V`: an n × d_v matrix, one context-aware vector per token.",
            "All of this is a few matrix multiplies, so it is highly parallel on GPUs. In PyTorch use `torch.nn.functional.scaled_dot_product_attention`, which picks fused kernels such as FlashAttention."
          ],
          code: [
            {
              title: "Scaled dot-product attention on tiny lists",
              src: `import math

def softmax(row):
    m = max(row)
    e = [math.exp(x - m) for x in row]
    s = sum(e)
    return [x / s for x in e]

def matmul(A, B):
    return [[sum(a * b for a, b in zip(r, c)) for c in zip(*B)] for r in A]

def transpose(M):
    return [list(c) for c in zip(*M)]

Q = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
K = [[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]]
V = [[1.0, 2.0], [3.0, 4.0], [5.0, 6.0]]
d_k = len(K[0])

scores = [[s / math.sqrt(d_k) for s in row] for row in matmul(Q, transpose(K))]
weights = [softmax(r) for r in scores]
out = matmul(weights, V)

for name, M in (("scores", scores), ("weights", weights), ("output", out)):
    print(name, [[round(x, 3) for x in r] for r in M])`,
              out: `scores [[0.707, 0.0, 0.707], [0.0, 0.707, 0.707], [0.707, 0.707, 1.414]]
weights [[0.401, 0.198, 0.401], [0.198, 0.401, 0.401], [0.248, 0.248, 0.503]]
output [[3.0, 4.0], [3.407, 4.407], [3.51, 4.51]]`
            },
            {
              title: "Why scale: softmax saturates as d_k grows",
              src: `import math

def softmax(row):
    m = max(row)
    e = [math.exp(x - m) for x in row]
    return [x / sum(e) for x in e]

# typical dot-product size grows like sqrt(d_k)
for d_k in (4, 64, 512):
    raw = [math.sqrt(d_k), 0.0, -math.sqrt(d_k)]
    scaled = [x / math.sqrt(d_k) for x in raw]
    print(d_k, "raw:", [round(p, 3) for p in softmax(raw)],
          "scaled:", [round(p, 3) for p in softmax(scaled)])`,
              out: `4 raw: [0.867, 0.117, 0.016] scaled: [0.665, 0.245, 0.09]
64 raw: [1.0, 0.0, 0.0] scaled: [0.665, 0.245, 0.09]
512 raw: [1.0, 0.0, 0.0] scaled: [0.665, 0.245, 0.09]`
            },
            {
              title: "PyTorch equivalent (not run here)",
              src: `import torch
import torch.nn.functional as F

B, H, n, d = 2, 8, 16, 64
q, k, v = (torch.randn(B, H, n, d) for _ in range(3))

manual = torch.softmax(q @ k.transpose(-2, -1) / d ** 0.5, dim=-1) @ v
fused = F.scaled_dot_product_attention(q, k, v)        # may use FlashAttention
print(torch.allclose(manual, fused, atol=1e-5))         # True

causal = F.scaled_dot_product_attention(q, k, v, is_causal=True)`
            }
          ],
          hood: {
            impl: "Self-attention is three projections, one n × n score matrix, a row-wise softmax and a weighted sum, all done as batched matrix multiplies.",
            diagram: `   X (n × d_model)
     │
     ├──► × W_Q ──► Q (n × d_k) ─┐
     ├──► × W_K ──► K (n × d_k) ─┤  Q·Kᵀ / √d_k
     │                           ▼
     │                 ┌───────────────────┐
     │                 │ scores  (n × n)   │◄── + mask (−∞)
     │                 └─────────┬─────────┘
     │                           ▼
     │                 ┌───────────────────┐
     │                 │ softmax per row   │
     │                 └─────────┬─────────┘
     │                           ▼ weights (n × n)
     └──► × W_V ──► V (n × d_v) ─► weights · V ─► Z (n × d_v)`,
            points: [
              "The n × n matrix is where the O(n²) time and memory comes from.",
              "Subtracting the row max before `exp` (as in the demo) keeps softmax numerically stable; fused kernels do the same with an online running max.",
              "Masking happens before softmax: −∞ becomes exactly 0 weight."
            ]
          },
          tips: [
            "Do not confuse the scale: it is **√d_k** (per-head key size), not √d_model and not d_k.",
            "In the demo, query 3 attends most to key 3 because their dot product is largest; that is the whole intuition of attention."
          ],
          qa: [
            ["What are **Q, K and V**?", "Three learned linear projections of the token embeddings. The **query** says what this token is looking for, the **key** says what each token offers for matching, and the **value** is the content that gets mixed in. Score = query · key; output = weighted sum of values."],
            ["Why do we scale by **√d_k**?", "If query and key components have mean 0 and variance 1, their dot product has variance d_k, so scores get large as d_k grows. Large inputs saturate softmax into almost one-hot weights, where gradients are tiny and training stalls. Dividing by √d_k brings the variance back to about 1."],
            ["What is the shape of the attention matrix, and what does a mask do?", "It is **n × n** per head (queries × keys). A **padding mask** blocks attention to pad tokens; a **causal mask** blocks attention to future positions. Both work by adding −∞ (or a large negative number) to those scores before softmax, so their weights become 0."],
            ["Why use separate W_Q and W_K instead of just X·Xᵀ?", "X·Xᵀ is symmetric and every token would attend most strongly to itself. Separate projections let the model learn **asymmetric** relations (a verb looking for its subject is different from the subject looking for its verb) and project into a smaller per-head space."]
          ]
        },
        {
          id: "multi-head", t: "Multi-head attention", level: "mid",
          tldr: "Run several smaller attentions in parallel, then concatenate and project.",
          points: [
            "Split d_model into **h heads** of size `d_k = d_model / h`. Original transformer: d_model 512, h = 8, d_k = 64.",
            "Each head has its own Q/K/V projections, so different heads can learn different patterns: syntax, coreference, nearby tokens, delimiters.",
            "Outputs of all heads are **concatenated** (back to d_model) and passed through an output projection `W_O`.",
            "Cost is about the same as one full-width head, because each head is smaller.",
            "Parameters per attention layer: 4 matrices of d_model × d_model (Q, K, V, O) plus biases, i.e. about `4·d_model²`.",
            "Research shows many heads can be **pruned** after training with little loss, which hints at redundancy; MQA/GQA exploit a related idea for K and V."
          ],
          code: [
            {
              title: "Head shapes and parameter count",
              src: `d_model, heads, seq = 512, 8, 10
d_k = d_model // heads
print("d_k per head:", d_k)

x_shape = (seq, d_model)
per_head = (heads, seq, d_k)
print("input", x_shape, "-> split", per_head, "-> concat", (seq, heads * d_k))

params = 4 * (d_model * d_model + d_model)   # W_Q, W_K, W_V, W_O with bias
print("attention params:", params)
print("score matrices per layer:", heads, "x", (seq, seq))`,
              out: `d_k per head: 64
input (10, 512) -> split (8, 10, 64) -> concat (10, 512)
attention params: 1050624
score matrices per layer: 8 x (10, 10)`
            },
            {
              title: "torch.nn.MultiheadAttention (not run here)",
              src: `import torch
import torch.nn as nn

mha = nn.MultiheadAttention(embed_dim=512, num_heads=8, batch_first=True)
x = torch.randn(2, 10, 512)                       # (batch, seq, d_model)
causal = torch.triu(torch.ones(10, 10, dtype=torch.bool), diagonal=1)

out, weights = mha(x, x, x, attn_mask=causal)     # self-attention
print(out.shape, weights.shape)                   # (2, 10, 512) (2, 10, 10)`
            }
          ],
          qa: [
            ["Why use **multiple heads** instead of one big attention?", "One softmax can only produce one weighting per query, so it averages different kinds of relations together. With h heads each query can attend to several things at once, for example the subject in one head and the previous token in another. The cost stays about the same because each head works in d_model/h dimensions."],
            ["How do heads get combined?", "Each head outputs n × d_k. They are **concatenated** along the feature axis to n × d_model and multiplied by `W_O`, which mixes information across heads."],
            ["Does adding more heads always help?", "No. With fixed d_model, more heads means smaller d_k per head, which can make each head too low-rank to be useful. Studies also found many heads can be removed after training. Head count is a tuned hyperparameter, usually d_k = 64 or 128."]
          ]
        }
      ]
    },
    {
      g: "Transformer Architecture",
      items: [
        {
          id: "positional-encoding", t: "Positional encodings: sinusoidal, learned, RoPE, ALiBi", level: "adv",
          tldr: "Attention ignores order, so position must be injected into the embeddings or the scores.",
          points: [
            "Self-attention is **permutation-equivariant**: shuffle the tokens and the outputs shuffle the same way. Without position info `dog bites man` = `man bites dog`.",
            "**Sinusoidal** (original paper): `PE(pos, 2i) = sin(pos / 10000^(2i/d))`, `PE(pos, 2i+1) = cos(...)`. Added to embeddings, no parameters, and any offset is a linear function of the encoding.",
            "**Learned absolute** (BERT, GPT-2): a trainable vector per position. Simple, but cannot go past the trained max length (512 for BERT, 1024 for GPT-2).",
            "**Relative** schemes encode the distance i − j instead: T5 adds a learned **bias per distance bucket** to the attention scores.",
            "**RoPE** (rotary, RoFormer 2021): rotate each pair of Q and K dimensions by an angle proportional to position. Then `q·k` depends only on the **relative offset**. Used by Llama, Mistral, Qwen, Gemma.",
            "**ALiBi**: add a fixed linear penalty `−m·|i − j|` to scores (per-head slope). Good length extrapolation; used by BLOOM and MPT. Context extension for RoPE models uses tricks like **position interpolation** and **YaRN**."
          ],
          table: {
            head: ["Method", "Where applied", "Params", "Used by"],
            rows: [
              ["Sinusoidal", "Added to input embeddings", "None", "Original Transformer"],
              ["Learned absolute", "Added to input embeddings", "max_len × d", "BERT, GPT-2"],
              ["Relative bias", "Added to attention scores", "Per bucket", "T5"],
              ["RoPE", "Rotates Q and K in every layer", "None", "Llama, Mistral, Qwen"],
              ["ALiBi", "Linear distance bias on scores", "None (fixed slopes)", "BLOOM, MPT"]
            ]
          },
          code: [
            {
              title: "Sinusoidal positional encoding values",
              src: `import math

def sinusoidal(pos, d_model):
    pe = []
    for i in range(0, d_model, 2):
        angle = pos / (10000 ** (i / d_model))
        pe += [math.sin(angle), math.cos(angle)]
    return pe

for pos in range(4):
    print(pos, [round(x, 3) for x in sinusoidal(pos, 4)])`,
              out: `0 [0.0, 1.0, 0.0, 1.0]
1 [0.841, 0.54, 0.01, 1.0]
2 [0.909, -0.416, 0.02, 1.0]
3 [0.141, -0.99, 0.03, 1.0]`
            },
            {
              title: "RoPE: the score depends only on the distance",
              src: `import math

def rotate(v, pos, theta=0.5):
    a = pos * theta
    x, y = v
    return [x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)]

q, k = [1.0, 2.0], [0.5, -1.0]
for m, n in ((2, 5), (10, 13), (0, 3), (4, 4)):
    qm, kn = rotate(q, m), rotate(k, n)
    print(f"q@{m} k@{n} offset={n - m}:", round(qm[0] * kn[0] + qm[1] * kn[1], 4))`,
              out: `q@2 k@5 offset=3: 1.8889
q@10 k@13 offset=3: 1.8889
q@0 k@3 offset=3: 1.8889
q@4 k@4 offset=0: -1.5`
            }
          ],
          tips: [
            "RoPE is applied to **Q and K only**, not V, and inside every attention layer, not once at the input.",
            "Running a model past its trained context length usually degrades sharply unless it was trained or adapted for it (RoPE scaling, YaRN)."
          ],
          qa: [
            ["Why do transformers need **positional encodings**?", "Attention treats the input as a set: it scores every pair with dot products that do not depend on order. So the model would see `dog bites man` and `man bites dog` identically. Adding position (to embeddings or to scores) lets it use word order."],
            ["How does **RoPE** work and why is it popular?", "It splits Q and K into 2-D pairs and rotates each pair by an angle `position × θᵢ`, with different frequencies θᵢ per pair. Because rotations compose, the dot product of a rotated query at m and key at n depends only on **n − m**, so it encodes relative position with no extra parameters and works well with KV caching and context-extension tricks."],
            ["**Sinusoidal vs learned** absolute positions?", "Sinusoidal is fixed, needs no parameters and in theory extends to any length; learned embeddings are a trainable table that often fits slightly better but has a hard max length. In practice both extrapolate poorly, which is why relative methods (RoPE, ALiBi, T5 bias) took over."]
          ]
        },
        {
          id: "transformer-block", t: "Transformer block: FFN, residuals, LayerNorm, masks", level: "adv",
          tldr: "Each layer = attention sublayer + feed-forward sublayer, each with a residual path and normalisation.",
          points: [
            "**Feed-forward network (FFN)**: two linear layers applied to every position independently, expanding to ~4 × d_model (2048 for d_model 512) with a non-linearity (ReLU, GELU). Modern LLMs use **SwiGLU** variants.",
            "FFN layers hold about **two-thirds** of a transformer's parameters and are often described as key-value memories of facts.",
            "**Residual connections** (`x + sublayer(x)`) give gradients a direct path through dozens of layers.",
            "**LayerNorm** normalises each token's features (not across the batch). **Post-LN** (original): `LN(x + sublayer(x))`. **Pre-LN** (GPT-2 onwards): `x + sublayer(LN(x))`, more stable and needs less warm-up.",
            "Many LLMs (Llama, Mistral) use **RMSNorm**: no mean subtraction and no bias, slightly cheaper with similar quality.",
            "**Causal mask**: in a decoder, token i may attend only to positions ≤ i, so training can predict all next tokens in parallel without cheating."
          ],
          table: {
            title: "Post-LN vs Pre-LN",
            head: ["", "Post-LN", "Pre-LN"],
            rows: [
              ["Formula", "`LN(x + F(x))`", "`x + F(LN(x))`"],
              ["Used by", "Original Transformer, BERT", "GPT-2/3, Llama (with RMSNorm), most LLMs"],
              ["Training stability", "Needs careful LR warm-up; deep stacks diverge", "Stable at depth, tolerates higher LR"],
              ["Final quality", "Sometimes slightly better when it trains", "Needs a final LN after the last block"]
            ]
          },
          code: {
            title: "Causal mask and masked softmax",
            src: `import math

n = 4
mask = [[0 if j <= i else 1 for j in range(n)] for i in range(n)]
for row in mask:
    print(row)

scores = [[1.0, 2.0, 3.0, 4.0]] * n
weights = []
for i, row in enumerate(scores):
    masked = [s if not mask[i][j] else float("-inf") for j, s in enumerate(row)]
    m = max(masked)
    e = [math.exp(s - m) for s in masked]
    weights.append([round(x / sum(e), 3) for x in e])
for row in weights:
    print(row)`,
            out: `[0, 1, 1, 1]
[0, 0, 1, 1]
[0, 0, 0, 1]
[0, 0, 0, 0]
[1.0, 0.0, 0.0, 0.0]
[0.269, 0.731, 0.0, 0.0]
[0.09, 0.245, 0.665, 0.0]
[0.032, 0.087, 0.237, 0.644]`
          },
          hood: {
            impl: "A decoder-only (GPT-style) pre-LN block; stack N of these, then a final norm and a linear layer to vocab logits.",
            diagram: `            x (n × d_model)
            │
     ┌──────┴──────┐
     │             ▼
     │      ┌─────────────┐
     │      │ LayerNorm   │
     │      └──────┬──────┘
     │             ▼
     │      ┌─────────────┐
     │      │ Masked      │  causal, multi-head
     │      │ self-attn   │  (+ RoPE on Q, K)
     │      └──────┬──────┘
     └────►(+)◄────┘          residual
            │
     ┌──────┴──────┐
     │             ▼
     │      ┌─────────────┐
     │      │ LayerNorm   │
     │      └──────┬──────┘
     │             ▼
     │      ┌─────────────┐
     │      │ FFN 4×d     │  GELU / SwiGLU
     │      └──────┬──────┘
     └────►(+)◄────┘          residual
            │
            ▼  next block … → final LN → Linear → softmax over vocab`,
            points: [
              "Encoder blocks are the same but without the causal mask; encoder-decoder decoders add a **cross-attention** sublayer between the two.",
              "The residual stream keeps shape n × d_model through every layer; each sublayer only reads from and writes back into it.",
              "Output embedding weights are often **tied** to the input embedding matrix to save parameters."
            ]
          },
          tips: [
            "LayerNorm, not BatchNorm: sequence lengths vary and batches can be tiny at inference, so per-token normalisation is more robust.",
            "Dropout in the original model was applied to sublayer outputs and embeddings; many large LLMs train with little or no dropout."
          ],
          qa: [
            ["What does the **feed-forward** layer do in a transformer?", "Attention mixes information **across** tokens; the FFN then transforms each token **on its own** with a wide two-layer MLP. It adds non-linearity and capacity and holds most of the parameters. Interpretability work suggests FFNs store a lot of factual associations."],
            ["**Pre-LN vs Post-LN**?", "**Post-LN** normalises after adding the residual (`LN(x + F(x))`), as in the original paper and BERT. Gradients near the output are large, so deep models need careful warm-up and can diverge. **Pre-LN** normalises the input to each sublayer (`x + F(LN(x))`), keeping a clean identity path, so deep LLMs train stably. Almost all modern LLMs use pre-norm, often RMSNorm."],
            ["Why are **residual connections** essential?", "They let each layer learn a small update rather than a full transformation, and give gradients an identity path back to early layers. Without them, stacks of 30–100 layers would be very hard to train."],
            ["How does a decoder train on all positions in parallel without seeing the future?", "With the **causal mask**: position i can only attend to positions ≤ i. So one forward pass over the whole sequence produces next-token predictions at every position, each using only its past, and the loss is averaged over all of them (**teacher forcing**)."]
          ]
        },
        {
          id: "architectures", t: "Encoder-only vs decoder-only vs encoder-decoder", level: "basic",
          tldr: "BERT understands, GPT generates, T5 maps one sequence to another.",
          points: [
            "**Encoder-only** (BERT, RoBERTa, DeBERTa): bidirectional self-attention over the full input. Best for classification, NER, extractive QA, embeddings.",
            "**Decoder-only** (GPT, Llama, Mistral, Claude-style LLMs): causal self-attention, trained to predict the next token. Generates text; with scale and instruction tuning it handles almost any task.",
            "**Encoder-decoder** (original Transformer, T5, BART, mT5, Whisper): encoder reads input bidirectionally, decoder generates output with **cross-attention** to the encoder. Natural for translation and summarisation.",
            "**BERT-base**: 12 layers, hidden 768, 12 heads, ~110M params, WordPiece vocab ~30K, 512 max tokens.",
            "**T5** casts every task as text-to-text (`translate English to German: ...`, `summarize: ...`).",
            "Most frontier LLMs are decoder-only: one simple objective, easy to scale, and a single model can do both understanding and generation via prompting."
          ],
          table: {
            title: "BERT vs GPT vs T5",
            head: ["", "BERT", "GPT", "T5"],
            rows: [
              ["Architecture", "Encoder-only", "Decoder-only", "Encoder-decoder"],
              ["Attention", "Bidirectional", "Causal (left-to-right)", "Bidirectional enc + causal dec + cross"],
              ["Pre-training", "Masked LM (+ NSP)", "Next-token (causal LM)", "Span corruption (denoising)"],
              ["Tokeniser", "WordPiece", "Byte-level BPE", "SentencePiece Unigram"],
              ["Positions", "Learned absolute", "Learned (GPT-2); RoPE in Llama-style", "Relative bias buckets"],
              ["Best at", "Classification, NER, QA, embeddings", "Generation, chat, in-context learning", "Translation, summarisation, seq2seq"],
              ["Fine-tune by", "Add a task head", "Prompting / instruction tuning", "Text-to-text with a task prefix"]
            ]
          },
          qa: [
            ["**BERT vs GPT**: what is the core difference?", "**BERT** is an encoder with **bidirectional** attention trained by masked language modelling, so each token sees both sides; it is great for understanding tasks but not for free generation. **GPT** is a decoder with a **causal mask** trained on next-token prediction, so it naturally generates text left to right."],
            ["When would you choose an encoder-decoder model?", "When the output is a transformation of a full input that should be read bidirectionally first: translation, summarisation, speech-to-text (Whisper), data-to-text. The encoder builds a full representation; the decoder attends to it through cross-attention at every step."],
            ["Why are most modern LLMs decoder-only?", "One objective (next token) works on any raw text, it scales predictably, the same model does understanding and generation via prompts, and inference with a KV cache is simple. Research also found decoder-only models are strong zero-shot learners after instruction tuning."],
            ["You need a fast sentiment classifier for 50M reviews a day. Which architecture?", "A small **encoder** (DistilBERT, MiniLM, DeBERTa-small) fine-tuned with a classification head. One forward pass per review, no generation loop, easy to batch and quantise, and usually more accurate than prompting a general LLM for one fixed label set."]
          ]
        },
        {
          id: "pretraining-objectives", t: "Masked LM vs causal LM & fine-tuning", level: "mid",
          tldr: "MLM fills in blanks using both sides; CLM predicts the next token from the left side only.",
          points: [
            "**Masked LM (BERT)**: pick 15% of tokens; of those, 80% become `[MASK]`, 10% a random token, 10% unchanged. Predict the originals. Only the masked positions give loss.",
            "BERT also used **Next Sentence Prediction**; RoBERTa showed it was unnecessary and dropped it (and used dynamic masking and more data).",
            "**Causal LM (GPT)**: maximise `Σ log P(xₜ | x₍<t₎)`. Every position gives a loss, so it is sample-efficient, and the model can generate.",
            "**Span corruption (T5)**: replace random spans with sentinel tokens (`<extra_id_0>`) and have the decoder output the missing spans. **BART** denoises with shuffling, deletion and infilling.",
            "**ELECTRA** trains a discriminator to spot replaced tokens, learning from every position instead of 15%.",
            "After pre-training: **fine-tuning** (full, or parameter-efficient like **LoRA**), **instruction tuning** (SFT on prompt-response pairs) and preference tuning (RLHF, DPO) for chat models."
          ],
          table: {
            head: ["", "Masked LM", "Causal LM"],
            rows: [
              ["Predicts", "Masked tokens anywhere", "Next token"],
              ["Context", "Left + right", "Left only"],
              ["Loss positions", "~15% of tokens", "All tokens"],
              ["Can generate text?", "Not naturally", "Yes"],
              ["Pre-train/fine-tune mismatch", "`[MASK]` never seen at fine-tune time", "None"]
            ]
          },
          qa: [
            ["Why does BERT replace only 80% of selected tokens with `[MASK]`?", "`[MASK]` never appears during fine-tuning, so if the model only learned at `[MASK]` positions there would be a train/test mismatch. Keeping 10% unchanged and 10% random forces it to build a good representation for **every** token, since it cannot tell which ones will be scored."],
            ["**Masked LM vs causal LM**: trade-offs?", "**MLM** gives bidirectional context, which is best for understanding, but learns from only ~15% of tokens and cannot generate naturally. **CLM** learns from every token and generates text directly, but each token only sees the past. For representation tasks MLM encoders are efficient; for generation and general-purpose LLMs CLM wins."],
            ["What is **teacher forcing** and **exposure bias**?", "In training a decoder gets the **true** previous tokens as input (teacher forcing), which makes training parallel. At inference it sees its **own** predictions, so early mistakes can compound (exposure bias). Sampling strategies, scale and preference tuning reduce the effect."],
            ["Full fine-tuning vs LoRA?", "**Full fine-tuning** updates every weight: best quality, but needs memory for the whole model, gradients and optimiser states, and one full copy per task. **LoRA** freezes the model and learns small low-rank update matrices for chosen layers, often under 1% of parameters, so it is cheap to train and store; QLoRA does this on a 4-bit quantised base."]
          ]
        }
      ]
    },
    {
      g: "Efficiency & Inference",
      items: [
        {
          id: "efficient-attention", t: "Attention complexity & efficient attention", level: "adv",
          tldr: "Full attention is O(n²) in sequence length; fix memory traffic, skip pairs, or share K/V heads.",
          points: [
            "Score matrix is n × n per head per layer: **O(n²·d)** compute and **O(n²)** memory if materialised. Doubling context quadruples that part.",
            "**FlashAttention** (Dao et al., 2022): computes **exact** attention in tiles that fit in fast on-chip SRAM, with an online softmax, so the n × n matrix is never written to GPU memory (HBM). Memory becomes O(n); FLOPs stay O(n²) but wall-clock drops a lot. FlashAttention-2 and -3 improve GPU utilisation.",
            "**Sparse attention**: each token attends to a subset. **Longformer**: sliding window + a few global tokens. **BigBird**: window + global + random. Gives O(n·w).",
            "**Sliding-window attention** (Mistral 7B, window 4096): each layer sees w tokens back, but stacking L layers gives a receptive field of about L × w.",
            "**MQA** (multi-query): all query heads share **one** K/V head. **GQA** (grouped-query): groups of query heads share K/V heads (Llama 2 70B, Llama 3, Mistral). Cuts the KV cache and memory bandwidth with little quality loss.",
            "Other ideas: linear attention / kernel methods (approximate), state-space models like **Mamba** (linear time), and **PagedAttention** (vLLM) for KV memory management."
          ],
          table: {
            title: "MHA vs GQA vs MQA",
            head: ["", "MHA", "GQA", "MQA"],
            rows: [
              ["K/V heads", "= query heads (h)", "g groups (1 < g < h)", "1"],
              ["KV cache size", "Largest", "h/g times smaller", "h times smaller"],
              ["Quality", "Baseline", "Close to MHA", "Some loss"],
              ["Examples", "GPT-3, Llama 2 7B", "Llama 2 70B, Llama 3, Mistral 7B", "PaLM, Falcon-7B"]
            ]
          },
          code: {
            title: "How the n × n score matrix grows (fp16, one head, one layer)",
            src: `for n in (1_024, 8_192, 32_768, 131_072):
    bytes_ = n * n * 2
    print(f"n={n:>7,}: {bytes_ / 2**20:>9,.0f} MiB")

print("flash attention keeps tiles in SRAM, never storing the full matrix")`,
            out: `n=  1,024:         2 MiB
n=  8,192:       128 MiB
n= 32,768:     2,048 MiB
n=131,072:    32,768 MiB
flash attention keeps tiles in SRAM, never storing the full matrix`
          },
          hood: {
            impl: "FlashAttention loops over blocks of K/V for each block of Q, keeping a running max and running sum so softmax is exact without the full score matrix.",
            diagram: `        HBM (large, slow)                SRAM (small, fast)
 ┌─────────────────────────┐        ┌──────────────────────┐
 │ Q blocks  Q1 Q2 Q3 ...  │──Qi──► │ load Qi              │
 │ K blocks  K1 K2 K3 ...  │──Kj──► │ S = Qi·Kjᵀ / √d      │
 │ V blocks  V1 V2 V3 ...  │──Vj──► │ update running max m │
 │                         │        │ update running sum l │
 │                         │        │ Oi += softmax(S)·Vj  │
 │ O blocks  O1 O2 O3 ...  │◄──Oi── │ rescale, write once  │
 └─────────────────────────┘        └──────────────────────┘
   standard attention: write S (n × n) to HBM, read it back
   FlashAttention:     S lives only in SRAM tiles → O(n) memory`,
            points: [
              "Attention is **memory-bandwidth bound**, not compute bound; cutting HBM reads/writes is the real speed-up.",
              "Because it is exact, FlashAttention is a drop-in replacement with no quality change, unlike sparse or linear approximations.",
              "In the backward pass it recomputes attention tiles instead of storing them, trading cheap FLOPs for expensive memory."
            ]
          },
          tips: [
            "FlashAttention does **not** change the O(n²) FLOP count. If asked 'is it linear?', say linear **memory**, quadratic compute.",
            "Sliding window alone loses direct access to far tokens; models mix it with full-attention layers or rely on depth."
          ],
          qa: [
            ["What is the complexity of self-attention and why is it a problem?", "**O(n²·d)** time and O(n²) memory for the score matrix, per head and layer. For long contexts (100K+ tokens) the score matrix alone would need tens of GB per head, so naive attention becomes memory- and bandwidth-bound."],
            ["How does **FlashAttention** speed things up if it is still exact?", "It is **IO-aware**: it tiles Q, K and V into blocks that fit in on-chip SRAM, computes partial softmax with a running max and sum, and writes only the final output. The n × n matrix never goes to HBM, so memory is O(n) and far fewer slow memory accesses happen. Same maths, same result, 2–4× faster in practice."],
            ["Explain **MQA vs GQA**.", "In standard multi-head attention every query head has its own K and V. **MQA** shares one K/V head across all query heads, shrinking the KV cache by h×, but it can hurt quality. **GQA** is the middle ground: query heads are split into g groups that each share a K/V head (e.g. 32 query heads, 8 KV heads), keeping quality close to MHA with a 4× smaller cache."],
            ["How do sparse and sliding-window attention reduce cost?", "Each token attends to only a fixed set of positions: a local window of w neighbours, plus a few global tokens (Longformer) or random ones (BigBird). Cost becomes O(n·w). Information still travels far through depth, since each layer extends the reach by w."]
          ]
        },
        {
          id: "kv-cache", t: "KV cache & inference", level: "adv",
          tldr: "Store past keys and values so each new token only computes its own Q, K, V.",
          points: [
            "Autoregressive generation runs one forward pass per new token. Without caching, step t recomputes K and V for all t previous tokens: O(n²) total projections, O(n³) attention.",
            "With a **KV cache**, each layer appends the new token's K and V to a buffer; the new query attends over the cached keys. Each step is O(n) attention.",
            "Two phases: **prefill** processes the whole prompt in parallel (compute-bound) and fills the cache; **decode** generates one token at a time (memory-bandwidth-bound).",
            "Size = `2 × layers × kv_heads × head_dim × seq_len × batch × bytes`. It often exceeds the weights for long contexts or big batches.",
            "Shrink it with **GQA/MQA**, **quantised KV** (FP8/INT8), sliding windows, and **PagedAttention** (vLLM), which stores the cache in fixed-size blocks to avoid fragmentation and share prompt prefixes.",
            "Serving engines (vLLM, TGI, TensorRT-LLM) add **continuous batching** and **prefix caching**; **speculative decoding** uses a small draft model to propose tokens the big model verifies in one pass."
          ],
          code: {
            title: "KV cache size: MHA vs GQA",
            src: `def kv_cache_bytes(layers, kv_heads, head_dim, tokens, batch=1, bytes_per=2):
    return 2 * layers * kv_heads * head_dim * tokens * batch * bytes_per

# Llama-2-7B style: 32 layers, 32 KV heads (MHA), head_dim 128, fp16
per_tok = kv_cache_bytes(32, 32, 128, 1)
print("MHA per token:", per_tok / 2**20, "MiB")
print("MHA 4k ctx:   ", kv_cache_bytes(32, 32, 128, 4096) / 2**30, "GiB")

# Llama-3-8B style: 32 layers, 8 KV heads (GQA), head_dim 128, fp16
print("GQA per token:", kv_cache_bytes(32, 8, 128, 1) / 2**20, "MiB")
print("GQA 8k ctx x 16 batch:", kv_cache_bytes(32, 8, 128, 8192, batch=16) / 2**30, "GiB")`,
            out: `MHA per token: 0.5 MiB
MHA 4k ctx:    2.0 GiB
GQA per token: 0.125 MiB
GQA 8k ctx x 16 batch: 16.0 GiB`
          },
          hood: {
            impl: "At each decode step only the newest token is projected; its K and V are appended to the per-layer cache and its Q attends over everything cached.",
            diagram: `prefill:  "The cat sat"  → one parallel pass → cache K,V for 3 tokens

decode step t (per layer):
  new token x_t ──► W_Q ─► q_t ─────────────┐
               ├──► W_K ─► k_t ──append──┐  │
               └──► W_V ─► v_t ──append─┐│  │
                                        ▼▼  ▼
  ┌──────────────────────────────┐   softmax(q_t·Kᵀ/√d)·V
  │ K cache [k_1 k_2 … k_t]      │──────────► z_t → next layer
  │ V cache [v_1 v_2 … v_t]      │
  └──────────────────────────────┘
  cost per step: O(t·d) instead of re-running all t tokens`,
            points: [
              "Decode speed is limited by reading weights and the KV cache from memory each step, which is why batching many requests raises throughput.",
              "Time-to-first-token is dominated by prefill; tokens-per-second by decode.",
              "RoPE is applied before caching K, so cached keys already contain their positions."
            ]
          },
          tips: [
            "The cache only works because of the **causal mask**: past tokens never change when new tokens arrive. Encoder-only models (BERT) do not use a KV cache.",
            "In Hugging Face `generate()`, caching is on by default (`use_cache=True`)."
          ],
          qa: [
            ["What is the **KV cache** and why does it help?", "During generation, the keys and values of past tokens never change because of the causal mask. So we store them per layer and, at each step, compute Q/K/V only for the new token, append its K/V, and attend over the cache. That turns repeated full recomputation into an O(n) step per token."],
            ["How do you estimate KV cache memory?", "`2 (K and V) × layers × kv_heads × head_dim × tokens × batch × bytes per value`. For a Llama-2-7B-like model in fp16 that is 0.5 MiB per token, so a 4K context is 2 GiB per sequence. That is why GQA, KV quantisation and paged memory matter for serving."],
            ["**Prefill vs decode**: why do they behave differently?", "**Prefill** processes all prompt tokens at once with big matrix multiplies, so it is compute-bound and fast per token. **Decode** produces one token per step and must read all weights and the whole cache each time, so it is memory-bandwidth-bound. Serving systems batch decode steps across many users to use the GPU well."],
            ["How would you cut LLM serving cost and latency?", "Use an engine with **continuous batching** and **PagedAttention** (vLLM, TGI), quantise weights (INT8/INT4, FP8) and the KV cache, prefer GQA models, enable **prefix caching** for shared system prompts, use **speculative decoding**, cap `max_new_tokens`, and route easy requests to a smaller model."]
          ]
        },
        {
          id: "decoding", t: "Decoding strategies: greedy, beam, temperature, top-k, top-p", level: "mid",
          tldr: "How you pick the next token from the model's probability distribution.",
          points: [
            "**Greedy**: always pick the most likely token. Deterministic and fast, but repetitive and can miss better sequences.",
            "**Beam search**: keep the best b partial sequences by total log-probability. Good for translation and summarisation; tends to be bland and repetitive for open-ended text.",
            "**Temperature** divides logits by T before softmax: T < 1 sharpens (more deterministic), T > 1 flattens (more random). T → 0 approaches greedy.",
            "**Top-k**: sample only from the k most likely tokens. **Top-p (nucleus)**: sample from the smallest set whose cumulative probability ≥ p, so the set size adapts to the model's confidence.",
            "**Repetition / frequency penalties** down-weight tokens already generated. **Stop sequences** and `max_new_tokens` bound the output.",
            "Constrained decoding (JSON schema, grammars) masks invalid tokens at each step to guarantee structured output."
          ],
          code: [
            {
              title: "Temperature, top-k and top-p on toy logits",
              src: `import math

vocab = ["cat", "dog", "car", "sky", "the"]
logits = [3.0, 2.5, 1.0, 0.5, 0.1]

def softmax(xs, t=1.0):
    xs = [x / t for x in xs]
    m = max(xs)
    e = [math.exp(x - m) for x in xs]
    return [x / sum(e) for x in e]

for t in (0.5, 1.0, 2.0):
    print(f"T={t}:", [round(p, 3) for p in softmax(logits, t)])

probs = softmax(logits)
ranked = sorted(zip(vocab, probs), key=lambda p: -p[1])
print("top-2:", [w for w, _ in ranked[:2]])

nucleus, total = [], 0.0
for w, p in ranked:
    nucleus.append(w)
    total += p
    if total >= 0.9:
        break
print("top-p 0.9:", nucleus, round(total, 3))`,
              out: `T=0.5: [0.716, 0.264, 0.013, 0.005, 0.002]
T=1.0: [0.532, 0.323, 0.072, 0.044, 0.029]
T=2.0: [0.375, 0.292, 0.138, 0.107, 0.088]
top-2: ['cat', 'dog']
top-p 0.9: ['cat', 'dog', 'car'] 0.927`
            },
            {
              title: "Hugging Face generate() (not run here)",
              src: `from transformers import AutoModelForCausalLM, AutoTokenizer

name = "Qwen/Qwen2.5-0.5B-Instruct"
tok = AutoTokenizer.from_pretrained(name)
model = AutoModelForCausalLM.from_pretrained(name)

messages = [{"role": "user", "content": "Explain attention in one sentence."}]
inputs = tok.apply_chat_template(messages, add_generation_prompt=True,
                                 return_tensors="pt", return_dict=True)

out = model.generate(**inputs, max_new_tokens=60, do_sample=True,
                     temperature=0.7, top_p=0.9)
print(tok.decode(out[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True))`
            }
          ],
          tips: [
            "Temperature 0 in most APIs means greedy, but outputs can still vary slightly because of non-deterministic GPU maths and batching.",
            "Do not stack aggressive top-k and top-p and a high temperature without testing; the interactions are not obvious."
          ],
          qa: [
            ["**Top-k vs top-p** sampling?", "**Top-k** always keeps a fixed number of candidates, which is too many when the model is confident and too few when it is unsure. **Top-p** keeps the smallest set whose probabilities add up to p, so it shrinks to 1–2 tokens when the model is sure and widens when many continuations are plausible."],
            ["What does **temperature** do mathematically?", "It divides the logits by T before softmax. T < 1 exaggerates differences so the top token dominates; T > 1 shrinks differences so the distribution flattens. It does not change the ranking of tokens, only how peaked the distribution is."],
            ["When is **beam search** a bad idea?", "For open-ended generation (chat, stories). Maximising sequence probability favours short, generic and repetitive text. Beam search shines when there is a fairly well-defined correct output, like translation or short summaries."]
          ]
        }
      ]
    },
    {
      g: "Practice: Hugging Face & Evaluation",
      items: [
        {
          id: "huggingface", t: "Hugging Face basics: pipeline, tokenizer, model", level: "basic",
          tldr: "`pipeline()` for one-liners; `AutoTokenizer` + `AutoModel...` for control.",
          points: [
            "`pipeline(task, model=...)` bundles tokenizer, model and post-processing. Tasks include `text-classification`, `token-classification` (`ner`), `question-answering`, `summarization`, `translation`, `text-generation`, `fill-mask`, `feature-extraction`.",
            "`AutoTokenizer.from_pretrained(name)` loads the matching tokenizer (fast Rust version by default). Calling it returns `input_ids`, `attention_mask` and, for BERT, `token_type_ids`.",
            "`AutoModel` gives hidden states; task classes add heads: `AutoModelForSequenceClassification`, `AutoModelForTokenClassification`, `AutoModelForQuestionAnswering`, `AutoModelForCausalLM`, `AutoModelForSeq2SeqLM`.",
            "Use `padding=True, truncation=True, return_tensors=\"pt\"` for batches. Models output **logits**; apply softmax or argmax yourself.",
            "Inference: `model.eval()` and `torch.no_grad()` (or `torch.inference_mode()`). For big models, `device_map=\"auto\"` (needs `accelerate`) spreads weights over available devices.",
            "Fine-tuning: the `Trainer` API, or TRL's `SFTTrainer` for LLMs, plus `peft` for LoRA. Recent Transformers releases (v5) are PyTorch-first."
          ],
          code: [
            {
              title: "pipeline one-liners (not run here)",
              src: `from transformers import pipeline

clf = pipeline("text-classification", model="distilbert-base-uncased-finetuned-sst-2-english")
print(clf("The new release is fantastic!"))
# [{'label': 'POSITIVE', 'score': 0.99...}]

ner = pipeline("ner", model="dslim/bert-base-NER", aggregation_strategy="simple")
print(ner("Ada Lovelace worked with Charles Babbage in London."))

qa = pipeline("question-answering", model="distilbert-base-cased-distilled-squad")
print(qa(question="Who worked with Babbage?",
         context="Ada Lovelace worked with Charles Babbage in London."))

summarise = pipeline("summarization", model="facebook/bart-large-cnn")
print(summarise(long_article, max_length=60, min_length=20))`
            },
            {
              title: "Tokenizer + model by hand (not run here)",
              src: `import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification

name = "distilbert-base-uncased-finetuned-sst-2-english"
tok = AutoTokenizer.from_pretrained(name)
model = AutoModelForSequenceClassification.from_pretrained(name).eval()

batch = tok(["I love it", "Worst purchase ever"],
            padding=True, truncation=True, return_tensors="pt")
print(batch.keys())                           # input_ids, attention_mask
print(tok.convert_ids_to_tokens(batch["input_ids"][0]))
# ['[CLS]', 'i', 'love', 'it', '[SEP]', '[PAD]']

with torch.no_grad():
    logits = model(**batch).logits
probs = logits.softmax(dim=-1)
print([model.config.id2label[i] for i in probs.argmax(dim=-1).tolist()])`
            }
          ],
          tips: [
            "Always load tokenizer and model from the **same checkpoint** name.",
            "The `attention_mask` must be passed to the model when batching padded inputs, or padding tokens will be attended to."
          ],
          qa: [
            ["What does `pipeline()` do under the hood?", "Three steps: **preprocess** (tokenise, pad, convert to tensors), **forward** (run the model), **postprocess** (softmax, map IDs to labels, merge NER sub-tokens, decode generated IDs). It picks a default model for the task if you do not give one, which is fine for demos but you should pin a model in production."],
            ["What is the `attention_mask`?", "A 0/1 tensor the same shape as `input_ids`, with 1 for real tokens and 0 for padding. The model uses it to block attention to pad positions, so padded and unpadded versions of a sentence give the same result."],
            ["`AutoModel` vs `AutoModelForSequenceClassification`?", "`AutoModel` returns the base transformer's hidden states only. The `...For<Task>` classes add a task-specific **head** (e.g. a linear layer on the pooled output) and return logits, and compute the loss if you pass `labels`. Loading a base checkpoint into a task class initialises the head randomly, which is why you get a warning and must fine-tune."]
          ]
        },
        {
          id: "metrics", t: "Evaluation: BLEU, ROUGE, perplexity, F1", level: "mid",
          tldr: "Match the metric to the task, and back automatic scores with human or model-based evaluation.",
          points: [
            "**BLEU** (translation): modified n-gram **precision** for n = 1..4 (counts clipped by the reference), geometric mean, times a **brevity penalty** for short outputs. Corpus-level; use **sacreBLEU** for comparable numbers.",
            "**ROUGE** (summarisation): **recall**-oriented overlap. ROUGE-1/2 = unigram/bigram overlap; **ROUGE-L** = longest common subsequence. Usually reported as F1.",
            "**Perplexity** = `exp(average negative log-likelihood per token)`. Lower is better; 'as confused as choosing among PPL equally likely tokens'. Only comparable between models with the **same tokenizer**.",
            "**F1** = harmonic mean of precision and recall. NER uses **entity-level** F1 (seqeval); extractive QA uses exact match + token-overlap F1; classification uses macro/micro F1 for imbalance.",
            "Overlap metrics miss paraphrases. Embedding-based (**BERTScore**), learned (**COMET** for MT) and **LLM-as-a-judge** scores correlate better with humans.",
            "For LLMs, also use task benchmarks (MMLU, GSM8K, HumanEval) and your **own eval set** from real traffic."
          ],
          table: {
            head: ["Metric", "Measures", "Task", "Weakness"],
            rows: [
              ["BLEU", "n-gram precision + brevity penalty", "Translation", "Misses synonyms; weak per sentence"],
              ["ROUGE-N / L", "n-gram / LCS recall (F1)", "Summarisation", "Rewards copying; no factuality"],
              ["Perplexity", "How well a LM predicts text", "Language modelling", "Depends on tokenizer; not task quality"],
              ["F1 (entity / token)", "Precision–recall balance", "NER, QA, classification", "Needs labelled data"],
              ["BERTScore / COMET", "Semantic similarity", "Generation, MT", "Model-dependent, slower"]
            ]
          },
          code: [
            {
              title: "Perplexity, ROUGE-1 and token F1",
              src: `import math
from collections import Counter

token_probs = [0.5, 0.25, 0.8, 0.1]
nll = -sum(math.log(p) for p in token_probs) / len(token_probs)
print("perplexity:", round(math.exp(nll), 3))

def overlap_f1(pred, ref):
    p, r = pred.split(), ref.split()
    common = sum((Counter(p) & Counter(r)).values())
    if common == 0:
        return 0.0, 0.0, 0.0
    prec, rec = common / len(p), common / len(r)
    return round(prec, 3), round(rec, 3), round(2 * prec * rec / (prec + rec), 3)

ref = "the cat sat on the mat"
print("rouge-1 P/R/F1:", overlap_f1("the cat lay on the mat", ref))
print("short output:  ", overlap_f1("the cat", ref))`,
              out: `perplexity: 3.162
rouge-1 P/R/F1: (0.833, 0.833, 0.833)
short output:   (1.0, 0.333, 0.5)`
            },
            {
              title: "Sentence BLEU-2 with brevity penalty",
              src: `import math
from collections import Counter

def ngrams(ws, n):
    return Counter(tuple(ws[i:i + n]) for i in range(len(ws) - n + 1))

def bleu(cand, ref, max_n=2):
    c, r = cand.split(), ref.split()
    precisions = []
    for n in range(1, max_n + 1):
        cn, rn = ngrams(c, n), ngrams(r, n)
        clipped = sum(min(cnt, rn[g]) for g, cnt in cn.items())
        precisions.append(clipped / max(sum(cn.values()), 1))
    if min(precisions) == 0:
        return 0.0
    bp = 1.0 if len(c) > len(r) else math.exp(1 - len(r) / len(c))
    return round(bp * math.exp(sum(math.log(p) for p in precisions) / max_n), 3)

ref = "the cat is on the mat"
print(bleu("the cat is on the mat", ref))
print(bleu("the cat sat on the mat", ref))
print(bleu("the the the the the the", ref))
print(bleu("the cat", ref))`,
              out: `1.0
0.707
0.0
0.135`
            }
          ],
          tips: [
            "BLEU without clipping would give `the the the ...` a perfect unigram precision; clipping by reference counts is the key detail.",
            "Report which ROUGE variant, tokenisation and stemming you used; small settings change scores noticeably."
          ],
          qa: [
            ["**BLEU vs ROUGE**?", "**BLEU** is precision-focused: how much of the candidate's n-grams appear in the reference, with clipping and a brevity penalty so short outputs cannot cheat. It is the standard for translation. **ROUGE** is recall-focused: how much of the reference is covered by the candidate, plus LCS (ROUGE-L). It is the standard for summarisation."],
            ["What is **perplexity** and what are its limits?", "It is `exp` of the average negative log-likelihood per token, roughly the effective number of choices the model is unsure between. Lower means the model predicts held-out text better. It is only comparable with the same tokenizer and test set, and it does not directly measure helpfulness, factuality or task accuracy."],
            ["How is NER evaluated?", "With **entity-level** precision, recall and F1: a predicted entity counts only if both the span boundaries and the type match exactly. Token-level accuracy is misleading because most tokens are `O`. The `seqeval` library is the usual tool."],
            ["How would you evaluate an LLM-powered summariser before launch?", "Build a test set from real documents, track **ROUGE** or **BERTScore** against reference summaries for regression, but rely more on **faithfulness** checks (human review or an LLM judge with a rubric: no unsupported claims, coverage, length). Add slice analysis (long docs, domains), latency and cost, then A/B test with user feedback."]
          ]
        }
      ]
    }
  ]
});
