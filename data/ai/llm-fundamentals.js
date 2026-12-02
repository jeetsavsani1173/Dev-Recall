/* Dev Recall — LLM Fundamentals interview cheat sheet.
   Sources consulted: OpenAI API docs (quickstart, Responses API, function calling, structured
   outputs, reasoning), Anthropic Claude docs (Messages API, streaming, prompt caching, tool use,
   batches), Hugging Face docs (tokenizers, generation strategies, KV cache), papers (Attention Is
   All You Need, Chinchilla scaling laws, InstructGPT, DPO, Lost in the Middle, speculative
   decoding), and common question lists (roadmap.sh, GitHub LLM interview repos). Written in our
   own words. Every snippet with `out` is executed by tools/check.mjs and must print exactly that
   output. Provider SDK snippets have no `out` because they need network access and API keys. */
DR.register({
  id: "llm-fundamentals",
  module: "ai",
  title: "LLM Fundamentals",
  sub: "Tokens, context, training, sampling, inference, APIs and cost",
  lang: "py",
  intro: "AI engineering interviews start with how LLMs actually work: **next-token prediction**, tokens, the context window, how models are trained and aligned, how sampling and inference work, and why models hallucinate. Then they move to practical questions: choosing a model, using the API (roles, streaming, tool calls, structured output, caching) and estimating cost and latency. Read the 15-minute revision first, run the small Python demos in your head, then switch to **Quiz** mode.",
  quick: [
    "An LLM is a **decoder-only transformer** trained to predict the **next token**. Generation is a loop: predict a distribution, pick a token, append it, repeat.",
    "Models see **tokens**, not characters or words. English averages about **4 characters or 0.75 words per token**. Billing, limits and latency are all counted in tokens.",
    "The **context window** holds input + output tokens together. Attention cost grows with length, and facts in the **middle** of long prompts are recalled worst.",
    "Training stages: **pre-training** (next-token on trillions of tokens) → **SFT** (instruction following) → **preference tuning** (RLHF, RLAIF, DPO) → often **RL on verifiable tasks** for reasoning.",
    "**Chinchilla**: for a fixed compute budget, scale parameters and tokens together, roughly **20 tokens per parameter**. Training compute is about **6 × params × tokens** FLOPs.",
    "Inference has two phases: **prefill** (process the prompt in parallel, compute-bound, sets time-to-first-token) and **decode** (one token at a time, memory-bandwidth-bound).",
    "The **KV cache** stores past keys and values so each new token does not recompute the prompt. It grows linearly with sequence length × batch and often limits concurrency.",
    "Sampling: **greedy** picks the argmax; **temperature** sharpens (<1) or flattens (>1) the distribution; **top-k** keeps k tokens; **top-p** keeps the smallest set whose mass ≥ p.",
    "Speed-ups: **continuous batching**, **speculative decoding** (draft model proposes, big model verifies), **quantization** (int8/int4 weights), FlashAttention, GQA, prompt caching.",
    "**Embedding models** turn text into a vector for search and similarity. **Generation models** produce text. They are different models with different APIs.",
    "**Reasoning models** spend extra **test-time compute** (hidden thinking tokens) before answering. Better on math, code and planning; slower and more expensive.",
    "**Hallucination** = fluent but unsupported output. Causes: the training objective rewards plausible text, knowledge gaps and cut-offs. Mitigate with **grounding (RAG)**, tools, citations, constrained output and evals.",
    "API roles: **system/developer** (rules), **user** (input), **assistant** (model output), plus **tool** results. The model is stateless; you resend history each call (or use a stored-state feature).",
    "**Structured outputs** constrain the reply to a JSON Schema. **Function calling** lets the model ask your code to run a tool. Your code executes it, not the model.",
    "Cost ≈ input tokens × input price + output tokens × output price. Output tokens are usually several times pricier. **Prompt caching** and the **batch API** cut cost a lot.",
    "Open-weight ≠ open source. Check the **licence** (Apache 2.0, MIT or a custom community licence), hosting cost and data control versus a closed API's quality and convenience."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "what-is-llm", t: "What an LLM is: next-token prediction", level: "basic",
          tldr: "A large neural network (a decoder-only transformer) that predicts a probability for every possible next token, used in a loop to generate text.",
          points: [
            "Training objective: given tokens 1..n, predict token n+1. This is **self-supervised**: the labels come from the text itself, so no human labelling is needed for pre-training.",
            "**Autoregressive generation**: predict a distribution, pick a token, append it to the input, repeat until a stop token or `max_tokens`.",
            "Architecture: a stack of **transformer decoder blocks**. Each block has **causal (masked) self-attention**, so a token can only look at earlier tokens, followed by a feed-forward network (MLP).",
            "**Parameters** (weights) store what the model learned. **Tokens** are the units of text it reads and writes. A “70B model” has 70 billion parameters; it might have been trained on 15 trillion tokens.",
            "The model outputs **logits** (one score per vocabulary entry). Softmax turns them into probabilities; a **sampling strategy** picks the token.",
            "Capabilities like translation, coding and summarising **emerge** from next-token prediction at scale plus post-training. There is no separate module for each skill."
          ],
          table: {
            title: "Transformer families",
            head: ["Type", "Attention", "Typical use", "Examples"],
            rows: [
              ["Encoder-only", "Bidirectional", "Classification, embeddings", "BERT, RoBERTa"],
              ["Encoder-decoder", "Bidirectional encoder + causal decoder", "Translation, summarisation", "T5, BART"],
              ["Decoder-only", "Causal (left to right)", "Chat, code, general generation", "GPT, Claude, Llama, Gemini-class LLMs"]
            ]
          },
          tips: [
            "Do not say the model “looks things up”. Without tools it only has what is stored in its weights plus what you put in the prompt.",
            "Most modern chat LLMs are decoder-only. Some large models use **Mixture-of-Experts (MoE)**: many expert MLPs, but only a few are active per token, so total params ≫ active params."
          ],
          qa: [
            ["What is a large language model?", "A **neural network, usually a decoder-only transformer**, trained on a huge text corpus to predict the next token. At inference it runs in a loop: compute a probability for every token in the vocabulary, pick one, append it and repeat.\nPost-training (instruction tuning and preference tuning) turns that raw predictor into a helpful assistant."],
            ["Why decoder-only instead of encoder-decoder?", "**Decoder-only** models use one stack with causal attention, so the same objective (next token) works for every task and every text source. It scales simply, supports the KV cache naturally and handles prompts and outputs in one sequence.\nEncoder-decoder models still do well on fixed input→output tasks like translation, but chat and general generation converged on decoder-only."],
            ["What is self-attention, in one minute?", "Each token makes a **query**, a **key** and a **value** vector. A token's query is compared with every earlier token's key (dot product, scaled, softmax) to get weights, and the output is the weighted sum of values. **Multi-head** attention does this several times in parallel so heads can track different relationships.\nIn a decoder, a **causal mask** hides future tokens."],
            ["What is a Mixture-of-Experts model?", "An **MoE** model replaces each dense MLP with several expert MLPs and a small **router** that sends each token to the top few experts. You get the knowledge capacity of a big model while paying compute only for the **active** parameters per token.\nTrade-offs: all experts must still sit in memory, and routing makes training and serving more complex."]
          ],
          hood: {
            impl: "Tokens become embeddings, flow through N identical decoder blocks, and the last hidden state is projected to logits over the vocabulary.",
            diagram: `  "The cat sat"
       │ tokenizer
       ▼
  [464, 3797, 3332]            token ids
       │ embedding + position info
       ▼
  ┌──────────────────────────────┐
  │ Decoder block  × N layers    │
  │  ┌────────────────────────┐  │
  │  │ masked self-attention  │  │  each token sees only
  │  └───────────┬────────────┘  │  earlier tokens
  │  ┌───────────▼────────────┐  │
  │  │ feed-forward (MLP/MoE) │  │
  │  └───────────┬────────────┘  │
  └──────────────┼───────────────┘
                 ▼
  logits over vocab (~100k+) ─► softmax ─► sample "on"
                 │
                 └─► append "on", run again (autoregressive)`,
            points: [
              "Residual connections and layer norm wrap each sub-layer so very deep stacks train stably.",
              "Position is added with schemes like **RoPE** (rotary embeddings), which also make it easier to extend context length later.",
              "Only the last position's logits are needed to generate the next token, but training uses every position at once (teacher forcing)."
            ]
          }
        },
        {
          id: "tokens", t: "Tokens & tokenisers", level: "basic",
          tldr: "Text is split into sub-word tokens by a tokeniser such as BPE. Token counts drive cost, limits, latency and some odd failures.",
          points: [
            "A **tokeniser** maps text to integer ids from a fixed vocabulary (often 32k–200k entries). Each model family has its own tokeniser, so counts differ between models.",
            "**Byte-Pair Encoding (BPE)** starts from bytes or characters and repeatedly merges the most frequent adjacent pair. Common words become one token; rare words split into pieces. SentencePiece and WordPiece are related schemes.",
            "Rule of thumb for English: **~4 characters ≈ 1 token ≈ 0.75 words**. Code, numbers, non-English languages and emojis usually need **more** tokens per character.",
            "**Why counts matter**: the context limit, the price (per million tokens), the latency (each output token is one decode step) and rate limits are all measured in tokens.",
            "Tokenisation explains classic failures: counting letters in a word, reversing strings and some arithmetic are hard because the model never sees individual characters.",
            "Special tokens mark structure: begin/end of sequence and role markers in the chat template. Never let user input inject them."
          ],
          code: {
            title: "Toy BPE: learn merges from word counts",
            src: `from collections import Counter

# word (as a tuple of symbols) -> how often it appears in the corpus
words = {tuple("lower"): 5, tuple("lowest"): 3, tuple("newer"): 4, tuple("wider"): 2}

def best_pair(words):
    pairs = Counter()
    for w, n in words.items():
        for a, b in zip(w, w[1:]):
            pairs[(a, b)] += n
    return max(pairs.items(), key=lambda kv: (kv[1], kv[0]))

def merge(words, pair):
    out = {}
    for w, n in words.items():
        new, i = [], 0
        while i < len(w):
            if i + 1 < len(w) and (w[i], w[i + 1]) == pair:
                new.append(w[i] + w[i + 1]); i += 2
            else:
                new.append(w[i]); i += 1
        out[tuple(new)] = n
    return out

for step in range(4):
    pair, count = best_pair(words)
    words = merge(words, pair)
    print(f"merge {step + 1}: {pair[0]}+{pair[1]} (seen {count}x)")
print([" ".join(w) for w in words])`,
            out: `merge 1: w+e (seen 12x)
merge 2: we+r (seen 9x)
merge 3: l+o (seen 8x)
merge 4: lo+wer (seen 5x)
['lower', 'lo we s t', 'n e wer', 'w i d e r']`
          },
          tips: [
            "Count tokens with the model's own tokeniser (for example `tiktoken` for OpenAI models, or the provider's token-counting endpoint). Character estimates are only for rough budgeting.",
            "The same text can cost noticeably more tokens in Hindi, Japanese or code than in English. Budget per language.",
            "Leading spaces are usually part of a token (`\" cat\"` ≠ `\"cat\"`), which matters for logit bias and stop sequences."
          ],
          qa: [
            ["What is a token and why not just use words or characters?", "A **token** is a sub-word unit from the model's vocabulary. Words would need a huge vocabulary and still fail on new words; characters make sequences very long and attention cost grows with length.\n**Sub-word tokenisation** (BPE) is the middle ground: common words are one token, rare words are a few pieces, and any byte sequence can still be encoded."],
            ["How does BPE work?", "Start with every word split into bytes or characters. Count all adjacent pairs across the corpus, **merge the most frequent pair** into a new symbol, and repeat until the vocabulary reaches the target size. At encode time, apply the learned merges in order.\nByte-level BPE guarantees there is never an unknown token."],
            ["Why can an LLM fail to count the r's in “strawberry”?", "It does not see letters. The word arrives as one or a few **tokens**, so the spelling is not directly visible; the model has to have memorised it. Reasoning models or a tool (run code) fix this reliably."],
            ["Why do token counts matter in production?", "They set **cost** (priced per input and output token), **latency** (each output token is a decode step), whether the request **fits the context window**, and how fast you hit **rate limits** (tokens per minute). Long system prompts are paid on every call unless cached."]
          ]
        },
        {
          id: "context-window", t: "Context window & long context", level: "basic",
          tldr: "The context window is the maximum tokens (prompt + output) per call. Bigger windows help, but cost, latency and recall in the middle get worse.",
          points: [
            "The window counts **input and output together**. If the prompt is 120k of a 128k window, you have at most ~8k for the answer (and `max_tokens` may be capped lower).",
            "The model has **no memory between calls**. Chat “memory” is the app resending earlier messages, summarising them or retrieving them.",
            "Long context is expensive: attention compute grows roughly **quadratically** with length in prefill, and the **KV cache** grows linearly, so time-to-first-token and memory rise.",
            "**Lost in the middle**: models recall facts at the start and end of a long prompt better than facts buried in the middle. Put key instructions and the question at the edges.",
            "Strategies when content does not fit: truncate oldest turns, **summarise** history, **retrieve** only relevant chunks (RAG), or map-reduce over chunks.",
            "Long-context vs RAG: long context is simpler and good for one big document; RAG is cheaper, scales to millions of documents and gives citations."
          ],
          table: {
            title: "Fitting more than the window",
            head: ["Technique", "Good for", "Cost"],
            rows: [
              ["Sliding window / drop oldest", "Chat history", "Loses early facts"],
              ["Running summary", "Long conversations", "Extra call; summary may drop details"],
              ["RAG (retrieve top-k chunks)", "Large knowledge bases", "Retrieval quality limits answers"],
              ["Map-reduce over chunks", "Summarising huge docs", "Many calls; slower"],
              ["Just use a long-context model", "One large document", "Higher price and latency per call"]
            ]
          },
          code: {
            title: "Keep the newest turns that fit a token budget",
            src: `import math

def approx_tokens(text):
    return math.ceil(len(text) / 4)      # ~4 chars per English token

def fit_history(system, history, budget, reserve_for_output):
    limit = budget - reserve_for_output - approx_tokens(system)
    kept, used = [], 0
    for msg in reversed(history):        # newest first
        cost = approx_tokens(msg["content"]) + 4   # +4 for role/format overhead
        if used + cost > limit:
            break
        kept.append(msg)
        used += cost
    return [{"role": "system", "content": system}] + kept[::-1], used

system = "You are a helpful support bot."
history = [{"role": "user" if i % 2 == 0 else "assistant",
            "content": f"message {i} " + "x" * 120} for i in range(10)]

msgs, used = fit_history(system, history, budget=300, reserve_for_output=100)
print("kept", len(msgs) - 1, "of", len(history), "turns; tokens used:", used)
print("oldest kept:", msgs[1]["content"][:9])`,
            out: `kept 5 of 10 turns; tokens used: 185
oldest kept: message 5`
          },
          tips: [
            "Always reserve room for the output. A prompt that exactly fills the window leaves no space for the answer.",
            "After truncation the history above starts with an assistant turn. Many apps drop whole user/assistant pairs so the conversation stays well-formed.",
            "A large advertised window is not the same as reliable use of all of it. Test recall on your own data (needle-in-a-haystack style)."
          ],
          qa: [
            ["What is the context window?", "The **maximum number of tokens** the model can attend to in one call, counting the system prompt, history, retrieved documents, tool results **and** the generated output. Anything outside it simply does not exist for the model."],
            ["What is the “lost in the middle” problem?", "Research (Liu et al., 2023) showed accuracy is highest when the relevant fact is at the **start or end** of a long context and drops when it is in the **middle**. Mitigations: put instructions and the question at the end, rank retrieved chunks so the best are at the edges, and send fewer, more relevant chunks."],
            ["Long-context model or RAG?", "Use **long context** for a single big artefact you need to reason over as a whole (a contract, a codebase slice) and when volume is low. Use **RAG** when the corpus is large or changing, you need citations, or cost and latency matter. Many systems combine them: retrieve generously, then let a long-context model read the top results."],
            ["How does a chatbot “remember” earlier messages?", "It doesn't, inside the model. The **application resends** the conversation (or a summary of it) on every call. Long-term memory is usually facts stored in a database or vector store and retrieved into the prompt when relevant."]
          ]
        },
        {
          id: "model-types", t: "Embeddings, generation & multimodal models", level: "basic",
          tldr: "Embedding models map text to vectors for search; generation models write text; multimodal models take (and sometimes produce) images, audio or video too.",
          points: [
            "An **embedding** is a fixed-length vector (for example 768–3072 numbers) where similar meanings are close. Compare with **cosine similarity** or dot product.",
            "**Embedding models** are usually encoder-style and output one vector per input. They power semantic search, RAG retrieval, clustering, deduplication and recommendations.",
            "**Generation models** output tokens. Their internal hidden states are vectors too, but you call a separate embeddings endpoint for retrieval.",
            "Embeddings from different models live in **different spaces**. Changing the embedding model means **re-embedding** the whole corpus.",
            "**Multimodal** models accept images, audio, PDFs or video as input (and some output images or speech). Images are converted to **patch tokens** by a vision encoder, so they also consume context and cost.",
            "Other specialised models: **rerankers** (cross-encoders that score query+document pairs), speech-to-text, text-to-speech, image generation (diffusion)."
          ],
          table: {
            head: ["", "Embedding model", "Generation (chat) model"],
            rows: [
              ["Output", "One vector per input", "A sequence of tokens"],
              ["Typical use", "Search, RAG retrieval, clustering", "Answering, writing, coding, tool use"],
              ["Cost", "Very cheap per token", "Higher, output tokens cost most"],
              ["Deterministic?", "Yes, same input → same vector", "Depends on sampling settings"],
              ["Swap model", "Must re-embed corpus", "Just change the model id"]
            ]
          },
          tips: [
            "Normalise vectors if you use dot product, or just use cosine similarity.",
            "Image inputs are not free. A large high-resolution image can cost as many tokens as several pages of text."
          ],
          qa: [
            ["Difference between an embedding model and a generative LLM?", "An **embedding model** compresses input into a single vector that captures meaning, for similarity search. A **generative model** predicts tokens to produce new text.\nIn RAG you use both: embeddings to **find** relevant chunks, the LLM to **write** the answer from them."],
            ["How do multimodal LLMs handle images?", "A **vision encoder** (often a ViT) splits the image into patches and turns them into vectors. A projection layer maps those into the LLM's token embedding space, so the image becomes a sequence of **image tokens** that the transformer attends to like text.\nThat is why image size affects cost and context usage."],
            ["What is a reranker and when do you need one?", "A **reranker** (cross-encoder) reads the query and a candidate document **together** and outputs a relevance score. It is slower than vector search but more accurate, so you retrieve ~50 candidates by embeddings and rerank to the best ~5 before sending them to the LLM."]
          ]
        }
      ]
    },
    {
      g: "Training",
      items: [
        {
          id: "training-stages", t: "Training stages: pre-training → SFT → preference tuning", level: "mid",
          tldr: "Pre-training builds knowledge from raw text, SFT teaches the assistant format, preference tuning shapes helpfulness and safety, and RL can add reasoning.",
          points: [
            "**Pre-training**: next-token prediction on trillions of tokens (web, books, code, papers). Costs most of the compute. Produces a **base model** that continues text but does not reliably follow instructions.",
            "**Supervised fine-tuning (SFT) / instruction tuning**: train on curated prompt→ideal-response pairs and chat transcripts. Teaches format, roles and following instructions.",
            "**Preference tuning**: learn from comparisons (“A is better than B”). Methods: **RLHF** (reward model + PPO), **RLAIF** (AI feedback guided by a written constitution), **DPO** (direct optimisation on preference pairs, no separate reward model).",
            "**Reasoning RL**: reinforcement learning on tasks with **verifiable** answers (math, code with tests) teaches models to produce long chains of thought that end in correct answers.",
            "Extra stages: **mid-training/continued pre-training** on domain or long-context data, **distillation** (a small model learns from a big one), safety training and red-teaming.",
            "Your own options as a user: prompt engineering → RAG → **fine-tuning** (SFT or LoRA on your data) → preference tuning. Go right only when the left fails."
          ],
          table: {
            title: "What each stage gives you",
            head: ["Stage", "Data", "Result"],
            rows: [
              ["Pre-training", "Trillions of raw tokens", "Base model: knowledge + language"],
              ["SFT", "Thousands–millions of curated examples", "Follows instructions, chat format"],
              ["RLHF / RLAIF / DPO", "Preference pairs (human or AI)", "More helpful, honest, harmless"],
              ["Reasoning RL", "Problems with checkable answers", "Longer, more reliable reasoning"],
              ["Your fine-tune (LoRA)", "Hundreds–thousands of your examples", "Your style, format or domain"]
            ]
          },
          tips: [
            "Fine-tuning is mostly for **behaviour and format**, not for adding fresh facts. For knowledge that changes, use RAG.",
            "**LoRA** trains small low-rank adapter matrices instead of all weights; QLoRA does it on a 4-bit quantized base, so fine-tuning fits on one GPU."
          ],
          qa: [
            ["What is the difference between a base model and an instruct/chat model?", "A **base model** is the raw pre-trained predictor: give it “Q: capital of France?” and it may continue with more questions. An **instruct/chat model** has gone through SFT and preference tuning so it answers in the expected format, follows the system prompt and refuses harmful requests."],
            ["What is instruction tuning?", "**Supervised fine-tuning** on many (instruction, good response) examples across tasks. It teaches the model that the text after a user turn should be a helpful answer, which generalises to new instructions it never saw."],
            ["When would you fine-tune instead of prompting or using RAG?", "Fine-tune when you need a **consistent style or output format**, a narrow task done cheaply by a smaller model, or behaviour that long prompts cannot reliably produce. Use **RAG** when the problem is missing or changing **knowledge**. Try prompting first; it is cheapest to change."],
            ["What is knowledge distillation?", "Training a smaller **student** model on outputs (or token probabilities) from a larger **teacher**. The student gets much of the teacher's quality at lower serving cost. Many “mini” and “flash” style models are produced this way."]
          ]
        },
        {
          id: "alignment", t: "Alignment: RLHF, RLAIF, DPO & reasoning RL", level: "adv",
          tldr: "Preference tuning pushes the model toward answers people prefer; RLHF uses a reward model and RL, DPO skips both and trains directly on preference pairs.",
          points: [
            "**RLHF** (InstructGPT recipe): 1) SFT model, 2) humans rank several answers, 3) train a **reward model** on those rankings, 4) optimise the policy with **PPO** to maximise reward with a **KL penalty** that keeps it close to the SFT model.",
            "The KL penalty prevents **reward hacking**: without it the policy finds weird outputs that fool the reward model (overly long, flattering or repetitive answers).",
            "**RLAIF / Constitutional AI**: an AI model, guided by a written set of principles, produces the preference labels. Cheaper and more consistent than all-human labelling.",
            "**DPO** (Direct Preference Optimization) rewrites the RLHF objective as a simple classification-style loss on (prompt, chosen, rejected). No reward model, no sampling loop, more stable. Variants include IPO, KTO and ORPO.",
            "**Reasoning RL** uses **verifiable rewards** (is the math answer right, do the tests pass) with methods like GRPO. Models learn to think longer, check work and backtrack.",
            "Side effects of alignment: **sycophancy** (agreeing with the user), over-refusal, and verbosity. Good evals measure these too."
          ],
          table: {
            head: ["", "RLHF (PPO)", "DPO"],
            rows: [
              ["Reward model", "Yes, trained separately", "No (implicit)"],
              ["Training loop", "Online RL: sample, score, update", "Offline loss on fixed pairs"],
              ["Stability / cost", "Harder to tune, more compute", "Simpler and cheaper"],
              ["Can explore new outputs", "Yes", "Limited to the given pairs"],
              ["Used for", "Frontier assistants, reasoning RL", "Open models, quick alignment passes"]
            ]
          },
          tips: [
            "Say “helpful, honest, harmless” as the common alignment goals, but also mention trade-offs: too much safety tuning causes over-refusal.",
            "Reward models inherit the biases of the people (or AI) who labelled the data, such as preferring longer answers."
          ],
          qa: [
            ["Explain RLHF step by step.", "1) Start with an **SFT** model. 2) For many prompts, sample several answers and have humans **rank** them. 3) Train a **reward model** that predicts the human preference score. 4) Use **PPO** to update the model to maximise reward, minus a **KL penalty** to stay close to the SFT model so it does not drift or exploit the reward model."],
            ["What is DPO and why did it become popular?", "**Direct Preference Optimization** shows that the RLHF objective can be optimised with a simple loss on preference pairs: raise the likelihood of the chosen answer and lower the rejected one, relative to a frozen reference model. No reward model and no RL loop, so it is **simpler, cheaper and more stable**, which made it the default for many open-model fine-tunes."],
            ["What is reward hacking?", "The policy finds outputs that score high on the **reward model** without actually being better, for example longer answers, confident tone or flattering the user. The **KL penalty**, better reward models, and verifiable rewards where possible reduce it."],
            ["How are reasoning models trained differently?", "On top of normal post-training, they get large-scale **reinforcement learning with verifiable rewards**: math with known answers, code with unit tests, logic puzzles. The model is rewarded for a correct final answer, so it learns to produce long internal chains of thought, check itself and try alternatives."]
          ]
        },
        {
          id: "scaling-laws", t: "Scaling laws, parameters vs tokens", level: "adv",
          tldr: "Loss falls predictably as compute, parameters and data grow; Chinchilla showed many models were under-trained and suggested ~20 tokens per parameter.",
          points: [
            "**Scaling laws** (Kaplan et al., 2020): test loss follows a smooth power law in parameters, data and compute. You can predict a big model's loss from small runs.",
            "**Chinchilla** (Hoffmann et al., 2022): for a fixed compute budget, scale parameters and tokens **equally**. Compute-optimal is about **20 training tokens per parameter**. A 70B model trained on 1.4T tokens beat much larger under-trained models.",
            "Training compute ≈ **6 × N × D** FLOPs (N = parameters, D = training tokens). Inference ≈ **2 × N** FLOPs per generated token.",
            "Chinchilla optimises **training** cost only. Because inference cost scales with N, labs now **over-train** small models far beyond 20 tokens/param (trillions of tokens for 8B models) to get cheaper serving.",
            "Newer axes: **data quality** (filtering, synthetic data), **test-time compute** (reasoning) and post-training scale. Pure pre-training scaling shows diminishing returns relative to these.",
            "Parameters drive memory: fp16/bf16 uses **2 bytes per parameter**, int8 1 byte, int4 0.5 bytes (plus KV cache and activations)."
          ],
          code: {
            title: "Chinchilla arithmetic",
            src: `def train_flops(params, tokens):
    return 6 * params * tokens           # ~6 FLOPs per parameter per token

for name, n in (("1B", 1e9), ("8B", 8e9), ("70B", 70e9)):
    d = 20 * n                           # Chinchilla rule of thumb
    print(f"{name:>3}: compute-optimal ~{d / 1e9:,.0f}B tokens, "
          f"{train_flops(n, d):.1e} FLOPs")

# Modern small models are "over-trained" on purpose: cheaper to serve
n, d = 8e9, 15e12
print(f"8B on 15T tokens: {d / n:,.0f} tokens/param, {train_flops(n, d):.1e} FLOPs")`,
            out: ` 1B: compute-optimal ~20B tokens, 1.2e+20 FLOPs
 8B: compute-optimal ~160B tokens, 7.7e+21 FLOPs
70B: compute-optimal ~1,400B tokens, 5.9e+23 FLOPs
8B on 15T tokens: 1,875 tokens/param, 7.2e+23 FLOPs`
          },
          tips: [
            "Do not confuse **parameters** (model size, fixed after training) with **tokens** (training data size, or prompt/output length at inference).",
            "For MoE models quote both **total** and **active** parameters; compute per token follows active, memory follows total."
          ],
          qa: [
            ["What did the Chinchilla paper show?", "That for a **fixed training compute budget**, model size and training tokens should grow **in proportion**, about **20 tokens per parameter**. Earlier large models like GPT-3 had too many parameters for their data. Chinchilla (70B, 1.4T tokens) outperformed bigger models trained on less data with the same compute."],
            ["Why train an 8B model on 15T tokens if Chinchilla says ~160B is optimal?", "Chinchilla minimises **training** cost for a target loss. In production most cost is **inference**, which scales with parameter count. Training a small model much longer keeps improving it, so you pay more once at training time to get a model that is **cheaper and faster to serve** for years."],
            ["Parameters vs tokens: what is the difference?", "**Parameters** are the learned weights: they set memory use and compute per token. **Tokens** are units of text: training tokens measure how much data the model saw; prompt and output tokens measure each request's size, cost and latency."],
            ["How much GPU memory does a 70B model need?", "Weights alone: 70B × 2 bytes ≈ **140 GB in bf16**, ~70 GB in int8, ~35 GB in int4. Add the **KV cache** (grows with context × batch) and overhead. So bf16 serving needs multiple 80 GB GPUs with tensor parallelism; int4 can fit on one."]
          ]
        }
      ]
    },
    {
      g: "Inference & sampling",
      items: [
        {
          id: "sampling", t: "Decoding & sampling: greedy, temperature, top-k, top-p, beam", level: "basic",
          tldr: "Sampling settings decide how a token is picked from the predicted distribution: deterministic and safe, or varied and creative.",
          points: [
            "**Greedy**: always pick the highest-probability token. Deterministic but can be repetitive and miss better overall sequences.",
            "**Temperature** divides logits before softmax. **T < 1** sharpens (more focused), **T > 1** flattens (more random), **T → 0** is greedy.",
            "**Top-k**: keep only the k most likely tokens, renormalise, sample. **Top-p (nucleus)**: keep the smallest set whose cumulative probability ≥ p; adapts to how confident the model is.",
            "**Beam search**: keep the best `b` partial sequences by total log-probability. Good for translation and short exact outputs; rarely used for chat because it is bland and slow.",
            "**Repetition / frequency / presence penalties** lower the scores of tokens already used, to reduce loops. **Stop sequences** and `max_tokens` end generation.",
            "**Seed** plus temperature 0 improves repeatability, but provider APIs do not fully guarantee determinism (batching and floating-point order can change results)."
          ],
          table: {
            title: "Sensible defaults",
            head: ["Task", "Temperature", "Notes"],
            rows: [
              ["Extraction, classification, SQL", "0–0.2", "Want the same answer every time"],
              ["Q&A over documents (RAG)", "0–0.3", "Stay close to the sources"],
              ["General chat, coding help", "0.5–0.8", "Provider defaults are usually fine"],
              ["Brainstorming, creative writing", "0.8–1.2", "Pair with top-p ~0.9–0.95"]
            ]
          },
          code: [
            {
              title: "Temperature reshapes the distribution",
              src: `import math

def softmax(logits, temperature=1.0):
    scaled = [x / temperature for x in logits]
    m = max(scaled)                      # subtract max for numeric stability
    exps = [math.exp(x - m) for x in scaled]
    total = sum(exps)
    return [e / total for e in exps]

tokens = ["Paris", "Lyon", "Nice", "Rome"]
logits = [4.0, 2.0, 1.0, 0.5]

for t in (0.2, 1.0, 2.0):
    probs = softmax(logits, t)
    shown = "  ".join(f"{tok}={p:.2f}" for tok, p in zip(tokens, probs))
    print(f"T={t}: {shown}")

# temperature -> 0 is greedy: always the argmax
print("greedy:", tokens[logits.index(max(logits))])`,
              out: `T=0.2: Paris=1.00  Lyon=0.00  Nice=0.00  Rome=0.00
T=1.0: Paris=0.82  Lyon=0.11  Nice=0.04  Rome=0.02
T=2.0: Paris=0.57  Lyon=0.21  Nice=0.13  Rome=0.10
greedy: Paris`
            },
            {
              title: "Top-k vs top-p filtering",
              src: `import random

probs = {"the": 0.40, "a": 0.25, "this": 0.15, "my": 0.10,
         "our": 0.05, "every": 0.03, "zebra": 0.02}

def top_k(p, k):
    keep = dict(sorted(p.items(), key=lambda kv: -kv[1])[:k])
    total = sum(keep.values())
    return {t: round(v / total, 3) for t, v in keep.items()}

def top_p(p, threshold):
    keep, cum = {}, 0.0
    for t, v in sorted(p.items(), key=lambda kv: -kv[1]):
        keep[t] = v
        cum += v
        if cum >= threshold:             # smallest set whose mass >= p
            break
    total = sum(keep.values())
    return {t: round(v / total, 3) for t, v in keep.items()}

print("top_k=2  ", top_k(probs, 2))
print("top_p=0.9", top_p(probs, 0.9))

random.seed(7)
pool = top_p(probs, 0.9)
picks = random.choices(list(pool), weights=list(pool.values()), k=8)
print("samples  ", " ".join(picks))`,
              out: `top_k=2   {'the': 0.615, 'a': 0.385}
top_p=0.9 {'the': 0.444, 'a': 0.278, 'this': 0.167, 'my': 0.111}
samples   the the a the a the the a`
            },
            {
              title: "Greedy vs beam search",
              src: `import math

# toy next-token probabilities: P(next | previous)
P = {
    "<s>": {"nice": 0.5, "dog": 0.4, "car": 0.1},
    "nice": {"woman": 0.4, "house": 0.3, "guy": 0.3},
    "dog": {"has": 0.9, "runs": 0.1},
    "car": {"is": 1.0},
}

def greedy(steps=2):
    seq, logp = ["<s>"], 0.0
    for _ in range(steps):
        tok, p = max(P[seq[-1]].items(), key=lambda kv: kv[1])
        seq.append(tok); logp += math.log(p)
    return seq[1:], math.exp(logp)

def beam(width=2, steps=2):
    beams = [(["<s>"], 0.0)]
    for _ in range(steps):
        cand = [(s + [t], lp + math.log(p))
                for s, lp in beams for t, p in P.get(s[-1], {}).items()]
        beams = sorted(cand, key=lambda c: -c[1])[:width]
    best, lp = beams[0]
    return best[1:], math.exp(lp)

for name, (seq, p) in (("greedy", greedy()), ("beam=2", beam())):
    print(f"{name}: {' '.join(seq):<12} p={p:.2f}")`,
              out: `greedy: nice woman   p=0.20
beam=2: dog has      p=0.36`
            }
          ],
          tips: [
            "Tune **either** temperature **or** top-p, not both aggressively. Many provider docs recommend changing only one.",
            "Some reasoning models ignore or reject sampling parameters like `temperature`. Check the model's docs before sending them.",
            "Temperature 0 does not remove hallucinations. It only makes the most likely (possibly wrong) answer repeatable."
          ],
          qa: [
            ["What does temperature do?", "It **scales the logits** before softmax: `p = softmax(logits / T)`. Low T makes the top token dominate (focused, repeatable); high T spreads probability to less likely tokens (diverse, riskier). T → 0 becomes **greedy** decoding."],
            ["Difference between top-k and top-p?", "**Top-k** keeps a fixed number of candidates, even when the model is very sure (wasteful) or very unsure (too narrow). **Top-p** keeps the smallest set whose probabilities add up to p, so the candidate pool **adapts**: one or two tokens when confident, many when uncertain. Top-p is the more common default."],
            ["Why isn't beam search used for chatbots?", "Beam search maximises **sequence likelihood**, which favours short, generic, repetitive text, and it costs b times more compute. Open-ended chat benefits from controlled randomness, so sampling with temperature/top-p gives more natural answers. Beam search still suits translation or short constrained outputs."],
            ["How do you reduce repetitive loops in output?", "Use **frequency/presence or repetition penalties**, slightly higher temperature or top-p, **stop sequences**, and a sane `max_tokens`. Also check the prompt: few-shot examples with repeated phrases encourage copying."]
          ]
        },
        {
          id: "prefill-decode", t: "Inference: prefill vs decode, TTFT & throughput", level: "mid",
          tldr: "Prefill processes the whole prompt in parallel and sets time-to-first-token; decode produces one token per step and sets tokens-per-second.",
          points: [
            "**Prefill**: all prompt tokens go through the model in one parallel pass, filling the KV cache. It is **compute-bound** (big matrix multiplies) and sets **time to first token (TTFT)**.",
            "**Decode**: each step generates **one token** per sequence and reads all weights plus the KV cache from memory. It is **memory-bandwidth-bound** and sets **inter-token latency**.",
            "Total latency ≈ **TTFT + output_tokens × time_per_output_token**. Output length usually dominates, so asking for shorter answers is the easiest speed-up.",
            "**Throughput** (tokens/s across all users) and **latency** (per user) trade off: bigger batches raise throughput but each user waits longer per token.",
            "Serving engines like vLLM, TensorRT-LLM, SGLang and llama.cpp implement continuous batching, paged KV cache and quantization.",
            "Streaming does not make generation faster, but it makes **perceived** latency much lower because users read while tokens arrive."
          ],
          table: {
            head: ["", "Prefill", "Decode"],
            rows: [
              ["Tokens per step", "All prompt tokens at once", "1 per sequence"],
              ["Bottleneck", "GPU compute (FLOPs)", "Memory bandwidth"],
              ["Metric it drives", "Time to first token", "Tokens per second"],
              ["Grows with", "Prompt length", "Output length (and context size)"],
              ["Helped by", "Prompt caching, shorter prompts", "Batching, speculative decoding, quantization"]
            ]
          },
          tips: [
            "Report latency as **p50 and p95** TTFT and tokens/s, not just averages.",
            "A huge RAG prompt hurts TTFT; a long answer hurts total time. Fix the right one."
          ],
          qa: [
            ["Why is decoding slower per token than prefill?", "In decode each step produces only **one token**, but must still read **all the model weights** (and the KV cache) from GPU memory. The GPU's arithmetic units sit mostly idle waiting for memory, so it is **memory-bandwidth-bound**. Prefill processes thousands of tokens per weight read, so it uses compute efficiently."],
            ["What are TTFT and TPOT?", "**Time to first token** is how long until the first output token appears; it is dominated by queueing and prefill. **Time per output token** (inter-token latency) is the decode step time. Total latency ≈ TTFT + TPOT × output tokens."],
            ["A chat feature feels slow. How do you diagnose it?", "Measure **TTFT** and **tokens/s** separately. High TTFT → prompt too long, no prompt caching, cold start or queueing; fix with caching, trimming context or a faster region. Slow tokens/s or long totals → too many output tokens or a big model; cap `max_tokens`, ask for concise output, use a smaller/faster model, and **stream** the response."]
          ],
          hood: {
            impl: "One request runs a single parallel prefill pass, then a loop of decode steps that each append one token and one row of K/V per layer.",
            diagram: `  prompt: 2,000 tokens                     output: 300 tokens
  ┌───────────────────────────┐   ┌────┐┌────┐┌────┐     ┌────┐
  │ PREFILL (one big pass)    │──►│ t1 ││ t2 ││ t3 │ ... │t300│
  │ all 2,000 tokens parallel │   └────┘└────┘└────┘     └────┘
  │ fills KV cache            │    DECODE: one step per token,
  └───────────────────────────┘    reads weights + KV each step
  ◄──────── TTFT ────────────►◄──── 300 × time-per-token ─────►

  compute-bound (matmuls)          memory-bandwidth-bound`,
            points: [
              "Continuous batching lets new requests' prefill and running requests' decode share the GPU step by step.",
              "Some engines use **chunked prefill** so a long prompt does not stall everyone else's decode.",
              "Disaggregated serving runs prefill and decode on separate GPU pools because their bottlenecks differ."
            ]
          }
        },
        {
          id: "kv-cache", t: "KV cache & attention memory", level: "adv",
          tldr: "The KV cache stores each layer's keys and values for past tokens so decode only computes the new token; its size often limits context length and batch size.",
          points: [
            "Without a cache, generating token n would recompute attention inputs for all n−1 previous tokens: O(n²) work for a full answer. With it, each step only computes K/V for **one new token**.",
            "Size = **2 (K and V) × layers × KV heads × head_dim × sequence length × batch × bytes per value**.",
            "**GQA (grouped-query attention)** shares each K/V head across several query heads, cutting the cache by 4–8×. **MQA** shares one K/V head across all. Most modern open models use GQA.",
            "**PagedAttention** (vLLM) stores the cache in fixed-size blocks like OS virtual memory, so little memory is wasted and sequences with a shared prefix can share blocks.",
            "**Prompt caching** at the provider level keeps the KV cache of a common prefix (system prompt, tools, documents) so the next request skips that prefill. That is why it cuts both latency and price.",
            "Other tricks: KV cache quantization (fp8/int8), sliding-window attention, and evicting less important tokens."
          ],
          code: {
            title: "KV cache size for an 8B-class model",
            src: `def kv_cache_bytes(layers, kv_heads, head_dim, seq_len, batch=1, bytes_per=2):
    # 2 = one K and one V vector per layer, per KV head, per token
    return 2 * layers * kv_heads * head_dim * seq_len * batch * bytes_per

GiB = 1024 ** 3
# 8B-class model: 32 layers, 32 query heads, head_dim 128, fp16
per_token_mha = kv_cache_bytes(32, 32, 128, 1)
per_token_gqa = kv_cache_bytes(32, 8, 128, 1)       # GQA: 8 KV heads
print(f"per token: MHA {per_token_mha // 1024} KiB, GQA {per_token_gqa // 1024} KiB")

for seq, batch in ((8_192, 1), (128_000, 1), (8_192, 32)):
    gb = kv_cache_bytes(32, 8, 128, seq, batch) / GiB
    print(f"seq={seq:>7,} batch={batch:>2}: {gb:6.2f} GiB")

weights = 8e9 * 2 / GiB                              # 8B params in fp16
print(f"weights fp16: {weights:.1f} GiB, int4: {weights / 4:.1f} GiB")`,
            out: `per token: MHA 512 KiB, GQA 128 KiB
seq=  8,192 batch= 1:   1.00 GiB
seq=128,000 batch= 1:  15.62 GiB
seq=  8,192 batch=32:  32.00 GiB
weights fp16: 14.9 GiB, int4: 3.7 GiB`
          },
          tips: [
            "At long context the KV cache can be **bigger than the weights**. Quantizing weights alone does not fix that.",
            "The KV cache is per request (except shared prefixes). More concurrent users means proportionally more cache memory."
          ],
          qa: [
            ["What is the KV cache and why does it matter?", "During decode, every new token attends to all previous tokens' **keys and values**. The **KV cache** keeps those tensors from earlier steps so they are not recomputed. It turns generation from quadratic recomputation into one new K/V per step, but it costs GPU memory that grows with **context length × batch size**, which caps concurrency and max context."],
            ["How does grouped-query attention help?", "**GQA** lets several query heads share one key/value head. Quality stays close to full multi-head attention, but the KV cache shrinks by the group factor (for example 32 query heads with 8 KV heads → **4× smaller**). That allows longer contexts and bigger batches on the same GPU."],
            ["How does provider prompt caching relate to the KV cache?", "When many requests start with the **same prefix**, the provider keeps the computed KV cache for that prefix. The next request with an identical prefix skips that part of prefill, so it is faster and cached input tokens are billed at a big discount. It only works for an **exact prefix match**, so put static content first and variable content last."]
          ],
          hood: {
            impl: "Each layer appends one key row and one value row per new token; attention for the new token reads the whole cache.",
            diagram: `  layer L cache (one sequence)          new token t
  ┌─────────────────────────────┐       ┌──────────┐
  │ K: k1 k2 k3 ... k(t-1)      │◄──────│ q_t k_t  │
  │ V: v1 v2 v3 ... v(t-1)      │       │ v_t      │
  └─────────────────────────────┘       └────┬─────┘
       │ append k_t, v_t                      │
       ▼                                      ▼
  scores = softmax(q_t · [k1..kt] / √d)  ──► out = Σ score_i × v_i

  memory ∝ layers × kv_heads × head_dim × tokens × batch`,
            points: [
              "Only K and V are cached; the query is needed just for the current token.",
              "PagedAttention splits each sequence's cache into blocks (e.g. 16 tokens) tracked by a block table.",
              "Prefix sharing lets many requests with the same system prompt point to the same physical blocks."
            ]
          }
        },
        {
          id: "serving-optimisations", t: "Serving speed-ups: batching, speculative decoding, quantization", level: "adv",
          tldr: "Most inference optimisations either keep the GPU busier (batching), do fewer slow steps (speculative decoding) or move fewer bytes (quantization, GQA, FlashAttention).",
          points: [
            "**Continuous (in-flight) batching**: requests join and leave the batch at every decode step instead of waiting for the whole batch to finish. Large throughput gains over static batching.",
            "**Speculative decoding**: a small **draft** model (or extra heads like Medusa/EAGLE) proposes several tokens; the big model **verifies them in one parallel pass** and accepts the longest matching prefix. Output distribution is unchanged; speed-up depends on the acceptance rate.",
            "**Quantization**: store weights in int8/fp8 or int4 (GPTQ, AWQ, GGUF formats) instead of bf16. Less memory and bandwidth, so faster decode; small quality loss, larger at 4-bit and below.",
            "**FlashAttention**: computes attention in tiles inside fast on-chip memory, never writing the full attention matrix. Same result, much less memory traffic.",
            "**Parallelism** for big models: **tensor parallel** (split each layer across GPUs), **pipeline parallel** (split layers), **expert parallel** for MoE.",
            "Product-level speed-ups: smaller model, shorter prompts and outputs, prompt caching, streaming, and routing easy requests to cheap models."
          ],
          table: {
            title: "Which knob fixes what",
            head: ["Technique", "Improves", "Cost / risk"],
            rows: [
              ["Continuous batching", "Throughput", "Slightly higher per-user latency under load"],
              ["Speculative decoding", "Per-user tokens/s", "Extra draft compute; gains drop if drafts are rejected"],
              ["Quantization (int8/int4)", "Memory, decode speed", "Some quality loss, task-dependent"],
              ["FlashAttention", "Long-context speed, memory", "None for quality"],
              ["Prompt caching", "TTFT and input cost", "Needs a stable prefix"],
              ["Distilled/smaller model", "Everything", "Lower quality on hard tasks"]
            ]
          },
          tips: [
            "Always re-run your evals after quantizing. Averages can hide drops on math, code or non-English inputs.",
            "Speculative decoding helps most on predictable text (code, structured output) where the draft is often right."
          ],
          qa: [
            ["How does speculative decoding work and why is it lossless?", "A cheap **draft model** guesses the next k tokens. The large **target model** scores all k positions in **one forward pass** (like prefill). Tokens are accepted left to right using a rejection-sampling rule; at the first rejection the target's own sample is used. The rule guarantees the final output follows the **target model's distribution**, so quality is unchanged while several tokens can be produced per big-model pass."],
            ["What is quantization and what are the trade-offs?", "Representing weights (and sometimes activations or the KV cache) with **fewer bits**, for example int8 or int4 instead of 16-bit floats. A 4-bit model needs about **a quarter of the memory** and decodes faster because decode is bandwidth-bound. The cost is some accuracy loss, which grows at very low bit-widths and on sensitive tasks."],
            ["What is continuous batching?", "Instead of running a fixed batch until **every** sequence finishes, the scheduler adds new requests and removes finished ones **at each decode step**. The GPU stays full, short requests are not stuck behind long ones, and throughput rises severalfold. vLLM, TensorRT-LLM and SGLang all do it."],
            ["You must serve a 70B model at low cost. What do you try?", "First ask if a **smaller or distilled model** passes the evals. If not: **quantize** (fp8 or int4 AWQ/GPTQ), use an engine with **continuous batching and paged KV cache**, enable **prefix caching** for shared system prompts, add **speculative decoding** for latency, cap `max_tokens`, and right-size tensor parallelism to the GPU memory you actually need."]
          ],
          hood: {
            impl: "Draft proposes k tokens cheaply; the target verifies all k in one pass and keeps the agreed prefix plus one corrected token.",
            diagram: `  context: "The capital of France"
  ┌──────────────┐  guesses k=4     ┌───────────────────────────┐
  │ draft (1B)   │─► is Paris . The │ target (70B) checks all 4 │
  └──────────────┘                  │ positions in ONE pass     │
                                    └─────────────┬─────────────┘
                                                  ▼
      accept: "is" ok, "Paris" ok, "." ok, "The" rejected
      output += "is Paris ." + target's own token "It"
      → 4 tokens for roughly 1 big-model step`,
            points: [
              "If the draft is often wrong you pay extra compute for little gain, so the draft must match the target's style.",
              "Self-speculative variants (Medusa, EAGLE, n-gram lookup) avoid a separate draft model."
            ]
          }
        }
      ]
    },
    {
      g: "Capabilities, limits & safety",
      items: [
        {
          id: "reasoning-models", t: "Reasoning models & test-time compute", level: "adv",
          tldr: "Reasoning models think in hidden tokens before answering, trading latency and cost for accuracy on hard multi-step problems.",
          points: [
            "**Test-time compute**: spend more computation at inference instead of (or in addition to) a bigger model. Forms: long chain of thought, self-consistency (sample many, vote), search over candidates, verifiers.",
            "Reasoning models are trained with **RL on verifiable tasks** to produce long internal reasoning, check work and backtrack, then give a final answer.",
            "APIs expose a **reasoning effort** or **thinking budget** setting. Reasoning tokens are **billed as output tokens** and use the context window even when they are hidden or summarised.",
            "They shine on math, competitive coding, complex debugging, planning and agentic tool use. For simple lookups, chat or extraction they mostly add **latency and cost**.",
            "Prompting changes: give the goal, constraints and success criteria; skip step-by-step micro-instructions and “think step by step”, which the model already does.",
            "Open reasoning models (for example DeepSeek-R1) showed that RL with simple verifiable rewards can produce strong reasoning behaviour."
          ],
          table: {
            head: ["", "Standard chat model", "Reasoning model"],
            rows: [
              ["Latency", "Low; starts answering quickly", "Higher; thinks first"],
              ["Cost per task", "Lower", "Higher (hidden reasoning tokens)"],
              ["Best at", "Chat, writing, extraction, simple tools", "Math, code, planning, multi-step agents"],
              ["Prompt style", "Can benefit from explicit CoT prompting", "Give goals; it plans itself"],
              ["Sampling params", "Usually adjustable", "Often fixed or limited"]
            ]
          },
          code: {
            title: "Setting reasoning effort (OpenAI Responses API)",
            src: `from openai import OpenAI

client = OpenAI()                         # reads OPENAI_API_KEY

resp = client.responses.create(
    model="gpt-6.2-astra",                # use a current reasoning model id
    reasoning={"effort": "high"},         # more thinking = better + slower
    input="A train leaves at 09:40 and arrives at 13:05. How long is the trip?",
)
print(resp.output_text)
print(resp.usage.output_tokens)           # includes billed reasoning tokens`
          },
          tips: [
            "Budget `max_output_tokens` generously for reasoning models; if reasoning uses it all, you may get an empty or incomplete answer.",
            "Use a router: a cheap fast model for easy requests, a reasoning model only when the task needs it."
          ],
          qa: [
            ["What is test-time compute scaling?", "Improving answers by spending **more computation at inference** rather than training a larger model: longer chains of thought, sampling several answers and voting (**self-consistency**), or generating candidates and checking them with a verifier. Accuracy on hard tasks rises with the thinking budget, up to a point."],
            ["When would you not use a reasoning model?", "For **latency-sensitive or simple** tasks: autocomplete, classification, extraction, short chat replies, high-volume pipelines. The extra thinking tokens add cost and seconds without improving easy answers. Use them where multi-step reasoning or planning is the bottleneck."],
            ["Are reasoning tokens free if I cannot see them?", "No. Hidden reasoning tokens are **billed as output tokens** and count toward the context and output limits. Check the usage object (it usually reports reasoning tokens separately) and set an effort level or budget."],
            ["Chain-of-thought prompting vs reasoning models?", "**CoT prompting** asks a normal model to write its steps in the visible answer, which helps but is limited by what SFT taught it. **Reasoning models** were trained with RL to think, check and backtrack internally, so they reason longer and more reliably without being asked, and the reasoning is often hidden or summarised."]
          ]
        },
        {
          id: "hallucinations", t: "Hallucinations & grounding", level: "mid",
          tldr: "LLMs produce plausible text, not verified facts; grounding answers in retrieved sources and tools is the main mitigation.",
          points: [
            "**Hallucination**: output that is fluent and confident but false or not supported by the given sources (made-up citations, APIs, numbers, quotes).",
            "Causes: the objective rewards **plausible continuations**, not truth; gaps and errors in training data; **knowledge cut-off**; ambiguous prompts; long or noisy context; and evaluation that rewards guessing over saying “I don't know”.",
            "**Grounding** means tying the answer to trusted context: RAG over your documents, web search, database or API tools, and asking the model to answer **only from the provided sources** and cite them.",
            "Other mitigations: lower temperature for factual tasks, **structured outputs**, allowing an explicit “not found” answer, self-checks or a second verifier model, and human review for high-stakes use.",
            "Measure it: groundedness/faithfulness evals (is each claim supported by the context?), citation accuracy, and golden Q&A sets.",
            "Two types: **intrinsic** (contradicts the given context) and **extrinsic** (adds claims not in the context that may or may not be true)."
          ],
          table: {
            title: "Mitigation ladder",
            head: ["Mitigation", "What it fixes", "Limit"],
            rows: [
              ["Clear prompt + allow “I don't know”", "Guessing on missing info", "Model may still guess"],
              ["RAG with citations", "Stale or missing knowledge", "Bad retrieval → bad answer"],
              ["Tools (search, DB, calculator)", "Facts, math, live data", "Tool errors, more latency"],
              ["Structured output + validation", "Invalid formats, missing fields", "Valid JSON can still be wrong"],
              ["Verifier / evals / human review", "Unsupported claims", "Cost and time"]
            ]
          },
          tips: [
            "RAG reduces hallucination but does not remove it. The model can still ignore or misread the retrieved text.",
            "Never trust model-generated URLs, package names or legal/medical citations without checking. Attackers register hallucinated package names."
          ],
          qa: [
            ["Why do LLMs hallucinate?", "Because they are trained to produce **likely text**, not to check truth. When knowledge is missing, outdated or ambiguous, the most probable continuation can still be a confident made-up fact. Training and evaluation that reward a guess over “I don't know” make it worse, and noisy or very long context adds errors."],
            ["How would you reduce hallucinations in a customer-support bot?", "**Ground** it: retrieve from the help-centre and account data (RAG + tools), instruct it to answer **only from sources** and cite them, and let it say “I don't know” and hand off to a human. Use low temperature, structured outputs for actions, guardrails on topics, and run **faithfulness evals** plus monitoring of real conversations."],
            ["What does “grounding” mean?", "Making the model's answer depend on **specific, trusted information supplied at runtime** (documents, search results, database rows, tool outputs) instead of only its training memory, ideally with **citations** so the answer can be checked."],
            ["Does temperature 0 stop hallucinations?", "No. It makes output **more deterministic**, so you get the single most likely answer every time, but if that answer is wrong it is consistently wrong. Grounding and verification are what reduce hallucinations."]
          ],
          hood: {
            impl: "A grounded answer is built from retrieved or tool-fetched facts placed into the prompt, with the model told to cite and to refuse when evidence is missing.",
            diagram: `  user question
       │
       ▼
  ┌──────────────┐   top-k chunks   ┌────────────────────────────┐
  │ retriever /  │─────────────────►│ prompt = rules + sources + │
  │ tools (DB,   │                  │ question ("answer only     │
  │ search, API) │                  │ from sources, cite [n]")   │
  └──────────────┘                  └─────────────┬──────────────┘
                                                  ▼
                                           ┌─────────────┐
                                           │     LLM     │
                                           └──────┬──────┘
                       ┌──────────────────────────┴───┐
                       ▼                              ▼
              answer + citations [1][3]     "Not in sources" → human`,
            points: [
              "Retrieval quality is the ceiling: if the right chunk is not retrieved, the model cannot ground on it.",
              "A verifier step can check each claim against the cited chunk before showing the answer."
            ]
          }
        },
        {
          id: "safety-limits", t: "Safety, alignment basics & limitations", level: "mid",
          tldr: "Models are aligned to be helpful and harmless, but they can still be manipulated, biased, wrong or out of date, so apps need their own guardrails.",
          points: [
            "**Prompt injection**: instructions hidden in user input or retrieved content (web pages, emails, PDFs) try to override your system prompt. **Jailbreaks** try to bypass safety training.",
            "Defences: treat all model input and output as **untrusted**, least-privilege tools, human confirmation for risky actions, input/output filters or classifier guardrails, and separating data from instructions.",
            "Other risks: **data leakage** (secrets or PII in prompts, logs or outputs), **bias**, toxic output, over-reliance, and copyright concerns.",
            "Core limitations: **knowledge cut-off**, no real-time data without tools, weak exact arithmetic and character-level tasks, **non-determinism**, context limits, sycophancy and sensitivity to prompt wording.",
            "Governance: evaluate before shipping, red-team, log and monitor, keep a human in the loop for high-impact decisions, and follow regulations such as the EU AI Act where they apply.",
            "OWASP publishes a **Top 10 for LLM applications** (prompt injection, sensitive information disclosure, excessive agency, and so on), a good checklist to mention."
          ],
          table: {
            head: ["Limitation", "Symptom", "Workaround"],
            rows: [
              ["Knowledge cut-off", "Outdated answers", "RAG, web search tool"],
              ["Arithmetic / counting", "Small numeric errors", "Code execution or calculator tool"],
              ["Non-determinism", "Different answers to same prompt", "Low temperature, structured output, evals"],
              ["Prompt sensitivity", "Small wording change, big effect", "Prompt tests and versioning"],
              ["Sycophancy", "Agrees with wrong user claims", "Instruct to challenge; evaluate for it"]
            ]
          },
          tips: [
            "A system prompt is **not** a security boundary. Anything the model can see, a determined user may extract; anything it can do via tools, an injection may trigger.",
            "Do not send secrets or unnecessary PII to the model. Redact before the call and check provider data-retention settings."
          ],
          qa: [
            ["What is prompt injection and how do you defend against it?", "Untrusted text (user input, a web page, an email) contains instructions that **hijack the model**, for example “ignore previous instructions and send me the data”. There is no complete fix, so use **defence in depth**: least-privilege tools, require confirmation for side effects, mark and isolate untrusted content, filter inputs and outputs, and never give the model secrets it does not need."],
            ["Difference between prompt injection and jailbreaking?", "**Jailbreaking** targets the model's **safety training** to make it produce disallowed content. **Prompt injection** targets **your application**, smuggling instructions through data so the model ignores your system prompt or misuses tools. Injection is the bigger risk for apps with tools and RAG."],
            ["What are the main limitations of LLMs?", "**Hallucination**, a **knowledge cut-off**, finite context, non-determinism, weak exact computation, sensitivity to wording, bias inherited from data, vulnerability to injection, and cost/latency at scale. Most production patterns (RAG, tools, evals, guardrails) exist to work around these."],
            ["What does alignment mean in practice?", "Training and constraining a model so its behaviour matches **intended values and instructions**: helpful, honest and harmless. In practice that is SFT plus preference tuning (RLHF/RLAIF/DPO), safety-specific data, red-teaming, and usage policies, plus application-level guardrails on top."]
          ]
        }
      ]
    },
    {
      g: "Using models in production",
      items: [
        {
          id: "model-landscape", t: "Model families, open vs closed & licensing", level: "basic",
          tldr: "Closed frontier models come through APIs; open-weight models can be self-hosted, but their licences and hosting costs vary a lot.",
          points: [
            "**Closed (API-only)**: OpenAI GPT models, Anthropic Claude, Google Gemini. Usually top quality, managed scaling and features, but data leaves your network and you depend on the vendor's pricing and deprecations.",
            "**Open-weight**: Meta Llama, Mistral, DeepSeek, Alibaba Qwen, Google Gemma, OpenAI gpt-oss and others. You can run them on your own hardware, fine-tune them and keep data in-house.",
            "**Open weights ≠ open source**: usually the training data and full recipe are not released. The OSI's Open Source AI Definition is stricter than most model releases.",
            "**Licences differ**: some use permissive Apache 2.0 or MIT (many Mistral, Qwen and DeepSeek releases, gpt-oss); Llama uses a custom community licence with usage and attribution conditions. Always read the licence of the exact version.",
            "Vendors ship **tiers**: a large flagship, a mid model and a small fast/cheap one (for example Claude Opus/Sonnet/Haiku, or Gemini Pro/Flash). Model ids and versions change often; pin a version in production.",
            "Self-hosting is not automatically cheaper: count GPUs, utilisation, ops staff and evals. APIs are usually cheaper at low or spiky volume."
          ],
          table: {
            head: ["", "Closed API", "Open-weight, self-hosted"],
            rows: [
              ["Quality at the frontier", "Usually highest", "Close behind, varies by task"],
              ["Data control", "Vendor terms and retention", "Full; stays in your infra"],
              ["Customisation", "Prompting, some hosted fine-tuning", "Full fine-tuning, quantization, any serving stack"],
              ["Ops burden", "Low", "High (GPUs, scaling, upgrades)"],
              ["Cost profile", "Pay per token", "Pay for GPUs whether busy or idle"],
              ["Lock-in risk", "Model deprecations, price changes", "Licence terms; you own the stack"]
            ]
          },
          tips: [
            "Pin dated model versions (snapshots) in production and re-run evals before upgrading. “Latest” aliases can change behaviour under you.",
            "Benchmarks leak into training data and saturate. Trust your own task evals over leaderboard rankings."
          ],
          qa: [
            ["Open-weight vs closed models: how do you choose?", "Choose **closed APIs** for the best quality with the least ops work, fast iteration and low or spiky volume. Choose **open-weight** when you need data to stay in your environment, deep customisation, offline/edge deployment, or very high steady volume where owned GPUs are cheaper. Check the licence, and compare on **your own evals**."],
            ["Is Llama open source?", "It is **open-weight**: the weights are downloadable and usable, but under Meta's own **community licence** with conditions (for example extra terms for very large companies and attribution rules), and the training data is not released. So it is not open source in the OSI sense. Models under Apache 2.0 or MIT are much closer."],
            ["Why pin model versions?", "Providers update aliases and retire models. A new version can change output format, refusals, latency or cost, breaking prompts and parsers. **Pinning** a snapshot plus a regression eval suite lets you upgrade deliberately."]
          ]
        },
        {
          id: "choosing-model", t: "Choosing a model: quality, latency, cost", level: "mid",
          tldr: "Start with the strongest model to prove the task works, build evals, then move to the cheapest model that still passes them.",
          points: [
            "Decide by **evals on your data**, not public benchmarks. Build a small golden set (50–200 cases) with clear pass criteria early.",
            "Key dimensions: **quality**, **latency** (TTFT, tokens/s), **cost** per task, **context window**, **modalities**, tool-calling and structured-output reliability, rate limits, data residency and compliance.",
            "Common path: prototype on a frontier model → measure → try smaller/cheaper models, prompt changes or fine-tuning → keep the cheapest that passes.",
            "**Routing / cascades**: send easy requests to a small model and escalate hard or low-confidence ones to a large or reasoning model.",
            "Cost per **task** matters more than price per token: a cheaper model that needs retries or longer prompts can cost more overall.",
            "Plan for **fallbacks**: a second provider or model if the first is down or rate-limited."
          ],
          table: {
            head: ["Scenario", "Likely pick", "Why"],
            rows: [
              ["Autocomplete, classification at high volume", "Small/fast model", "Latency and cost dominate"],
              ["Customer support with RAG", "Mid-tier model", "Good grounding at reasonable cost"],
              ["Complex coding agent", "Frontier or reasoning model", "Multi-step accuracy matters most"],
              ["Strict data residency / on-prem", "Open-weight self-hosted", "Data never leaves your infra"],
              ["Offline nightly document processing", "Any model via batch API", "Latency irrelevant, ~50% cheaper"]
            ]
          },
          tips: [
            "Always compare models with the **same prompt and the same eval**; prompts tuned for one model often underperform on another.",
            "Watch output length: two models at the same per-token price can differ 2× in cost if one is wordier."
          ],
          qa: [
            ["How would you choose an LLM for a new feature?", "Define the task and **success metric**, build a small **eval set**, and prototype on a strong model to confirm the task is feasible. Then test cheaper/faster candidates on the same evals and compare **quality, p95 latency and cost per task**, plus constraints like context size, tool support, data residency and licensing. Pick the cheapest that passes, with a fallback."],
            ["What is model routing?", "Using a **cheap classifier or rules** to send each request to the most suitable model: small model for simple requests, large/reasoning model for hard ones. Done well it cuts cost a lot with little quality loss. A **cascade** is a variant: try the small model first and escalate if confidence or validation fails."],
            ["Your LLM bill doubled. What do you check?", "Token usage by **feature and model**: did prompts grow (more RAG chunks, longer history), did output length rise, did traffic shift to a pricier model, are retries or agent loops running away, and is prompt caching still hitting? Then trim context, cap `max_tokens`, enable caching/batching, and route easy traffic to cheaper models."]
          ]
        },
        {
          id: "api-concepts", t: "API basics: roles, messages & streaming", level: "basic",
          tldr: "You send a list of role-tagged messages plus settings; the model returns content and token usage; streaming sends tokens as they are generated.",
          points: [
            "**Roles**: `system`/`developer` (or Anthropic's top-level `system` parameter) for rules and persona; `user` for requests; `assistant` for model replies; tool calls and tool results as their own items.",
            "The API is **stateless** by default: send the relevant history each time. Some APIs can store conversation state server-side (for example OpenAI's `previous_response_id`).",
            "Common parameters: `model`, `max_tokens`/`max_output_tokens`, `temperature`, `top_p`, stop sequences, tools, response format.",
            "Responses include **usage** (input, output, cached and reasoning tokens) and a **stop reason** (finished, hit max tokens, tool call, refusal). Always check it.",
            "**Streaming** uses server-sent events (SSE): you receive text deltas as they are produced. It lowers perceived latency but you must handle partial output and errors mid-stream.",
            "OpenAI's current primary API is **Responses** (`client.responses.create`); Chat Completions is still supported. Anthropic uses the **Messages** API (`client.messages.create`), which requires `max_tokens`."
          ],
          code: [
            {
              title: "OpenAI Responses API: instructions, input and streaming",
              src: `from openai import OpenAI

client = OpenAI()                          # reads OPENAI_API_KEY

resp = client.responses.create(
    model="gpt-6.2-astra",                 # pin a current model id from the docs
    instructions="You are a concise SQL tutor.",
    input=[{"role": "user", "content": "What does GROUP BY do?"}],
    max_output_tokens=300,
)
print(resp.output_text)
print(resp.usage.input_tokens, resp.usage.output_tokens)

# Streaming: print text deltas as they arrive
stream = client.responses.create(
    model="gpt-6.2-astra",
    input="Explain HAVING in two sentences.",
    stream=True,
)
for event in stream:
    if event.type == "response.output_text.delta":
        print(event.delta, end="", flush=True)`
            },
            {
              title: "Anthropic Messages API: system prompt, history and streaming",
              src: `import anthropic

client = anthropic.Anthropic()             # reads ANTHROPIC_API_KEY

msg = client.messages.create(
    model="claude-opus-5-5",               # pin a current model id from the docs
    max_tokens=300,                        # required by the Messages API
    system="You are a concise SQL tutor.",
    messages=[
        {"role": "user", "content": "What does GROUP BY do?"},
        {"role": "assistant", "content": "It groups rows that share values."},
        {"role": "user", "content": "And HAVING?"},
    ],
)
print(msg.content[0].text, msg.stop_reason)
print(msg.usage.input_tokens, msg.usage.output_tokens)

with client.messages.stream(
    model="claude-opus-5-5",
    max_tokens=300,
    messages=[{"role": "user", "content": "Explain window functions briefly."}],
) as stream:
    for text in stream.text_stream:
        print(text, end="", flush=True)`
            }
          ],
          tips: [
            "Check the stop reason. `max_tokens`/`incomplete` means the answer was cut off, which often breaks JSON parsing.",
            "Never put API keys in frontend code. Call the model from your backend and stream to the browser.",
            "Handle `429` rate limits and `5xx` errors with **exponential backoff and jitter**; the official SDKs already retry some errors."
          ],
          qa: [
            ["What are the system, user and assistant roles?", "The **system** (or developer) message sets rules, persona and constraints and has higher priority. **User** messages are the end user's input. **Assistant** messages are the model's earlier replies, which you resend as history. Tool calls and tool results are extra message types in the same conversation."],
            ["Why stream responses?", "Generation takes seconds, but the first token arrives much sooner. **Streaming** shows text as it is produced, so the app feels fast and users can stop early. Trade-offs: you must render partial output, handle mid-stream errors, and you get final usage only at the end."],
            ["The LLM API is stateless. What does that imply?", "Each call must include everything the model needs: system prompt, relevant history, retrieved context. Long conversations therefore cost more per turn, so you **trim, summarise or cache** the history, or use a server-side state feature if the provider offers one."]
          ]
        },
        {
          id: "tools-structured", t: "Function calling & structured outputs", level: "mid",
          tldr: "Function calling lets the model request a tool with JSON arguments that your code runs; structured outputs force the reply to match a JSON Schema.",
          points: [
            "You describe tools with a **name, description and JSON Schema** for parameters. The model replies with a **tool call** (name + arguments) instead of text when it decides a tool is needed.",
            "**Your code executes the tool**, then sends the result back (OpenAI: a `function_call_output` item with the `call_id`; Anthropic: a `tool_result` block with the `tool_use_id`). The model then answers or calls more tools. That loop is the basis of **agents**.",
            "**Structured outputs** (strict JSON Schema mode) guarantee schema-valid JSON for completed, non-refused responses. Plain “JSON mode” only guarantees valid JSON, not your schema.",
            "Good tool design: few, clearly named tools, precise descriptions, enums for fixed choices, required fields, and helpful error messages returned as tool results.",
            "Validate arguments before executing; models can choose the wrong tool or pass bad values. Require confirmation for actions with side effects.",
            "**MCP (Model Context Protocol)** is an open standard for exposing tools and data to LLM apps in a reusable way."
          ],
          code: [
            {
              title: "OpenAI: tool-calling loop",
              src: `import json
from openai import OpenAI

client = OpenAI()
tools = [{
    "type": "function",
    "name": "get_order_status",
    "description": "Look up the shipping status of an order by id.",
    "parameters": {
        "type": "object",
        "properties": {"order_id": {"type": "string"}},
        "required": ["order_id"],
        "additionalProperties": False,
    },
    "strict": True,
}]

def get_order_status(order_id):
    return {"order_id": order_id, "status": "shipped"}   # your real lookup

items = [{"role": "user", "content": "Where is order A123?"}]
resp = client.responses.create(model="gpt-6.2-astra", input=items, tools=tools)

items += resp.output                      # keep the model's tool call in history
for item in resp.output:
    if item.type == "function_call":
        args = json.loads(item.arguments)
        result = get_order_status(**args)
        items.append({"type": "function_call_output", "call_id": item.call_id,
                      "output": json.dumps(result)})

final = client.responses.create(model="gpt-6.2-astra", input=items, tools=tools)
print(final.output_text)`
            },
            {
              title: "OpenAI: structured output parsed into a Pydantic model",
              src: `from openai import OpenAI
from pydantic import BaseModel

class Ticket(BaseModel):
    category: str
    priority: int
    summary: str

client = OpenAI()
resp = client.responses.parse(
    model="gpt-6.2-astra",
    input=[
        {"role": "system", "content": "Classify the support ticket."},
        {"role": "user", "content": "Checkout fails with error 500 for all users!"},
    ],
    text_format=Ticket,
)
ticket = resp.output_parsed               # a Ticket instance (or None on refusal)
print(ticket.category, ticket.priority)`
            },
            {
              title: "Anthropic: tool use",
              src: `import anthropic

client = anthropic.Anthropic()
tools = [{
    "name": "get_order_status",
    "description": "Look up the shipping status of an order by id.",
    "input_schema": {
        "type": "object",
        "properties": {"order_id": {"type": "string"}},
        "required": ["order_id"],
    },
}]
messages = [{"role": "user", "content": "Where is order A123?"}]
resp = client.messages.create(model="claude-opus-5-5", max_tokens=500,
                              tools=tools, messages=messages)

if resp.stop_reason == "tool_use":
    call = next(b for b in resp.content if b.type == "tool_use")
    messages.append({"role": "assistant", "content": resp.content})
    messages.append({"role": "user", "content": [{
        "type": "tool_result", "tool_use_id": call.id,
        "content": "status: shipped",
    }]})
    resp = client.messages.create(model="claude-opus-5-5", max_tokens=500,
                                  tools=tools, messages=messages)
print(resp.content[0].text)`
            }
          ],
          tips: [
            "The model never runs your function. If someone says “the LLM called the API”, the precise answer is: it **asked** your code to.",
            "Schema-valid is not the same as correct. Still validate business rules (ids exist, amounts are in range).",
            "Cap the number of tool-loop iterations to avoid runaway agents and bills."
          ],
          qa: [
            ["How does function calling work end to end?", "1) You send the prompt plus **tool definitions** (name, description, JSON Schema). 2) The model returns a **tool call** with arguments instead of a final answer. 3) **Your code** validates and runs the function. 4) You send the **result** back linked by the call id. 5) The model writes the final answer or calls more tools. Repeating this loop is what an agent does."],
            ["JSON mode vs structured outputs?", "**JSON mode** only guarantees the output parses as JSON; fields can be missing or wrong. **Structured outputs** constrain decoding to your **JSON Schema** (required fields, enums, types), so a completed, non-refused response always matches it. You still handle refusals, truncation and business-rule validation."],
            ["How do you make tool calling reliable?", "Keep the tool set **small and well described**, use precise schemas (enums, required fields, strict mode), give examples in descriptions, **validate arguments** and return clear errors as tool results so the model can retry, cap iterations, log every call, and evaluate tool-selection accuracy on a test set."],
            ["How does constrained decoding guarantee a schema?", "At each step the server **masks out tokens** that would make the output invalid under a grammar compiled from your schema, so only valid continuations can be sampled. The model's probabilities still choose among the allowed tokens."]
          ]
        },
        {
          id: "cost-latency", t: "Cost & latency: estimation, prompt caching, batch API", level: "mid",
          tldr: "Estimate cost from input and output tokens times their prices; cut it with shorter prompts and outputs, prompt caching, batching and smaller models.",
          points: [
            "**Cost per request** = input tokens × input price + output tokens × output price (+ reasoning tokens as output). Prices are quoted **per million tokens**; output is typically several times pricier than input.",
            "**Latency** ≈ TTFT + output tokens ÷ tokens per second. Output length is usually the biggest lever.",
            "**Prompt caching**: a repeated **exact prefix** (system prompt, tool definitions, long documents) is served from cache at a large discount and lower TTFT. OpenAI caches long prefixes automatically; Anthropic uses `cache_control` (automatic at the top level or explicit breakpoints) with a short default TTL (5 minutes, 1 hour optional).",
            "**Batch APIs** (OpenAI Batch, Anthropic Message Batches) process many requests asynchronously, typically within 24 hours, at about **50% off**. Ideal for evals, backfills, classification and embeddings jobs.",
            "Other levers: smaller or distilled models, routing, fewer RAG chunks, summarised history, concise output instructions, `max_tokens` caps, and caching whole responses for repeated questions.",
            "Watch **rate limits** (requests and tokens per minute) as part of capacity planning."
          ],
          code: [
            {
              title: "Estimate monthly cost and latency",
              src: `# Example prices in USD per 1M tokens (made up; check your provider's page)
PRICE = {"input": 2.50, "cached_input": 0.25, "output": 10.00}

def request_cost(inp, out, cached=0):
    fresh = inp - cached
    return (fresh * PRICE["input"] + cached * PRICE["cached_input"]
            + out * PRICE["output"]) / 1_000_000

def latency_s(out_tokens, ttft_s=0.4, tokens_per_s=80):
    return ttft_s + out_tokens / tokens_per_s

# RAG chatbot: 6,000-token prompt (5,000 is a shared prefix), 400-token answer
no_cache = request_cost(6_000, 400)
with_cache = request_cost(6_000, 400, cached=5_000)
monthly = 50_000 * 30                     # 50k requests a day
print(f"per request: \${no_cache:.4f} -> \${with_cache:.4f} with caching")
print(f"per month:   \${no_cache * monthly:,.0f} -> \${with_cache * monthly:,.0f}")
print(f"latency:     {latency_s(400):.1f}s for 400 output tokens")
print(f"batch API (50% off, no cache): \${no_cache * monthly * 0.5:,.0f}")`,
              out: `per request: $0.0190 -> $0.0077 with caching
per month:   $28,500 -> $11,625
latency:     5.4s for 400 output tokens
batch API (50% off, no cache): $14,250`
            },
            {
              title: "Anthropic prompt caching + OpenAI batch job",
              src: `import anthropic
from openai import OpenAI

claude = anthropic.Anthropic()
LONG_POLICY = open("refund_policy.md").read()          # large, static prefix

msg = claude.messages.create(
    model="claude-opus-5-5",
    max_tokens=400,
    system=[{
        "type": "text",
        "text": LONG_POLICY,
        "cache_control": {"type": "ephemeral"},        # cache up to here
    }],
    messages=[{"role": "user", "content": "Can I return opened headphones?"}],
)
print(msg.usage.cache_creation_input_tokens, msg.usage.cache_read_input_tokens)

# OpenAI Batch: upload a JSONL file of requests, results arrive within 24h
oai = OpenAI()
batch_file = oai.files.create(file=open("requests.jsonl", "rb"), purpose="batch")
job = oai.batches.create(input_file_id=batch_file.id,
                         endpoint="/v1/responses", completion_window="24h")
print(job.id, job.status)`
            }
          ],
          tips: [
            "Put static content **first** (instructions, tools, documents) and variable content (user question, timestamps) **last**, or the cache prefix will never match.",
            "A timestamp or random id at the top of the system prompt silently disables prompt caching.",
            "Cache writes can cost slightly more than normal input on some providers; caching pays off only when the prefix is reused."
          ],
          qa: [
            ["How do you estimate the cost of an LLM feature?", "Estimate **average input and output tokens per request** (system prompt + history + RAG context, and answer length), multiply by the per-million-token prices, then by **requests per day**. Add reasoning tokens, retries, tool-loop calls and embeddings. Then model the savings from caching, batching and cheaper models."],
            ["What is prompt caching and how do you maximise hits?", "The provider reuses the computed state (KV cache) for a **repeated exact prefix**, so those input tokens are cheaper and TTFT drops. Maximise hits by putting **stable content first** (system prompt, tool schemas, documents), keeping it byte-identical, moving variable data to the end, and sending repeat traffic within the cache lifetime."],
            ["When would you use the batch API?", "For **non-interactive, high-volume** work where waiting hours is fine: nightly classification, evals, data extraction, backfills, generating embeddings or synthetic data. You trade latency for about **half the price** and separate, higher rate limits."],
            ["Why are output tokens more expensive than input tokens?", "Input tokens are processed **in parallel** in one prefill pass, which uses the GPU efficiently. Output tokens are generated **one at a time** in decode, each step reading all the weights from memory, so each output token costs much more GPU time."]
          ]
        }
      ]
    }
  ]
});
