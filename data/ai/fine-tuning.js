/* Dev Recall — Fine-tuning LLMs interview cheat sheet.
   Sources consulted: Hugging Face TRL docs (SFT, DPO, GRPO, ORPO trainers, v1.x), PEFT docs (LoRA, DoRA,
   prompt/prefix tuning, IA3), Transformers bitsandbytes guide, vLLM LoRA docs, OpenAI supervised
   fine-tuning guide, the LoRA, QLoRA, DPO, ORPO, KTO and DeepSeekMath (GRPO) papers, DeepSpeed ZeRO and
   PyTorch FSDP docs, llama.cpp docs, and common LLM interview question lists. Written in our own words.
   Every snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "fine-tuning",
  module: "ai",
  title: "Fine-tuning LLMs",
  sub: "When to fine-tune, LoRA/QLoRA, SFT, DPO vs RLHF, data, GPU memory and serving",
  lang: "py",
  intro: "Interviewers want to see that you know **when fine-tuning is the right tool** (and when prompting or RAG is cheaper), how **LoRA and QLoRA** work and why they fit on one GPU, how to build a clean dataset, and how preference tuning (**RLHF, DPO, GRPO**) differs from SFT. Senior rounds add GPU memory math, distributed training and serving many adapters. The Python demos use only the standard library and show the math; the Hugging Face snippets use current TRL/PEFT APIs and are shown without output.",
  quick: [
    "Try **prompting first, then RAG, then fine-tuning**. Fine-tuning teaches **behaviour, format and style**; RAG supplies **fresh or private facts**. They combine well.",
    "Types: **continued pre-training** (raw domain text), **SFT / instruction tuning** (prompt → answer pairs), **preference tuning** (chosen vs rejected), **distillation** (big teacher → small student).",
    "**Full fine-tuning** updates every weight (~16 bytes/param with AdamW in mixed precision). **PEFT** freezes the base and trains a tiny add-on.",
    "**LoRA**: `W' = W + (alpha/r)·B·A` with `A` r×k and `B` d×r. `B` starts at zero, so training starts from the base model. Typical `r` 8–64, `alpha` = r or 2r.",
    "LoRA on all linear layers of an 8B model at r=16 is ~42M trainable params (~0.5%). The adapter file is tens of MB, not 16 GB.",
    "**Merge** adapters (`merge_and_unload`) for zero extra latency, or keep them separate to hot-swap many tasks on one base (vLLM multi-LoRA).",
    "**QLoRA** = 4-bit **NF4** frozen base + **double quantisation** of the scales + **paged optimisers** + LoRA adapters in bf16. An 8B model trains on a single 24 GB GPU.",
    "Other PEFT: **prompt/prefix tuning** (learned virtual tokens), **adapters** (small bottleneck layers, add latency), **IA3** (learned scaling vectors), **DoRA** (LoRA on direction + separate magnitude).",
    "Data: **quality beats quantity**. A few hundred to a few thousand clean, diverse, deduplicated examples in the model's **own chat template**, with a held-out eval split.",
    "Mask the prompt: labels of prompt tokens are `-100`, so loss is only on the **assistant answer**.",
    "Start points: LoRA LR ~`1e-4`–`2e-4`, full FT ~`1e-5`, DPO ~`5e-7`–`5e-6`; 1–3 epochs; warmup a few %; effective batch = per-device × grad-accum × GPUs.",
    "**Overfitting**: train loss falls while eval loss rises, the model parrots training answers. **Catastrophic forgetting**: general skills drop. Fix with fewer epochs, lower LR, LoRA, mixed-in general data.",
    "**RLHF** = SFT → reward model on human comparisons → **PPO** with a KL penalty to the SFT model. Powerful but needs 4 models and is unstable.",
    "**DPO** skips the reward model: a classification loss on chosen vs rejected relative to a frozen reference. **ORPO** drops the reference, **KTO** needs only thumbs up/down, **GRPO** is online RL with group-relative rewards (no critic).",
    "Save memory with **bf16 mixed precision**, **gradient checkpointing**, 8-bit/paged optimisers, and **ZeRO / FSDP** sharding across GPUs.",
    "Ship: evaluate against the base model on a task eval set **and** general benchmarks, then quantise (**GPTQ, AWQ, GGUF**) and serve with vLLM/TGI/llama.cpp."
  ],
  groups: [
    {
      g: "When and what to fine-tune",
      items: [
        {
          id: "ft-types", t: "What fine-tuning is & its types", level: "basic",
          tldr: "Fine-tuning keeps training a pre-trained model on your own data so it changes how it behaves.",
          points: [
            "A base LLM is **pre-trained** on trillions of tokens to predict the next token. Everything after that (SFT, preference tuning, RL) is called **post-training**.",
            "**Continued pre-training (CPT)**: more next-token training on raw domain text (legal, medical, a new language). Adds vocabulary and domain knowledge; needs a lot of data and compute.",
            "**Supervised fine-tuning (SFT) / instruction tuning**: train on prompt → ideal answer pairs. Teaches format, tone, task skills and tool-call style. This is what most teams mean by fine-tuning.",
            "**Preference tuning**: train on pairs of a better and a worse answer (RLHF with PPO, DPO, ORPO, KTO) or on a reward signal (GRPO). Improves helpfulness, safety and style beyond imitation.",
            "**Distillation**: a large teacher model writes answers (or gives its probabilities) and a small student is fine-tuned on them. Gives most of the quality at a fraction of the cost and latency.",
            "The usual order for an open model is: base → (CPT) → SFT → preference tuning. Most product teams start from an already instruction-tuned model and do only SFT, maybe followed by DPO."
          ],
          table: {
            title: "Types of fine-tuning",
            head: ["Type", "Data", "Teaches", "Typical size"],
            rows: [
              ["Continued pre-training", "Raw domain text", "Domain knowledge, vocabulary, language", "Millions to billions of tokens"],
              ["SFT / instruction tuning", "Prompt → answer (chat) pairs", "Format, style, task behaviour", "Hundreds to tens of thousands of examples"],
              ["Preference tuning", "Prompt + chosen + rejected, or reward", "Which answer is better, alignment", "Thousands of pairs"],
              ["Distillation", "Teacher outputs (text or logits)", "Copy a big model's skill into a small one", "Thousands to millions of samples"]
            ]
          },
          tips: [
            "Do not fine-tune a **base** (non-instruct) model with a chat dataset unless you also set up its chat template and special tokens. Starting from the instruct version is easier.",
            "Fine-tuning is a poor way to add many new facts. The model learns them unreliably and can hallucinate more. Use RAG for facts."
          ],
          qa: [
            ["What is fine-tuning and why would you do it?", "**Fine-tuning** means continuing to train a pre-trained model on a smaller, task-specific dataset so its weights move toward the behaviour you want.\nI'd do it when prompting can't reliably get a format or style right, when I want a **smaller, cheaper model** to match a bigger one on one task, when prompts get too long and costly, or when I need consistent tool-calling or classification behaviour."],
            ["Difference between pre-training and fine-tuning?", "**Pre-training** is self-supervised next-token prediction on a huge, general corpus. It builds language skill and world knowledge and costs millions of dollars.\n**Fine-tuning** starts from those weights and uses a small, curated dataset, often with labels or preferences, to specialise the model. It costs from a few dollars to a few thousand."],
            ["What is instruction tuning?", "**Instruction tuning** is SFT on many (instruction, response) pairs across different tasks, so a base model learns to follow instructions and chat. Models with `-Instruct` or `-Chat` in the name went through it (plus preference tuning)."],
            ["What is knowledge distillation for LLMs?", "**Distillation** trains a small student to imitate a big teacher. The simple form is SFT on teacher-generated answers (sequence-level distillation). The classic form also matches the teacher's token probabilities with a KL loss, which needs access to the teacher's logits.\nIt is the standard way to get a fast, cheap model for one narrow task."]
          ]
        },
        {
          id: "prompt-rag-ft", t: "Prompting vs RAG vs fine-tuning", level: "basic",
          tldr: "Prompting and RAG change what the model sees; fine-tuning changes the model itself.",
          points: [
            "**Prompt engineering** is the cheapest and fastest to iterate. Always build a baseline and an eval set with it first.",
            "**RAG** retrieves documents at query time and puts them in the prompt. Best for **knowledge**: private, changing or citable facts. Updating knowledge means re-indexing, not retraining.",
            "**Fine-tuning** is best for **behaviour**: a strict output format, a house style, a narrow classification or extraction task, tool-calling patterns, or shrinking long prompts into the weights.",
            "Fine-tuning a small model can **cut cost and latency** a lot compared to prompting a large model, once traffic is high enough.",
            "They are not exclusive. A common production setup is a fine-tuned model that is good at **using** retrieved context (RAG + FT, sometimes called RAFT)."
          ],
          table: {
            title: "Decision table",
            head: ["Need", "Prompting", "RAG", "Fine-tuning"],
            rows: [
              ["Up-to-date or private facts", "No (context only)", "Best", "Poor (stale, hallucinates)"],
              ["Citations / source traceability", "No", "Yes", "No"],
              ["Strict format, tone, persona", "Partly", "No", "Best"],
              ["New task skill (e.g. domain extraction)", "Few-shot may work", "No", "Best"],
              ["Lower latency and cost per call", "Long prompts cost more", "Adds retrieval + longer prompt", "Yes (smaller model, shorter prompt)"],
              ["Time to first result", "Minutes", "Days", "Days to weeks"],
              ["Needs labelled data", "No", "Needs documents", "Yes (hundreds+ examples)"],
              ["Update cost", "Edit prompt", "Re-index docs", "Retrain"]
            ]
          },
          tips: [
            "A strong interview answer names the **failure mode** first: “the model lacks knowledge” → RAG; “the model knows but behaves wrongly” → fine-tune.",
            "If 50–100 good examples in a few-shot prompt or a small fine-tune show no gain, the task or data is likely the problem, not the method."
          ],
          qa: [
            ["When would you choose fine-tuning over RAG?", "When the problem is **behaviour, not knowledge**: the model must always output a JSON schema, follow a brand voice, classify into our labels, or call tools a certain way. Also when I want a **small model** to replace a large one for cost or latency.\nIf the problem is missing or changing facts, I use **RAG** because I can update the index without retraining and I get citations."],
            ["Can fine-tuning teach a model new facts?", "Only weakly. Facts seen a few times in SFT are learned unreliably, and research shows that training on unfamiliar facts can **increase hallucination**. Continued pre-training on lots of domain text works better, but for facts that change, **RAG** is the right tool."],
            ["A team wants to fine-tune because their prompt is 6,000 tokens long. Is that a good reason?", "It can be. Fine-tuning can **move fixed instructions and examples into the weights**, so each call is shorter, cheaper and faster. I'd check traffic volume first: at low volume the training and hosting cost isn't worth it, and prompt caching may solve most of the cost."],
            ["How do you decide in practice?", "Build an **eval set** first. Try a strong prompt, then few-shot, then RAG if errors are knowledge gaps. Fine-tune only when the remaining errors are behavioural and the eval shows prompting has plateaued. Then compare cost per call, latency and quality across the options."]
          ]
        },
        {
          id: "full-vs-peft", t: "Full fine-tuning vs PEFT", level: "basic",
          tldr: "Full fine-tuning updates every weight; PEFT freezes the model and trains a small number of new parameters.",
          points: [
            "**Full fine-tuning** gives the most capacity but needs memory for weights, gradients and optimizer state for **every** parameter, and saves a full copy of the model per task.",
            "**PEFT (parameter-efficient fine-tuning)** trains well under 1–2% of the parameters. Gradients and optimizer state exist only for those, so memory drops by several times.",
            "Each PEFT task is a **small adapter file** (MBs), so one base model can serve many tasks.",
            "Because the base is frozen, PEFT **forgets less** of the model's general skills (it learns less, but also forgets less).",
            "For most SFT tasks LoRA gets close to full fine-tuning. Full FT still wins for large domain shifts and continued pre-training with lots of data."
          ],
          table: {
            head: ["", "Full fine-tuning", "LoRA", "QLoRA"],
            rows: [
              ["Trainable params", "100%", "~0.1–2%", "~0.1–2%"],
              ["Base weights in memory", "bf16 + fp32 master copy", "bf16, frozen", "4-bit NF4, frozen"],
              ["Memory for 8B (no activations)", "~128 GB", "~17 GB", "~5 GB"],
              ["Output per task", "Full model (16 GB for 8B)", "Adapter (~tens of MB)", "Adapter (~tens of MB)"],
              ["Quality", "Highest ceiling", "Near full FT for most tasks", "Close to LoRA, slightly slower"],
              ["Forgetting risk", "Highest", "Lower", "Lower"]
            ]
          },
          tips: [
            "PEFT is not free quality-wise: on hard tasks with lots of data (code, math, new languages), LoRA with low rank can lag full FT. Higher rank or all-linear targets narrow the gap."
          ],
          qa: [
            ["What is PEFT and why is it popular?", "**Parameter-efficient fine-tuning** freezes the pre-trained weights and trains a small set of added or selected parameters (LoRA, prompt tuning, adapters, IA3).\nIt is popular because it cuts GPU memory several times, trains on one GPU, produces tiny per-task files, lets one base serve many tasks, and reduces catastrophic forgetting, usually with quality close to full fine-tuning."],
            ["When would you still do full fine-tuning?", "When I have **a lot of data and a big shift** from the base distribution, such as continued pre-training on a new language or code domain, or when I need the last bit of quality and have the multi-GPU budget. Also for small models (under ~1B) where full FT is cheap anyway."],
            ["Does PEFT make inference faster?", "No. It makes **training** cheaper. At inference a LoRA adapter adds a little extra compute unless it is **merged** into the weights, which brings it back to the base model's speed. Speed-ups at inference come from smaller models and quantisation."]
          ]
        }
      ]
    },
    {
      g: "LoRA, QLoRA and other PEFT methods",
      items: [
        {
          id: "lora", t: "LoRA: low-rank adaptation", level: "mid",
          tldr: "LoRA freezes W and learns the weight change as the product of two thin matrices, ΔW = B·A.",
          points: [
            "Idea: the update a task needs has **low intrinsic rank**. So instead of learning a full d×k matrix ΔW, learn `B` (d×r) and `A` (r×k) with r much smaller than d and k.",
            "Forward pass: `h = W·x + (alpha/r)·B·A·x`. Only `A` and `B` get gradients; `W` is frozen.",
            "Initialisation: `A` is random and `B` is **zero**, so `B·A = 0` and training starts exactly at the base model.",
            "Trainable params per matrix: `r·(d + k)` instead of `d·k`. For a 4096×4096 projection at r=16 that is 131K instead of 16.8M (128× fewer).",
            "After training you can **merge**: `W' = W + (alpha/r)·B·A`. The merged model has the same shape and speed as the base.",
            "In PEFT: `LoraConfig` + `get_peft_model(model, config)`. TRL trainers accept `peft_config=` and do this for you."
          ],
          code: [
            { title: "LoRA trainable parameters for an 8B model", src: `# Llama-3-8B-like shapes: (in_features, out_features) per linear layer
hidden, inter, kv_dim, layers = 4096, 14336, 1024, 32
shapes = {
    "q_proj": (hidden, hidden), "k_proj": (hidden, kv_dim),
    "v_proj": (hidden, kv_dim), "o_proj": (hidden, hidden),
    "gate_proj": (hidden, inter), "up_proj": (hidden, inter),
    "down_proj": (inter, hidden),
}

def lora_params(r, targets):
    # A is (r x in), B is (out x r)  ->  r * (in + out) per matrix
    return layers * sum(r * (i + o) for name, (i, o) in shapes.items() if name in targets)

total = 8_030_000_000
attn = ["q_proj", "v_proj"]
for r, targets in [(8, attn), (16, attn), (16, list(shapes)), (64, list(shapes))]:
    p = lora_params(r, targets)
    print(f"r={r:<3} {len(targets)} modules  {p/1e6:6.1f}M trainable  {100*p/total:.2f}% of 8B")

i, o = shapes["q_proj"]
print("full q_proj:", i * o, "| LoRA r=16:", 16 * (i + o))`, out: `r=8   2 modules     3.4M trainable  0.04% of 8B
r=16  2 modules     6.8M trainable  0.08% of 8B
r=16  7 modules    41.9M trainable  0.52% of 8B
r=64  7 modules   167.8M trainable  2.09% of 8B
full q_proj: 16777216 | LoRA r=16: 131072` },
            { title: "PEFT LoraConfig (needs transformers + peft)", src: `from transformers import AutoModelForCausalLM
from peft import LoraConfig, TaskType, get_peft_model

model = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-0.6B", dtype="auto")

config = LoraConfig(
    task_type=TaskType.CAUSAL_LM,
    r=16,                         # rank of the update matrices
    lora_alpha=32,                # scaling = lora_alpha / r
    lora_dropout=0.05,
    target_modules="all-linear",  # or ["q_proj", "k_proj", "v_proj", "o_proj"]
    bias="none",
    # use_dora=True,              # DoRA: magnitude + direction decomposition
    # use_rslora=True,            # scale by alpha / sqrt(r) instead
)
model = get_peft_model(model, config)
model.print_trainable_parameters()   # "trainable params: ... || all params: ..."` }
          ],
          tips: [
            "If you forget `B = 0` (e.g. `init_lora_weights=False`), the model starts with random noise added to every targeted layer. That option exists only for debugging.",
            "LoRA does not reduce **activation** memory much; long sequences still need gradient checkpointing."
          ],
          qa: [
            ["Explain how LoRA works.", "**LoRA** freezes the pre-trained weight `W` and adds a trainable low-rank update `ΔW = B·A`, where `A` is r×k and `B` is d×r with a small rank r like 16. The output becomes `W·x + (alpha/r)·B·A·x`.\nOnly A and B are trained, so trainable parameters drop by 100× or more. `B` starts at zero so the model begins identical to the base. After training the update can be merged into W, so there is no extra inference latency."],
            ["Why does a low-rank update work at all?", "The LoRA paper showed that weight updates during fine-tuning have a **low intrinsic rank**: the change needed to adapt to one task lives in a small subspace. A pre-trained model already has the features; fine-tuning mostly re-weights them, and that needs few directions."],
            ["Why is B initialised to zero and not both matrices random?", "So that **ΔW = 0 at step 0** and the adapted model equals the base model. Training starts from a known good point. If both were random, the first forward pass would add noise to every layer. A is random (not zero) so gradients can flow into B."],
            ["How many parameters does LoRA add for a 4096×4096 layer at rank 8?", "`r·(d + k) = 8 × (4096 + 4096) = 65,536`, versus 16.8M for the full matrix, which is **256× fewer**."]
          ],
          hood: {
            impl: "A LoRA layer wraps the original `nn.Linear`: the frozen path and the adapter path run in parallel and their outputs are summed.",
            diagram: `            x  (k features)
            │
     ┌──────┴───────────────┐
     ▼                      ▼
┌──────────┐          ┌───────────┐
│ W frozen │          │ A  (r×k)  │  trainable, random init
│  (d×k)   │          └─────┬─────┘
└────┬─────┘                ▼
     │                ┌───────────┐
     │                │ B  (d×r)  │  trainable, zero init
     │                └─────┬─────┘
     │                      │ × alpha/r
     └────────►( + )◄───────┘
                 │
                 ▼
            h  (d features)
Merge after training:  W' = W + (alpha/r)·B·A`,
            points: [
              "Unmerged, the adapter adds two small matmuls per layer. Merged, it costs nothing, but you can no longer switch adapters without unmerging.",
              "Merging into a **quantised** base is lossy: you must dequantise, add ΔW, and quantise again, or merge into a bf16 copy of the base."
            ]
          }
        },
        {
          id: "lora-hparams", t: "LoRA hyperparameters: rank, alpha, targets", level: "mid",
          tldr: "Rank sets capacity, alpha sets the update's strength, and target modules set where adapters go.",
          points: [
            "**`r` (rank)**: capacity of the update. 8–16 for style/format tasks, 32–64+ for harder tasks or more data. Higher r means more params and memory but not always better results.",
            "**`lora_alpha`**: the update is scaled by `alpha / r`. Common rules: `alpha = r` or `alpha = 2r`. If you change r, keep the ratio to avoid re-tuning LR.",
            "**rsLoRA** (`use_rslora=True`) scales by `alpha / sqrt(r)` instead, which keeps training stable at high ranks.",
            "**`target_modules`**: which linear layers get adapters. The original paper used only `q_proj`/`v_proj`; today `\"all-linear\"` (attention + MLP) is the common default and usually works better.",
            "**`lora_dropout`** (0–0.1) regularises the adapter. **`modules_to_save`** trains and saves extra full layers, e.g. a classifier head or resized embeddings after adding tokens.",
            "LR for LoRA is much higher than for full FT (about 1e-4 to 2e-4) because only a small, zero-started update is learned."
          ],
          table: {
            title: "Starting points",
            head: ["Setting", "Small style/format task", "Harder domain task"],
            rows: [
              ["r", "8–16", "32–128"],
              ["lora_alpha", "16–32 (≈ 2r)", "r to 2r, or rsLoRA"],
              ["target_modules", "all-linear (or q,k,v,o)", "all-linear"],
              ["learning_rate", "1e-4 – 2e-4", "5e-5 – 2e-4"],
              ["lora_dropout", "0.05", "0 – 0.1"],
              ["epochs", "1–3", "1–3 (more data, fewer epochs)"]
            ]
          },
          tips: [
            "If you add new special tokens, resize embeddings and put `embed_tokens` and `lm_head` in `modules_to_save`, or the new tokens stay untrained.",
            "Raising r without lowering LR (or keeping alpha/r) changes the effective step size. Change one thing at a time."
          ],
          qa: [
            ["What do `r` and `lora_alpha` control?", "**`r`** is the rank of the update matrices, i.e. how many directions the adapter can change. It sets capacity and parameter count.\n**`lora_alpha`** is a scaling factor: the adapter output is multiplied by `alpha/r`. It acts like a learning-rate multiplier for the adapter. People often set alpha to r or 2r and then tune only the learning rate."],
            ["Which layers should you apply LoRA to?", "The original paper targeted only the attention query and value projections. Later work (including QLoRA) found that **all linear layers**, attention plus MLP (`gate/up/down_proj`), give better quality for a small cost. In PEFT that is `target_modules=\"all-linear\"`."],
            ["Your LoRA run shows no improvement. What do you check?", "First the data and **template**: is the chat template right and is loss computed on the answers? Then whether adapters are actually attached and trainable (`print_trainable_parameters`). Then LR (too low is common, LoRA needs ~1e-4), target modules (add MLP layers), and rank. Finally confirm that eval uses the adapter and the same template."]
          ]
        },
        {
          id: "qlora", t: "QLoRA: 4-bit NF4, double quantisation, paged optimisers", level: "mid",
          tldr: "QLoRA trains LoRA adapters on top of a frozen base model stored in 4-bit NF4, so large models fit on one GPU.",
          points: [
            "The frozen base is stored in **4-bit NormalFloat (NF4)**: 16 levels placed at quantiles of a normal distribution, which suits normally distributed weights better than evenly spaced INT4.",
            "Quantisation is **block-wise** (64 weights per block in the paper), each block with its own absmax scale, so one outlier only hurts its own block.",
            "**Double quantisation** quantises those per-block scales to 8-bit too, cutting the overhead from about 0.5 to about 0.127 bits per parameter.",
            "**Paged optimisers** use NVIDIA unified memory so optimizer state can spill to CPU RAM during memory spikes instead of crashing with out-of-memory.",
            "Compute happens in **bf16**: weights are dequantised on the fly for each matmul, and gradients flow through them into the bf16 LoRA adapters.",
            "Result: a 65B model fine-tuned on one 48 GB GPU in the paper; today an 8B model fits easily on a 24 GB card. Cost: slower steps than plain LoRA because weights are dequantised on every forward and backward pass."
          ],
          code: [
            { title: "Block-wise 4-bit quantisation and double-quant overhead (toy)", src: `def quantize_block(block, levels=7):
    # symmetric absmax: map [-absmax, absmax] onto ints -7..7 (4-bit signed)
    absmax = max(abs(v) for v in block)
    q = [round(v / absmax * levels) for v in block]
    return q, absmax

def dequantize(q, absmax, levels=7):
    return [v * absmax / levels for v in q]

weights = [0.12, -0.03, 0.05, -0.30, 0.01, 0.07, -0.11, 2.50]
for size in (8, 4):
    out, scales = [], []
    for i in range(0, len(weights), size):
        q, s = quantize_block(weights[i:i + size])
        out += dequantize(q, s)
        scales.append(round(s, 2))
    err = sum(abs(a - b) for a, b in zip(weights, out)) / len(weights)
    print(f"block={size}  scales={scales}  mean abs error={err:.4f}")

print("bits/param, 64-block fp32 scale:", 4 + 32 / 64)
print("bits/param, double-quantised  :", round(4 + 8 / 64 + 32 / (64 * 256), 3))`, out: `block=8  scales=[2.5]  mean abs error=0.0559
block=4  scales=[0.3, 2.5]  mean abs error=0.0273
bits/param, 64-block fp32 scale: 4.5
bits/param, double-quantised  : 4.127` },
            { title: "QLoRA with bitsandbytes + PEFT", src: `import torch
from transformers import AutoModelForCausalLM, BitsAndBytesConfig
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training

bnb = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",              # NormalFloat4 storage type
    bnb_4bit_use_double_quant=True,         # quantise the scales too
    bnb_4bit_compute_dtype=torch.bfloat16,  # matmuls run in bf16
)
model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.1-8B-Instruct",
    quantization_config=bnb,
    device_map="auto",
)
model = prepare_model_for_kbit_training(model)   # enables grad checkpointing etc.
model = get_peft_model(model, LoraConfig(
    r=16, lora_alpha=32, lora_dropout=0.05,
    target_modules="all-linear", task_type="CAUSAL_LM",
))
# In TrainingArguments / SFTConfig, use a paged optimiser:
#   optim="paged_adamw_8bit"` }
          ],
          tips: [
            "The demo uses evenly spaced INT4 levels for simplicity; real **NF4** uses normal-distribution quantiles, but the block-wise absmax idea is the same.",
            "Do not ship the 4-bit training base as your serving model by default. Merge the adapter into a bf16 base, then quantise with a serving method (AWQ, GPTQ, GGUF)."
          ],
          qa: [
            ["What is QLoRA and what are its three main ideas?", "**QLoRA** fine-tunes LoRA adapters while the frozen base model is stored in 4-bit. Its three ideas are:\n1) **NF4**, a 4-bit data type built for normally distributed weights;\n2) **double quantisation**, which also quantises the per-block scaling constants;\n3) **paged optimisers**, which move optimizer state to CPU memory during spikes.\nGradients pass through the dequantised 4-bit weights into bf16 adapters."],
            ["Why NF4 instead of plain INT4?", "Pre-trained weights are roughly **normally distributed**, with most values near zero. INT4 spaces its 16 levels evenly, wasting levels on rare large values. **NF4** places levels at normal quantiles so each level is used about equally, which gives lower error for the same 4 bits."],
            ["QLoRA vs LoRA: which do you pick?", "If the model fits in bf16 with room for activations, **LoRA** is faster and slightly simpler. If memory is the constraint (bigger model, smaller GPU), **QLoRA** trades some speed (dequantisation on every pass) for ~3–4× less weight memory with very little quality loss."],
            ["Can you merge a QLoRA adapter?", "Yes, but merge into a **bf16 copy** of the base, not the 4-bit one, otherwise you add rounding error. Then quantise the merged model for serving if needed."]
          ],
          hood: {
            impl: "Each linear layer keeps 4-bit codes plus per-block scales; at every forward pass a block is dequantised to bf16 just in time for the matmul.",
            diagram: `GPU memory during QLoRA
┌───────────────────────────────────────────────┐
│ Base weights: NF4 codes (4 bit) + block scales│ frozen
│   block scales: 8-bit, scales-of-scales fp32  │ double quant
├───────────────────────────────────────────────┤
│ LoRA A, B (bf16) + grads + Adam state         │ trainable
├───────────────────────────────────────────────┤
│ Activations (checkpointed)                    │
└──────────────────────────┬────────────────────┘
                           │ spike? page out
                           ▼
              ┌─────────────────────────┐
              │ CPU RAM: paged optimizer│
              └─────────────────────────┘
forward:  dequant(NF4 block) ─► bf16 matmul ─► + LoRA path`,
            points: [
              "Only the adapters receive optimizer updates; the 4-bit base is never written to.",
              "Memory overhead per parameter: 4 bits for codes plus about 0.127 bits for double-quantised scales."
            ]
          }
        },
        {
          id: "other-peft", t: "Other PEFT: prompt/prefix tuning, adapters, IA3, DoRA", level: "adv",
          tldr: "PEFT methods differ in where the trainable parameters live: input tokens, extra layers, scaling vectors or low-rank updates.",
          points: [
            "**Prompt tuning**: learn a few **virtual token embeddings** prepended to the input. Tiny (thousands of params), works well only on large models and simple tasks.",
            "**Prefix tuning**: learn prefix key/value vectors for **every layer's attention**, not just the input. More expressive than prompt tuning. **P-tuning** uses a small encoder to produce the prompt embeddings.",
            "**Adapters** (Houlsby-style): small bottleneck MLPs inserted after attention/FFN blocks. Good quality, but they add **sequential layers**, so inference latency goes up and they cannot be merged.",
            "**IA3**: learns vectors that **rescale** keys, values and FFN activations. Even fewer params than LoRA; mergeable.",
            "**DoRA**: splits each weight into **magnitude** and **direction**, applies LoRA to the direction and trains the magnitude separately. Often beats LoRA at the same rank; `use_dora=True` in PEFT.",
            "LoRA variants worth naming: **rsLoRA** (rank-stable scaling), **PiSSA** (init from principal singular vectors), **LoftQ** (init that reduces quantisation error)."
          ],
          table: {
            head: ["Method", "What is trained", "Mergeable?", "Notes"],
            rows: [
              ["LoRA", "Low-rank B·A per linear layer", "Yes", "Default choice"],
              ["DoRA", "Magnitude vector + LoRA on direction", "Yes", "Better at low rank, a bit slower to train"],
              ["IA3", "Scaling vectors on K, V, FFN", "Yes", "Fewest params"],
              ["Prompt tuning", "Virtual input token embeddings", "No (uses context)", "Needs large models"],
              ["Prefix tuning", "Per-layer key/value prefixes", "No (uses context)", "Takes context length"],
              ["Adapters", "Bottleneck layers inside blocks", "No", "Adds inference latency"]
            ]
          },
          tips: [
            "Prompt and prefix tuning consume part of the **context window** at every call. That's easy to forget when comparing costs."
          ],
          qa: [
            ["Difference between prompt tuning and prefix tuning?", "**Prompt tuning** learns soft embeddings only at the **input** layer. **Prefix tuning** learns key/value prefixes for **every attention layer**, so it can steer the model more strongly. Both keep the model frozen and both take context space at inference."],
            ["Why did LoRA largely replace adapter layers?", "Adapter layers sit **in series** inside each block, so they add latency at inference and cannot be folded into the weights. LoRA runs **in parallel** with the frozen weight and can be **merged**, giving zero extra latency, with similar or better quality."],
            ["What is DoRA and when would you use it?", "**DoRA (Weight-Decomposed LoRA)** writes each weight as magnitude × unit direction. It trains the magnitude directly and uses LoRA to update the direction. This behaves more like full fine-tuning and often helps at **low ranks**. I'd try it when LoRA quality plateaus and I can accept somewhat slower training."]
          ]
        }
      ]
    },
    {
      g: "Data and training",
      items: [
        {
          id: "dataset-format", t: "Dataset format, chat templates & loss masking", level: "basic",
          tldr: "Store examples as JSONL messages, render them with the model's own chat template, and compute loss only on the answers.",
          points: [
            "Common formats: **conversational** `{\"messages\": [{\"role\": \"user\", ...}, {\"role\": \"assistant\", ...}]}`, **prompt-completion** `{\"prompt\": ..., \"completion\": ...}`, and **preference** `{\"prompt\", \"chosen\", \"rejected\"}`.",
            "A **chat template** turns the list of messages into the exact token string the model was trained on, with role markers and special tokens (ChatML `<|im_start|>`, Llama 3 headers, etc.). Use `tokenizer.apply_chat_template`.",
            "Training and inference must use the **same template**. A mismatch is the most common reason a fine-tuned model “ignores” its training.",
            "**Loss masking**: set the labels of system/user tokens to `-100` (PyTorch's ignore index) so the model learns to write answers, not to predict the user's question.",
            "In TRL, prompt-completion datasets mask the prompt by default (`completion_only_loss`), and `assistant_only_loss=True` masks everything except assistant turns in chat data.",
            "**Packing** puts several short examples into one sequence to avoid wasted padding; it speeds up training a lot on short data."
          ],
          code: [
            { title: "Render a JSONL sample with a ChatML-style template", src: `import json

line = '{"messages": [{"role": "system", "content": "You are a support bot."}, {"role": "user", "content": "Reset my password"}, {"role": "assistant", "content": "Go to Settings > Security."}]}'
sample = json.loads(line)

def chatml(messages, add_generation_prompt=False):
    # ChatML-style template (Qwen uses this layout); each model has its own
    text = "".join(f"<|im_start|>{m['role']}\\n{m['content']}<|im_end|>\\n" for m in messages)
    if add_generation_prompt:
        text += "<|im_start|>assistant\\n"
    return text

print(chatml(sample["messages"]), end="")
print("---- inference prompt ----")
print(chatml(sample["messages"][:2], add_generation_prompt=True), end="")`, out: `<|im_start|>system
You are a support bot.<|im_end|>
<|im_start|>user
Reset my password<|im_end|>
<|im_start|>assistant
Go to Settings > Security.<|im_end|>
---- inference prompt ----
<|im_start|>system
You are a support bot.<|im_end|>
<|im_start|>user
Reset my password<|im_end|>
<|im_start|>assistant` },
            { title: "Loss masking with -100", src: `import math

IGNORE = -100                      # ignore_index of PyTorch cross-entropy
vocab = {"<user>": 1, "2+2": 7, "?": 9, "<assistant>": 3, "4": 21, "<eos>": 2}
prompt = ["<user>", "2+2", "?", "<assistant>"]
answer = ["4", "<eos>"]
input_ids = [vocab[t] for t in prompt + answer]
labels = [IGNORE] * len(prompt) + [vocab[t] for t in answer]   # mask prompt
print("input_ids:", input_ids)
print("labels:   ", labels)

# model's probability of the correct token at each position (toy numbers)
p_correct = [0.01, 0.02, 0.05, 0.10, 0.90, 0.80]
losses = [-math.log(p) for p in p_correct]

full = sum(losses) / len(losses)
kept = [l for l, lab in zip(losses, labels) if lab != IGNORE]
print(f"loss on all tokens:  {full:.3f}")
print(f"loss on answer only: {sum(kept) / len(kept):.3f} ({len(kept)} of {len(labels)} tokens)")`, out: `input_ids: [1, 7, 9, 3, 21, 2]
labels:    [-100, -100, -100, -100, 21, 2]
loss on all tokens:  2.357
loss on answer only: 0.164 (2 of 6 tokens)` },
            { title: "Use the tokenizer's real template", src: `from transformers import AutoTokenizer

tok = AutoTokenizer.from_pretrained("Qwen/Qwen3-0.6B")
messages = [
    {"role": "system", "content": "You are a support bot."},
    {"role": "user", "content": "Reset my password"},
]
# Training: render the full conversation (incl. assistant turn) as text
# Inference: add_generation_prompt=True appends the assistant header
prompt = tok.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
print(prompt)   # ends with the assistant header, ready for generation` }
          ],
          tips: [
            "Make sure the answer ends with the **end-of-turn / EOS token**. Without it the fine-tuned model may never stop generating.",
            "Don't hand-write templates in production; they differ per model family. Read them from the tokenizer."
          ],
          qa: [
            ["What is a chat template and why does it matter for fine-tuning?", "A **chat template** is a Jinja template stored with the tokenizer that converts role-based messages into one string with the model's special tokens. The model learned to respond after its own assistant marker.\nIf you train with one format and serve with another, the model sees an unfamiliar pattern and quality drops sharply, so you always use `apply_chat_template` in both places."],
            ["Why mask the prompt tokens in the loss?", "We want the model to learn **how to answer**, not to reproduce user questions or system prompts. Setting their labels to `-100` excludes them from the cross-entropy, so all gradient comes from the answer tokens. It also stops long prompts from dominating the loss."],
            ["What is packing and what is its risk?", "**Packing** concatenates several examples into one fixed-length sequence to remove padding and speed up training. The risk is **cross-contamination**: tokens can attend to a previous example. Good implementations reset attention at example boundaries (position IDs / flash-attention varlen)."]
          ]
        },
        {
          id: "data-quality", t: "Data quality: size, dedup, splits & synthetic data", level: "basic",
          tldr: "A small, clean, diverse dataset beats a large noisy one; always hold out an eval split.",
          points: [
            "**Quality > quantity**: the LIMA paper got strong results from about 1,000 carefully chosen examples. Hundreds of great examples beat tens of thousands of messy ones.",
            "Data should look like **real production traffic**: same input style, length, languages, edge cases, and the exact output format you want.",
            "Clean it: remove empty or wrong answers, PII and secrets, broken formatting, and **duplicates** (exact via hashing, near-duplicates via MinHash or embedding similarity).",
            "Split into **train / eval (and test)** before any tuning, with a fixed seed. Dedup **across** splits too, or eval scores will be inflated by leakage.",
            "**Synthetic data**: use a strong model to generate or rewrite examples (self-instruct, Evol-Instruct, distillation). Filter it with rules, an LLM judge, and human spot checks. Check the provider's terms first.",
            "Balance the classes/tasks, and include **refusals or \"I don't know\"** examples if you want that behaviour."
          ],
          code: { title: "Clean, dedup and split a JSONL dataset", src: `import hashlib, json, random, re

rows = [
    {"q": "How do I reset my password?", "a": "Settings > Security."},
    {"q": "how do I reset my  password ?", "a": "Settings > Security."},
    {"q": "Cancel my order", "a": "Open Orders and press Cancel."},
    {"q": "Where is my invoice?", "a": "Billing > Invoices."},
    {"q": "Change email", "a": ""},
    {"q": "Do you ship to Canada?", "a": "Yes, in 5-7 days."},
    {"q": "Refund status?", "a": "Refunds take 3-5 business days."},
]

def norm(text):
    return re.sub(r"[^a-z0-9 ]", "", re.sub(r"\\s+", " ", text.lower())).strip()

seen, clean = set(), []
for r in rows:
    if not r["a"].strip():
        continue                                   # drop empty answers
    key = hashlib.sha256(norm(r["q"]).encode()).hexdigest()
    if key in seen:
        continue                                   # drop near-exact duplicates
    seen.add(key)
    clean.append(r)

random.Random(42).shuffle(clean)                   # fixed seed = reproducible
cut = int(len(clean) * 0.8)
train, evals = clean[:cut], clean[cut:]
print(f"raw={len(rows)} clean={len(clean)} train={len(train)} eval={len(evals)}")
print(json.dumps({"messages": [{"role": "user", "content": train[0]["q"]},
                               {"role": "assistant", "content": train[0]["a"]}]}))`, out: `raw=7 clean=5 train=4 eval=1
{"messages": [{"role": "user", "content": "Do you ship to Canada?"}, {"role": "assistant", "content": "Yes, in 5-7 days."}]}` },
          tips: [
            "Read 50–100 random examples yourself before training. Most bad fine-tunes are visible in the data.",
            "Training only on synthetic data from one model can copy its mistakes and style quirks and reduce diversity."
          ],
          qa: [
            ["How much data do you need to fine-tune an LLM?", "It depends on the task. For style or format, **50–1,000 high-quality examples** are often enough; OpenAI's guide suggests starting with about 50 and measuring. Harder skills need thousands to tens of thousands. I start small, measure on a held-out eval, and add data where the eval shows errors."],
            ["How do you create a fine-tuning dataset when you have no labelled data?", "Options: mine **logs** of real user queries and have experts write or correct answers; use a strong model to **generate synthetic** answers (distillation) and filter them with rules, an LLM judge and human review; or convert existing documents/FAQs into Q&A pairs. Always keep a human-verified eval set."],
            ["Why is deduplication important?", "Duplicates make the model **over-weight and memorise** those examples, which wastes compute and pushes it toward overfitting. Duplicates between train and eval also **leak** answers and inflate the eval score, so you think the model is better than it is."]
          ]
        },
        {
          id: "hyperparameters", t: "Hyperparameters: LR, epochs, batch, warmup, accumulation", level: "mid",
          tldr: "Learning rate matters most; then epochs and effective batch size. Warmup and a decaying schedule keep training stable.",
          points: [
            "**Learning rate**: full FT ~`1e-5` to `2e-5`; LoRA/QLoRA ~`1e-4` to `2e-4`; DPO ~`5e-7` to `5e-6`. Too high → loss spikes or forgetting; too low → nothing changes.",
            "**Epochs**: 1–3 for SFT. More epochs on small data quickly lead to memorisation. Watch eval loss, not a fixed number.",
            "**Effective batch size** = per-device batch × gradient accumulation steps × number of GPUs. Typical 16–128 sequences.",
            "**Gradient accumulation** sums gradients over several micro-batches before one optimizer step, giving a big effective batch on small GPUs (more time, not more memory).",
            "**Warmup** ramps LR from ~0 over the first few % of steps so early large gradients don't wreck the pre-trained weights. Then decay (**cosine** or linear) to near zero.",
            "Also: **max sequence length** (memory grows with it), **weight decay** (0–0.1), **gradient clipping** (max norm 1.0), and a fixed **seed**."
          ],
          code: [
            { title: "Effective batch, steps, warmup and cosine schedule", src: `import math

examples, epochs = 12_000, 3
per_device, grad_accum, gpus = 4, 8, 2
effective = per_device * grad_accum * gpus
steps_per_epoch = math.ceil(examples / effective)
total = steps_per_epoch * epochs
warmup = int(0.03 * total)
print(f"effective batch={effective} steps/epoch={steps_per_epoch} total={total} warmup={warmup}")

peak = 2e-4                                # typical LoRA LR; full FT is ~1e-5

def lr_at(step):
    if step < warmup:                      # linear warmup from 0
        return peak * (step + 1) / warmup
    progress = (step - warmup) / (total - warmup)
    return peak * 0.5 * (1 + math.cos(math.pi * progress))   # cosine decay

for s in [0, warmup - 1, total // 2, total - 1]:
    print(f"step {s:>3}: lr={lr_at(s):.2e}")`, out: `effective batch=64 steps/epoch=188 total=564 warmup=16
step   0: lr=1.25e-05
step  15: lr=2.00e-04
step 282: lr=1.05e-04
step 563: lr=1.64e-09` },
            { title: "SFT with TRL + LoRA (needs trl, peft, datasets)", src: `from datasets import load_dataset
from peft import LoraConfig
from trl import SFTConfig, SFTTrainer

data = load_dataset("json", data_files="support.jsonl", split="train")
split = data.train_test_split(test_size=0.1, seed=42)

args = SFTConfig(
    output_dir="out/qwen-support-lora",
    num_train_epochs=3,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=8,      # effective batch = 4 * 8 * n_gpus
    learning_rate=2e-4,                 # LoRA; use ~1e-5 for full fine-tuning
    lr_scheduler_type="cosine",
    warmup_steps=20,
    max_length=2048,                    # longer samples are truncated
    packing=False,
    assistant_only_loss=True,           # loss only on assistant turns
    bf16=True,
    gradient_checkpointing=True,
    eval_strategy="steps", eval_steps=50,
    logging_steps=10, save_steps=50,
    load_best_model_at_end=True,        # keeps the checkpoint with best eval loss
    report_to="none",
)
trainer = SFTTrainer(
    model="Qwen/Qwen3-0.6B",
    args=args,
    train_dataset=split["train"],
    eval_dataset=split["test"],
    peft_config=LoraConfig(r=16, lora_alpha=32, target_modules="all-linear",
                           task_type="CAUSAL_LM"),
)
trainer.train()
trainer.save_model()                    # saves only the adapter (a few MB)` }
          ],
          tips: [
            "When you change the effective batch size a lot, re-tune LR. Bigger batches usually tolerate a higher LR.",
            "If loss is NaN or explodes early: lower LR, add warmup, check for fp16 overflow (switch to bf16), and check for bad samples."
          ],
          qa: [
            ["What is gradient accumulation and why use it?", "**Gradient accumulation** runs several forward/backward passes on micro-batches and adds their gradients, then does one optimizer step. It simulates a larger batch than fits in GPU memory. Effective batch = micro-batch × accumulation steps × GPUs. It costs time, not memory."],
            ["Why use learning-rate warmup?", "At the start, optimizer statistics (Adam's moment estimates) are unreliable and gradients can be large. A **warmup** of a few percent of steps ramps LR from near zero so the first updates don't damage the pre-trained weights, which makes training more stable."],
            ["Why is the LoRA learning rate much higher than for full fine-tuning?", "LoRA learns a small update that starts at zero and is scaled by alpha/r, through far fewer parameters. It needs bigger steps to move. Full FT moves billions of already-good weights, so a small LR (~1e-5) is needed to avoid wrecking them."],
            ["Loss went down fast and then flat at near zero after epoch 2. Good or bad?", "Probably **bad**: train loss near zero on a small dataset means the model is **memorising**. I'd check eval loss (likely rising), read sample generations for parroting, and use fewer epochs, a lower LR, more data or early stopping with `load_best_model_at_end`."]
          ]
        },
        {
          id: "forgetting-overfitting", t: "Catastrophic forgetting & overfitting", level: "mid",
          tldr: "Overfitting is memorising your data; catastrophic forgetting is losing skills the model had before.",
          points: [
            "**Overfitting signs**: train loss keeps falling while **eval loss rises**; the model repeats training answers word for word; it fails on slightly rephrased inputs.",
            "**Catastrophic forgetting signs**: the model gets worse at general chat, reasoning, coding or safety refusals that the base handled; it forces the trained format onto unrelated prompts.",
            "Fixes for overfitting: more and more diverse data, fewer epochs, lower LR, dropout, early stopping, smaller rank.",
            "Fixes for forgetting: use **PEFT** instead of full FT, lower LR, fewer steps, **mix in general instruction data** (replay, ~5–20%), and keep the KL/reference constraint in preference tuning.",
            "Measure both: a **task eval** (did we improve?) and a **regression eval** of general benchmarks and safety prompts (did we break anything?)."
          ],
          table: {
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["Eval loss rises while train loss falls", "Overfitting", "Fewer epochs, early stopping, more data"],
              ["Outputs copy training answers verbatim", "Memorisation", "Dedup, lower LR, more variety"],
              ["General skills or safety got worse", "Catastrophic forgetting", "LoRA, lower LR, mix in general data"],
              ["No change from base model", "Underfitting / setup bug", "Raise LR, check template, masking, adapter attached"],
              ["Never stops generating", "Missing EOS in training targets", "Append EOS / end-of-turn token"]
            ]
          },
          tips: [
            "A fine-tune can quietly remove safety behaviour even with harmless data. Always re-run a safety/red-team eval after fine-tuning."
          ],
          qa: [
            ["What is catastrophic forgetting and how do you prevent it?", "**Catastrophic forgetting** is when training on a new task overwrites weights that supported earlier skills, so general ability drops.\nTo reduce it: use **PEFT/LoRA** (base frozen), a lower LR and fewer steps, **replay** some general instruction data in the mix, and measure general benchmarks before and after."],
            ["How do you detect overfitting during fine-tuning?", "Track **eval loss** on a held-out split every N steps: if it bottoms out and climbs while train loss keeps falling, you are overfitting. Also sample generations: verbatim copies of training answers and failure on paraphrases are strong signs. Keep the checkpoint with the best eval score."],
            ["Your fine-tuned support bot answers every question, even 'write a poem', in the support JSON format. What happened?", "That is over-specialisation, a form of **forgetting**: the dataset contained only support cases, so the model learned that format is always correct. I'd add diverse general examples and some out-of-scope examples with the desired behaviour, lower the LR or epochs, and test with off-topic prompts."]
          ]
        }
      ]
    },
    {
      g: "Preference tuning and alignment",
      items: [
        {
          id: "rlhf", t: "RLHF pipeline: reward model + PPO", level: "adv",
          tldr: "RLHF trains a reward model on human comparisons, then uses PPO to make the policy maximise that reward without drifting too far.",
          points: [
            "Step 1, **SFT**: fine-tune on demonstrations to get a good starting policy.",
            "Step 2, **reward model (RM)**: humans rank pairs of answers; train a model (an LLM with a scalar head) to give the preferred answer a higher score using a **Bradley-Terry** pairwise loss.",
            "Step 3, **PPO**: the policy generates answers, the RM scores them, and PPO updates the policy to increase reward. A **KL penalty** against the frozen SFT (reference) model stops it from drifting into gibberish that fools the RM.",
            "PPO needs **four models** in memory: policy, reference, reward model and a **value (critic)** model. That's why it's expensive and hard to tune.",
            "**Reward hacking**: the policy finds outputs the RM scores highly but humans don't like (too long, flattering). The KL term and better RMs limit it.",
            "**RLAIF** replaces human labels with an AI judge (e.g. Constitutional AI). **RLVR** uses verifiable rewards like unit tests or exact math answers."
          ],
          tips: [
            "In TRL the PPO trainer now lives under the experimental namespace; most teams use DPO or GRPO instead."
          ],
          qa: [
            ["Walk me through RLHF.", "Three stages. **SFT** on demonstration data gives a base policy. Then collect human **comparisons** of answers and train a **reward model** to score them. Finally run **PPO**: sample answers from the policy, score them with the reward model, subtract a **KL penalty** to the SFT model, and update the policy to maximise that adjusted reward."],
            ["Why is there a KL penalty in RLHF?", "The reward model is only accurate near the data it was trained on. Without a constraint, the policy drifts to strange outputs that **exploit** the reward model (reward hacking) and lose fluency. The KL term to the reference model keeps the policy close to the SFT model."],
            ["What is reward hacking? Give an example.", "**Reward hacking** is when the policy maximises the proxy reward in ways the designers didn't intend. Classic examples: answers getting longer because the RM liked detail, excessive hedging or flattery, or code that special-cases tests when the reward is “tests pass”."]
          ],
          hood: {
            impl: "PPO-based RLHF keeps four networks: the trainable policy and value model, and the frozen reference and reward models.",
            diagram: `┌──────────────┐  demos    ┌──────────────┐
│  Base model  ├──────────►│  SFT model   │
└──────────────┘    SFT    └──────┬───────┘
                                  │ copy
        ┌─────────────────────────┼──────────────────┐
        ▼                         ▼                  ▼
┌──────────────┐          ┌──────────────┐   ┌──────────────┐
│ Policy (π)   │ samples  │ Reward model │   │ Reference    │
│  trainable   ├─────────►│ (from human  │   │ (frozen SFT) │
└──────▲───────┘ answers  │ comparisons) │   └──────┬───────┘
       │                  └──────┬───────┘          │
       │       reward r ─────────┘   KL(π‖ref) ─────┘
       │    objective = r − β·KL
       └──── PPO update (+ value/critic model for advantages)`,
            points: [
              "DPO removes the reward model and the sampling loop; GRPO removes the value model by using group averages as the baseline.",
              "Generation (sampling) dominates PPO/GRPO run time, which is why trainers often use vLLM for rollouts."
            ]
          }
        },
        {
          id: "dpo-family", t: "DPO, ORPO, KTO and GRPO compared", level: "adv",
          tldr: "DPO turns preference learning into a simple classification loss; ORPO, KTO and GRPO trade off data needs, models in memory and online sampling.",
          points: [
            "**DPO**: loss = `−log σ(β·[(log π(y⁺) − log π_ref(y⁺)) − (log π(y⁻) − log π_ref(y⁻))])`. It raises the chosen answer's likelihood relative to the reference and lowers the rejected one. No reward model, no sampling.",
            "**β** (default 0.1 in TRL) controls how far the policy may move from the reference: higher β keeps it closer.",
            "**ORPO**: adds an odds-ratio penalty to the normal SFT loss, so SFT and preference alignment happen in **one stage** with **no reference model**.",
            "**KTO**: needs only **unpaired** labels (this answer is good / bad), based on prospect theory. Useful when you have thumbs-up/down logs, not pairs.",
            "**GRPO** (DeepSeekMath, DeepSeek-R1): **online** RL. Sample G answers per prompt, score them with reward functions, and use `(r − mean) / std` within the group as the advantage. No critic model. Great with **verifiable rewards** (math, code, format).",
            "Typical pipeline today: SFT → DPO for chat quality/safety, or SFT → GRPO for reasoning with checkable answers."
          ],
          table: {
            head: ["Method", "Data", "Models in memory", "Online sampling?", "Best for"],
            rows: [
              ["PPO (RLHF)", "Prompts + reward model", "Policy, ref, RM, critic", "Yes", "Max control, big labs"],
              ["DPO", "Chosen / rejected pairs", "Policy + ref (or adapter off)", "No", "Simple, stable alignment"],
              ["ORPO", "Chosen / rejected pairs", "Policy only", "No", "SFT + alignment in one step"],
              ["KTO", "Single answers labelled good/bad", "Policy + ref", "No", "Thumbs-up/down feedback"],
              ["GRPO", "Prompts + reward functions", "Policy (+ ref if KL term used), no critic", "Yes", "Reasoning with verifiable rewards"]
            ]
          },
          code: [
            { title: "DPO loss on toy log-probabilities", src: `import math

def logsigmoid(x):
    return -math.log1p(math.exp(-x))

def dpo_loss(pc, pr, rc, rr, beta=0.1):
    # pc/pr: policy log-probs of chosen/rejected; rc/rr: reference log-probs
    margin = beta * ((pc - rc) - (pr - rr))
    return -logsigmoid(margin), margin

ref_c, ref_r = -42.0, -40.0          # reference slightly prefers the bad answer
cases = {
    "start (policy == ref)": (-42.0, -40.0),
    "chosen up, rejected down": (-38.0, -46.0),
    "wrong direction": (-45.0, -37.0),
}
for name, (pc, pr) in cases.items():
    loss, m = dpo_loss(pc, pr, ref_c, ref_r)
    print(f"{name:<25} margin={m:+.2f} loss={loss:.3f}")
print(f"loss at margin 0 is ln 2 = {math.log(2):.3f}")`, out: `start (policy == ref)     margin=+0.00 loss=0.693
chosen up, rejected down  margin=+1.00 loss=0.313
wrong direction           margin=-0.60 loss=1.037
loss at margin 0 is ln 2 = 0.693` },
            { title: "GRPO group-relative advantages", src: `import statistics

# G = 6 sampled answers to ONE math prompt, scored by a rule-based reward
answers = ["42", "41", "42", "I think 42", "40", "42"]
def reward(ans, truth="42"):
    return 1.0 if ans.strip() == truth else (0.5 if truth in ans else 0.0)

r = [reward(a) for a in answers]
mean, std = statistics.mean(r), statistics.pstdev(r)
adv = [(x - mean) / std for x in r]
print("rewards:   ", r)
print(f"mean={mean:.3f} std={std:.3f}")
print("advantages:", [round(a, 2) for a in adv])
print("no critic network needed; the group mean is the baseline")`, out: `rewards:    [1.0, 0.0, 1.0, 0.5, 0.0, 1.0]
mean=0.583 std=0.449
advantages: [0.93, -1.3, 0.93, -0.19, -1.3, 0.93]
no critic network needed; the group mean is the baseline` },
            { title: "DPO with TRL (needs trl, peft)", src: `from datasets import load_dataset
from peft import LoraConfig
from trl import DPOConfig, DPOTrainer

# rows look like {"prompt": [...], "chosen": [...], "rejected": [...]}
prefs = load_dataset("trl-lib/ultrafeedback_binarized", split="train")

trainer = DPOTrainer(
    model="my-org/qwen3-0.6b-sft",      # start from your SFT model
    args=DPOConfig(
        output_dir="out/qwen-dpo",
        beta=0.1,                       # strength of the pull to the reference
        learning_rate=5e-7,             # far lower than SFT
        per_device_train_batch_size=4,
        gradient_accumulation_steps=8,
        bf16=True,
    ),
    train_dataset=prefs,
    peft_config=LoraConfig(r=16, lora_alpha=32, target_modules="all-linear",
                           task_type="CAUSAL_LM"),
)   # with PEFT, the frozen base (adapter off) acts as the reference model
trainer.train()` },
            { title: "GRPO with a custom reward function (needs trl)", src: `import re
from datasets import load_dataset
from trl import GRPOConfig, GRPOTrainer

def format_reward(completions, **kwargs):
    # chat datasets give a list of messages per completion, plain ones a string
    texts = [c[0]["content"] if isinstance(c, list) else c for c in completions]
    return [1.0 if re.search(r"<answer>.*</answer>", t, re.S) else 0.0
            for t in texts]

trainer = GRPOTrainer(
    model="Qwen/Qwen2.5-0.5B-Instruct",
    reward_funcs=[format_reward],       # can mix functions and reward models
    args=GRPOConfig(output_dir="out/grpo", num_generations=8),
    train_dataset=load_dataset("trl-lib/DeepMath-103K", split="train"),
)
trainer.train()` }
          ],
          tips: [
            "Run SFT before DPO. DPO on a model that never produced answers like the chosen ones works poorly (distribution shift).",
            "DPO can lower the likelihood of **both** chosen and rejected answers while the margin grows. Watch the logged rewards/chosen and rewards/rejected, not just the loss.",
            "In current TRL, `SFTTrainer`, `DPOTrainer`, `KTOTrainer` and `GRPOTrainer` are in the main package; ORPO and PPO have moved to `trl.experimental`."
          ],
          qa: [
            ["Difference between RLHF (PPO) and DPO?", "**RLHF** trains a separate reward model and then runs online RL (PPO) with sampling, a critic and a KL penalty: four models and many hyperparameters.\n**DPO** shows that the same objective can be optimised directly with a **classification-style loss** on preference pairs, using the policy and a frozen reference only. It is simpler, cheaper and more stable, though online methods can still win when rewards are reliable."],
            ["What does β do in DPO?", "**β** scales the log-ratio margin and acts like the strength of the KL constraint. A **higher β** keeps the policy closer to the reference (conservative); a **lower β** lets it move further toward the preferences, with more risk of over-optimisation. 0.1 is the usual default."],
            ["Why did GRPO become popular for reasoning models?", "**GRPO** drops PPO's value model and uses the **group mean reward** of several samples for the same prompt as the baseline, which saves memory and is simple. Combined with **verifiable rewards** (correct final answer, passing tests, right format) it avoids a learned reward model, which is what DeepSeek-R1 used to train long reasoning."],
            ["You have thumbs-up/down feedback from production, not pairs. Which method?", "**KTO**, because it learns from unpaired desirable/undesirable labels. Alternatives: build pairs by matching an up-voted and down-voted answer for the same prompt and use DPO, or use the good answers for SFT."],
            ["Compare ORPO with DPO.", "Both use chosen/rejected pairs. **DPO** needs an SFT model first and a reference model during training. **ORPO** adds an odds-ratio term to the SFT loss so you do SFT and alignment **in one stage without a reference model**, saving compute and memory."]
          ]
        }
      ]
    },
    {
      g: "GPU memory, scale and tools",
      items: [
        {
          id: "gpu-memory", t: "GPU memory math, mixed precision & gradient checkpointing", level: "adv",
          tldr: "Training memory = weights + gradients + optimizer state + activations; precision, PEFT and checkpointing shrink each part.",
          points: [
            "**Inference** in bf16 needs ~**2 bytes per parameter** (8B ≈ 16 GB) plus the KV cache.",
            "**Full fine-tuning with AdamW in mixed precision** needs ~**16 bytes per parameter**: bf16 weights (2) + bf16 grads (2) + fp32 master weights (4) + Adam momentum and variance (4 + 4). 8B ≈ 128 GB before activations.",
            "**Mixed precision**: run matmuls in **bf16** (or fp16) for speed and memory while keeping fp32 master weights for accurate updates. Prefer **bf16**: same range as fp32, so no loss scaling; fp16 needs a loss scaler to avoid underflow.",
            "**Activations** grow with batch × sequence length × layers × hidden size. **Gradient checkpointing** stores only some activations and recomputes the rest in backward: much less memory for ~20–30% more compute.",
            "Other savers: **8-bit or paged optimisers**, **FlashAttention** (memory-efficient attention), shorter `max_length`, smaller micro-batch + gradient accumulation, and CPU offload.",
            "Rule of thumb: LoRA ≈ base weights in bf16 + small extra; QLoRA ≈ about a quarter of that for the base."
          ],
          code: { title: "Memory estimate: full FT vs LoRA vs QLoRA", src: `GB = 1e9
ADAM_MIXED = 2 + 2 + 4 + 8   # bf16 weight + bf16 grad + fp32 master + Adam m, v

def estimate(params_b, lora_m, method):
    p, lp = params_b * 1e9, lora_m * 1e6
    if method == "full":
        return p * ADAM_MIXED / GB
    if method == "lora":       # frozen bf16 base, only adapters train
        return (p * 2 + lp * ADAM_MIXED) / GB
    if method == "qlora":      # 4-bit NF4 base, ~0.516 bytes/param incl. constants
        return (p * 0.516 + lp * ADAM_MIXED) / GB

# LoRA r=16 on all linear layers: ~42M params for 8B, ~207M for 70B
for size, lora_m in ((8, 42), (70, 207)):
    row = "  ".join(f"{m}={estimate(size, lora_m, m):6.1f} GB" for m in ("full", "lora", "qlora"))
    print(f"{size:>2}B  {row}")
print("(weights + grads + optimizer only; activations come on top)")`, out: ` 8B  full= 128.0 GB  lora=  16.7 GB  qlora=   4.8 GB
70B  full=1120.0 GB  lora= 143.3 GB  qlora=  39.4 GB
(weights + grads + optimizer only; activations come on top)` },
          table: {
            head: ["Technique", "Saves", "Costs"],
            rows: [
              ["bf16 mixed precision", "~Half of weight/activation memory, faster", "Needs Ampere+ GPU for bf16"],
              ["Gradient checkpointing", "Most activation memory", "~20–30% slower"],
              ["8-bit / paged AdamW", "Optimizer state ~4×", "Tiny quality risk"],
              ["LoRA", "Grads + optimizer state for frozen weights", "Lower capacity"],
              ["4-bit base (QLoRA)", "~4× weight memory", "Slower, small quality loss"],
              ["ZeRO / FSDP sharding", "Splits states across GPUs", "Communication overhead"]
            ]
          },
          tips: [
            "OOM only on long samples? Sort or cap by length, lower `max_length`, or enable packing with proper boundaries rather than buying a bigger GPU."
          ],
          qa: [
            ["How much GPU memory do you need to fully fine-tune a 7B model?", "Roughly **16 bytes per parameter** with AdamW and mixed precision: 2 for bf16 weights, 2 for gradients, 4 for fp32 master weights and 8 for Adam's two moments. That's about **112 GB for 7B** before activations, so it needs several 80 GB GPUs with sharding, or tricks like 8-bit optimizers and offload. LoRA on the same model fits in ~16–24 GB; QLoRA in under 10 GB."],
            ["What is gradient checkpointing?", "**Gradient checkpointing** saves only some layer activations in the forward pass and **recomputes** the others during backward. In the common setup it keeps only the input of each transformer block and recomputes the inside of the block during backward. Activation memory drops a lot, at the cost of about one extra forward pass (often ~20–30% slower)."],
            ["bf16 vs fp16 for training?", "Both use 16 bits. **bf16** keeps fp32's 8 exponent bits, so it has the same **range** and rarely overflows or underflows; no loss scaling is needed. **fp16** has more mantissa precision but a small range, so it needs dynamic **loss scaling** and can produce NaNs. On modern GPUs (A100, H100, RTX 30xx+), bf16 is the default."]
          ]
        },
        {
          id: "distributed", t: "Multi-GPU: DeepSpeed ZeRO and FSDP", level: "adv",
          tldr: "ZeRO and FSDP shard optimizer state, gradients and weights across GPUs so each one holds only a slice.",
          points: [
            "**Data parallel (DDP)**: every GPU holds a full copy of model, grads and optimizer, and processes different batches. Simple but memory doesn't shrink.",
            "**ZeRO stage 1** shards the **optimizer state**; **stage 2** also shards **gradients**; **stage 3** also shards the **weights**, gathering each layer's weights just before use.",
            "**ZeRO-Offload / Infinity** move optimizer state or weights to CPU RAM or NVMe to fit even bigger models, at a speed cost.",
            "**PyTorch FSDP** (Fully Sharded Data Parallel) is PyTorch's native version of ZeRO-3; FSDP2 is the newer per-parameter sharding API. Hugging Face **Accelerate** can drive either DeepSpeed or FSDP from a config.",
            "**Tensor parallel** (split each matmul) and **pipeline parallel** (split layers across GPUs) are used for very large models, usually combined with sharding.",
            "For most LoRA/QLoRA jobs a single GPU or plain DDP is enough; sharding matters for full fine-tuning of 7B+ models."
          ],
          table: {
            head: ["Strategy", "Shards", "Memory per GPU", "Communication"],
            rows: [
              ["DDP", "Nothing", "Full model + grads + optimizer", "All-reduce grads"],
              ["ZeRO-1", "Optimizer state", "Lower", "Same as DDP"],
              ["ZeRO-2", "Optimizer + gradients", "Lower still", "Reduce-scatter grads"],
              ["ZeRO-3 / FSDP", "Optimizer + gradients + weights", "~1/N of everything", "Gather weights every layer"],
              ["+ CPU offload", "Moves states to CPU", "Lowest GPU use", "PCIe-bound, slower"]
            ]
          },
          code: { title: "DeepSpeed ZeRO-3 config used with HF Trainer (deepspeed=\"ds.json\")", lang: "json", src: `{
  "bf16": { "enabled": true },
  "zero_optimization": {
    "stage": 3,
    "offload_optimizer": { "device": "cpu" },
    "overlap_comm": true,
    "stage3_gather_16bit_weights_on_model_save": true
  },
  "gradient_accumulation_steps": "auto",
  "train_micro_batch_size_per_gpu": "auto",
  "gradient_clipping": "auto"
}` },
          tips: [
            "With ZeRO-3/FSDP, save checkpoints with consolidated 16-bit weights (or merge shards) so the result loads without the same GPU layout."
          ],
          qa: [
            ["Explain the ZeRO stages.", "**ZeRO** removes the duplication of data parallelism. **Stage 1** splits optimizer states across GPUs, **stage 2** also splits gradients, and **stage 3** also splits the parameters themselves, gathering each layer's weights on demand. Memory per GPU drops roughly with the number of GPUs, at the cost of more communication."],
            ["DeepSpeed vs FSDP?", "Both implement fully sharded data parallelism. **FSDP** is built into PyTorch and integrates cleanly with native tooling. **DeepSpeed** has more extras such as ZeRO-Offload to CPU/NVMe and its own optimizers. Through Accelerate or the HF Trainer you can switch between them with a config file; the choice is often about team familiarity and offload needs."],
            ["You must fully fine-tune a 70B model on 8×80 GB GPUs. Is it possible?", "Full FT needs about 16 bytes × 70B ≈ **1.1 TB** of states, but 8×80 GB is only 640 GB. With **ZeRO-3/FSDP plus CPU offload** of optimizer state, gradient checkpointing and bf16, it can fit but slowly. In practice I'd question the need: **QLoRA or LoRA** on the same hardware is far cheaper and usually good enough."]
          ],
          hood: {
            impl: "With ZeRO-3, GPU i stores only shard i of weights, gradients and optimizer state; full layers exist only briefly during compute.",
            diagram: `     ┌──────────────── full model state ─────────────────┐
     │  shard 0   │  shard 1   │  shard 2   │  shard 3   │
     └─────┬──────┴─────┬──────┴─────┬──────┴─────┬──────┘
           ▼            ▼            ▼            ▼
     ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
     │  GPU 0   │ │  GPU 1   │ │  GPU 2   │ │  GPU 3   │
     │ W0 G0 O0 │ │ W1 G1 O1 │ │ W2 G2 O2 │ │ W3 G3 O3 │
     └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘
          └────────────┴─────┬──────┴────────────┘
   forward:  all-gather layer W ─► compute ─► free W
   backward: all-gather W, compute G ─► reduce-scatter G
W = weights, G = gradients, O = optimizer state (each 1/4)`,
            points: [
              "Communication per step is about 1.5× DDP for ZeRO-3, so fast interconnect (NVLink, InfiniBand) matters.",
              "Prefetching the next layer's shards overlaps communication with compute."
            ]
          }
        },
        {
          id: "tools", t: "Tools: TRL, PEFT, Unsloth, Axolotl, OpenAI API", level: "basic",
          tldr: "Hugging Face TRL + PEFT is the standard code stack; Unsloth and Axolotl make it faster or config-driven; hosted APIs hide the GPUs.",
          points: [
            "**Transformers** loads models and tokenizers; **PEFT** adds LoRA/DoRA/IA3/prompt tuning; **bitsandbytes** gives 4/8-bit quantisation; **TRL** has trainers for SFT, DPO, KTO, GRPO, reward modelling and more.",
            "**Unsloth**: drop-in faster LoRA/QLoRA training with custom kernels, lower memory and good single-GPU notebooks.",
            "**Axolotl**: YAML-config wrapper around HF/PEFT/TRL/DeepSpeed/FSDP. Good for reproducible runs without writing training code. **LLaMA-Factory** and **torchtune** are similar options.",
            "**Hosted fine-tuning**: OpenAI, Google Vertex AI, AWS Bedrock, Together, Fireworks and others take a JSONL file and return a model ID. No infra, but limited control and you can't download weights.",
            "OpenAI's flow: upload JSONL (`purpose=\"fine-tune\"`), create a job with `model`, `training_file` and `method` (supervised; DPO and reinforcement also exist), then call the `ft:...` model. Note: OpenAI has announced it is **winding down** self-serve fine-tuning (no new users; job creation ends December 15, 2026), so check the current status.",
            "Track runs with W&B, MLflow or TensorBoard (`report_to=`), and push adapters to the Hugging Face Hub or a model registry."
          ],
          table: {
            head: ["Tool", "Type", "Strengths", "Trade-offs"],
            rows: [
              ["HF TRL + PEFT", "Python library", "Full control, every method, huge ecosystem", "You write and maintain code"],
              ["Unsloth", "Optimised library", "Faster, less memory on one GPU (custom kernels)", "Fewer models/setups supported"],
              ["Axolotl", "YAML config runner", "Reproducible, multi-GPU, many recipes", "Debugging goes through layers"],
              ["OpenAI / cloud APIs", "Hosted service", "No GPUs, simple JSONL, quick", "Closed weights, per-token cost, platform changes"]
            ]
          },
          code: { title: "OpenAI fine-tuning job (Python SDK)", src: `from openai import OpenAI

client = OpenAI()

# 1) upload JSONL: one {"messages": [...]} object per line, at least 10 lines
train = client.files.create(file=open("train.jsonl", "rb"), purpose="fine-tune")
val = client.files.create(file=open("val.jsonl", "rb"), purpose="fine-tune")

# 2) start the job (supervised is the default method)
job = client.fine_tuning.jobs.create(
    model="gpt-4.1-mini-2025-04-14",
    training_file=train.id,
    validation_file=val.id,
    method={"type": "supervised",
            "supervised": {"hyperparameters": {"n_epochs": 3}}},
)

# 3) poll; when done, job.fine_tuned_model is "ft:gpt-4.1-mini-...:org::id"
job = client.fine_tuning.jobs.retrieve(job.id)
print(job.status, job.fine_tuned_model)` },
          tips: [
            "Pin library versions in training projects. TRL and PEFT change argument names between releases (e.g. `max_seq_length` became `max_length`, `tokenizer` became `processing_class`)."
          ],
          qa: [
            ["What libraries would you use to fine-tune an open model?", "**Transformers** for model/tokenizer loading, **PEFT** for LoRA adapters, **bitsandbytes** for 4-bit QLoRA, **TRL** for the training loop (`SFTTrainer`, `DPOTrainer`, `GRPOTrainer`) and **Datasets** for data. For speed on one GPU I'd consider **Unsloth**; for config-driven multi-GPU runs, **Axolotl**."],
            ["Hosted fine-tuning API vs self-hosted open model?", "**Hosted** is fastest to start: upload JSONL, no GPU ops, and you get a model ID. But weights stay with the vendor, costs are per token for training and inference, and the platform can change or deprecate models.\n**Self-hosted** gives control over the model, data privacy and serving cost at scale, but you own the training and serving infrastructure."],
            ["What is the minimum OpenAI needs for a fine-tuning job?", "A JSONL file in the **chat format** (one `{\"messages\": [...]}` per line, at least 10 examples) uploaded with purpose `fine-tune`, a base `model` that supports fine-tuning and the `training_file` ID. Optional: validation file, hyperparameters (epochs, batch size, LR multiplier) and suffix."]
          ]
        }
      ]
    },
    {
      g: "Evaluate, deploy and cost",
      items: [
        {
          id: "evaluation", t: "Evaluating a fine-tuned model", level: "mid",
          tldr: "Compare against the base model on a held-out task set, general benchmarks and safety prompts, not just training loss.",
          points: [
            "Loss and perplexity on the eval split show training health, but they are **not** task quality.",
            "**Task metrics** on a held-out test set: exact match/F1 for extraction, accuracy for classification, JSON-schema validity, unit tests for code, ROUGE/BLEU only as weak signals.",
            "**LLM-as-a-judge** with a rubric and pairwise comparison (fine-tuned vs base) for open-ended answers. Calibrate it against human ratings.",
            "**Regression checks**: general benchmarks (e.g. MMLU-Pro, IFEval, GSM8K via `lm-evaluation-harness`) and a **safety** set, to catch forgetting.",
            "**Online**: A/B test or shadow traffic, and watch user feedback, latency and cost per request.",
            "Always compare against the **baseline** (best prompt on base model, and RAG if relevant) so you know fine-tuning was worth it."
          ],
          table: {
            head: ["What to check", "How", "Catches"],
            rows: [
              ["Training health", "Train vs eval loss curves", "Overfitting, bad LR"],
              ["Task quality", "Held-out test set + metrics", "Did it learn the task?"],
              ["Open-ended quality", "LLM judge + human spot checks", "Style, helpfulness"],
              ["General skills", "lm-evaluation-harness benchmarks", "Catastrophic forgetting"],
              ["Safety", "Red-team / refusal prompts", "Lost guardrails"],
              ["Production", "A/B test, feedback, latency, cost", "Real-world impact"]
            ]
          },
          tips: [
            "Make sure no eval example (or near-duplicate) leaked into training data.",
            "Evaluate with the **same chat template, system prompt and decoding settings** you will use in production."
          ],
          qa: [
            ["How do you evaluate a fine-tuned LLM?", "Start with a **held-out test set** from real traffic and task metrics (accuracy, exact match, schema validity, tests). Compare **fine-tuned vs base vs best prompt**. Add **LLM-as-a-judge** pairwise ratings for open-ended answers, checked against humans. Run **general and safety benchmarks** to catch forgetting. Finally A/B test online and track feedback, latency and cost."],
            ["Is lower eval loss always a better model?", "No. Loss measures how well the model predicts the reference tokens, not whether answers are correct or useful. A model can get lower loss by copying style while being wrong. Use loss to pick checkpoints and catch overfitting, and use **task metrics** to decide quality."],
            ["How do you check that fine-tuning didn't break general abilities?", "Run the same **general benchmark suite** (e.g. MMLU-Pro, IFEval, GSM8K with `lm-evaluation-harness`) and a **safety/refusal set** on both base and fine-tuned models and compare. Also try off-topic prompts manually. A drop of several points signals forgetting."]
          ]
        },
        {
          id: "quant-deploy", t: "Quantisation for deployment: GPTQ, AWQ, GGUF", level: "mid",
          tldr: "After fine-tuning, merge the adapter and quantise the model so it serves faster and on smaller GPUs or CPUs.",
          points: [
            "**Post-training quantisation (PTQ)** stores weights in 8/4-bit after training. Weight-only 4-bit cuts memory ~4× with small quality loss.",
            "**GPTQ**: layer-by-layer quantisation that uses a small **calibration set** and second-order (Hessian) information to minimise each layer's output error. Fast GPU kernels.",
            "**AWQ** (activation-aware weight quantisation): finds the ~1% most **salient weight channels** from activation statistics and scales them to protect them. Good accuracy, fast, popular in vLLM.",
            "**GGUF**: the llama.cpp file format with many quant types (`Q8_0`, `Q5_K_M`, `Q4_K_M`...). Runs on **CPU, Apple Silicon** and GPUs via llama.cpp, Ollama and LM Studio.",
            "Also: **FP8** on H100-class GPUs (near-lossless, fast), and bitsandbytes NF4/INT8 (easy, but usually slower for serving).",
            "Workflow: train LoRA → merge into **bf16** base → quantise → re-run your eval on the quantised model."
          ],
          table: {
            head: ["Method", "Bits", "Needs calibration data", "Runs on", "Typical use"],
            rows: [
              ["GPTQ", "4 / 3 / 8", "Yes (small)", "GPU", "GPU serving (vLLM, TGI)"],
              ["AWQ", "4", "Yes (small)", "GPU", "GPU serving, good accuracy"],
              ["GGUF (llama.cpp)", "2–8 (K-quants)", "Optional (imatrix)", "CPU, Mac, GPU", "Local / edge"],
              ["FP8", "8", "Optional", "Hopper/Ada+ GPUs", "High-throughput serving"],
              ["bitsandbytes NF4", "4", "No", "GPU", "QLoRA training, quick tests"]
            ]
          },
          code: { title: "Merge, convert to GGUF and quantise with llama.cpp", lang: "bash", src: `# 1) merge the LoRA adapter into the base (merge_and_unload) and save it
# 2) convert the HF checkpoint to GGUF with llama.cpp
python convert_hf_to_gguf.py out/qwen-support-merged \\
  --outfile qwen-support-f16.gguf --outtype f16

# 3) quantise to 4-bit "K-quant" (good size/quality trade-off)
./llama-quantize qwen-support-f16.gguf qwen-support-Q4_K_M.gguf Q4_K_M

# 4) run locally (llama.cpp, Ollama, LM Studio all read GGUF)
./llama-cli -m qwen-support-Q4_K_M.gguf -p "Reset my password"` },
          tips: [
            "Quantising after fine-tuning can undo small, subtle gains. Always re-evaluate; use a calibration set that looks like your fine-tuning data."
          ],
          qa: [
            ["GPTQ vs AWQ vs GGUF?", "**GPTQ** and **AWQ** are 4-bit methods for **GPU serving**. GPTQ minimises per-layer error using second-order information; AWQ protects the most important weight channels based on activations and is often slightly more accurate. **GGUF** is a file format for **llama.cpp**, with many quant levels, aimed at CPUs, Macs and local apps."],
            ["How do you deploy a LoRA fine-tuned model quantised?", "Merge the adapter into a **bf16** copy of the base (`merge_and_unload`), save it, then quantise with AWQ/GPTQ for vLLM or convert to GGUF for llama.cpp. Re-run the eval on the quantised model. Alternatively keep the adapter separate and serve it on a quantised base if the server supports that."],
            ["What is the difference between quantisation-aware training and post-training quantisation?", "**PTQ** quantises a finished model with little or no training, using a calibration set. **QAT** simulates quantisation during training so the model learns to be robust to it; better at very low bits but more expensive. QLoRA is neither exactly: it trains adapters **on top of** a quantised frozen base."]
          ]
        },
        {
          id: "adapters-serving", t: "Merging & serving adapters (vLLM multi-LoRA)", level: "mid",
          tldr: "Merge one adapter for maximum speed, or keep many adapters separate and route requests to them on one shared base model.",
          points: [
            "**Merged**: `W' = W + (alpha/r)·B·A`, saved as a normal model. Zero overhead, but one full model per task.",
            "**Unmerged multi-adapter**: one base model in GPU memory plus many small adapters. Each request picks its adapter. Hundreds of customers or tasks can share one GPU.",
            "**vLLM**: start with `enable_lora=True`; pass a `LoRARequest(name, id, path)` per request, or start the OpenAI-compatible server with `--lora-modules name=path`. Requests then use the adapter name as `model`.",
            "Batched multi-LoRA kernels (S-LoRA / Punica style) let requests for **different adapters run in the same batch**. Limits: `max_loras` per batch and `max_lora_rank`.",
            "Adapters can also be loaded at runtime (`/v1/load_lora_adapter` with `VLLM_ALLOW_RUNTIME_LORA_UPDATING=True`); vLLM warns to use this only in trusted environments.",
            "In PEFT you can hold several adapters (`load_adapter`, `set_adapter`) and even combine them (`add_weighted_adapter`), or merge with methods like TIES/DARE."
          ],
          code: [
            { title: "Merging = same output as adapter path (toy 3×3)", src: `def matmul(X, Y):
    return [[sum(a * b for a, b in zip(row, col)) for col in zip(*Y)] for row in X]

def add(X, Y, s=1.0):
    return [[x + s * y for x, y in zip(rx, ry)] for rx, ry in zip(X, Y)]

W = [[1.0, 0.0, 2.0], [0.0, 1.0, 0.0], [3.0, 0.0, 1.0]]   # frozen 3x3
A = [[0.5, 0.0, 1.0]]                                        # r=1, shape 1x3
B = [[0.0], [0.0], [0.0]]                                    # 3x1, starts at zero
x = [[1.0], [2.0], [3.0]]
r, alpha = 1, 2
scale = alpha / r

print("at init, BA == 0:", matmul(B, A) == [[0.0] * 3] * 3)

B = [[0.2], [0.0], [-0.4]]                                   # after "training"
delta = matmul(B, A)
y_adapter = add(matmul(W, x), matmul(delta, x), scale)       # W x + s * B A x
W_merged = add(W, delta, scale)                              # W' = W + s * B A
y_merged = matmul(W_merged, x)
print("adapter path:", [round(v[0], 2) for v in y_adapter])
print("merged path: ", [round(v[0], 2) for v in y_merged])
print("rank of delta:", r, "| params W:", 9, "| params A+B:", 3 + 3)`, out: `at init, BA == 0: True
adapter path: [8.4, 2.0, 3.2]
merged path:  [8.4, 2.0, 3.2]
rank of delta: 1 | params W: 9 | params A+B: 6` },
            { title: "PEFT: switch adapters or merge one", src: `import torch
from transformers import AutoModelForCausalLM
from peft import PeftModel

base = AutoModelForCausalLM.from_pretrained("Qwen/Qwen3-0.6B", dtype=torch.bfloat16)
model = PeftModel.from_pretrained(base, "out/qwen-support-lora", adapter_name="support")

# Option 1: keep adapters separate and switch per request/task
model.load_adapter("out/qwen-legal-lora", adapter_name="legal")
model.set_adapter("legal")

# Option 2: bake one adapter into the weights (W' = W + scale * B @ A)
model.set_adapter("support")
merged = model.merge_and_unload()       # plain transformers model, no PEFT layers
merged.save_pretrained("out/qwen-support-merged")` },
            { title: "vLLM offline multi-LoRA", src: `from vllm import LLM, SamplingParams
from vllm.lora.request import LoRARequest

llm = LLM(model="Qwen/Qwen3-0.6B", enable_lora=True, max_loras=4, max_lora_rank=16)
params = SamplingParams(temperature=0, max_tokens=128)

# LoRARequest(name, globally unique int id, path); one base model in GPU memory
support = LoRARequest("support", 1, "out/qwen-support-lora")
legal = LoRARequest("legal", 2, "out/qwen-legal-lora")

print(llm.generate(["Reset my password"], params, lora_request=support))
print(llm.generate(["Summarise clause 4"], params, lora_request=legal))` },
            { title: "vLLM OpenAI-compatible server with adapters", lang: "bash", src: `# OpenAI-compatible server: each adapter is exposed as its own "model" name
vllm serve Qwen/Qwen3-0.6B \\
  --enable-lora \\
  --lora-modules support=out/qwen-support-lora legal=out/qwen-legal-lora \\
  --max-loras 4 --max-lora-rank 16

curl http://localhost:8000/v1/completions -H "Content-Type: application/json" \\
  -d '{"model": "support", "prompt": "Reset my password", "max_tokens": 64}'` }
          ],
          tips: [
            "An adapter only works on the **exact base model** (same architecture and weights version) it was trained on.",
            "Set `max_lora_rank` to at least your largest adapter rank, or loading fails."
          ],
          qa: [
            ["Should you merge LoRA adapters before serving?", "It depends on how many tasks you serve. With **one task** and high traffic, merge: no extra compute and simpler deployment. With **many tasks or tenants**, keep adapters separate and use a multi-LoRA server like vLLM, so one base model in GPU memory serves all of them and new adapters deploy in seconds."],
            ["How does vLLM serve many LoRA adapters efficiently?", "It keeps **one copy of the base weights** and loads adapters into GPU slots (with more cached in CPU memory). Custom batched kernels apply the right adapter to each request, so requests for different adapters share one batch. You set limits like `max_loras` and `max_lora_rank`."],
            ["A customer-specific SaaS feature needs 200 fine-tuned variants. Design it.", "Train one **LoRA adapter per customer** on a shared base (QLoRA keeps training cheap). Store adapters in object storage with a registry (customer → adapter, base version, eval score). Serve with **vLLM multi-LoRA**: the gateway maps the tenant to an adapter name, hot adapters stay on GPU and cold ones load on demand. Gate each new adapter on an eval before routing traffic, and retrain all adapters when the base model changes."]
          ]
        },
        {
          id: "cost", t: "Cost of fine-tuning", level: "basic",
          tldr: "Training cost scales with tokens × epochs × model size, but data work and serving usually cost more than the training run.",
          points: [
            "**Trained tokens** = examples × average tokens × epochs. Hosted APIs bill on this; self-hosted cost is GPU-hours.",
            "Training compute grows roughly with **6 × parameters × tokens** FLOPs for full training; LoRA saves memory, not most of the forward/backward compute.",
            "A small LoRA/QLoRA SFT on an 8B model often costs **single to low double-digit dollars** of GPU time. The real costs are **data collection, labelling and evaluation**.",
            "**Serving** is the ongoing cost: a dedicated GPU 24/7, or per-token prices for hosted fine-tuned models (often higher than the base model's price).",
            "Savings: start with a smaller model, QLoRA, packing, shorter sequences, fewer epochs, spot GPUs, and multi-LoRA serving instead of one GPU per variant.",
            "Break-even: fine-tuning a small model pays off when it replaces many calls to a large model or cuts very long prompts."
          ],
          code: { title: "Back-of-envelope cost estimate (example prices)", src: `examples, avg_tokens, epochs = 2_000, 600, 3
trained_tokens = examples * avg_tokens * epochs
print(f"trained tokens: {trained_tokens:,}")

price_per_m = 25.0                        # example hosted price, USD per 1M tokens
print(f"hosted training: \${trained_tokens / 1e6 * price_per_m:,.2f}")

tokens_per_sec, gpu_hour = 2_500, 2.50    # one rented GPU doing QLoRA on ~8B
hours = trained_tokens / tokens_per_sec / 3600
print(f"self-hosted training: {hours:.1f} GPU-hours = \${hours * gpu_hour:,.2f}")

print(f"serving 1 dedicated GPU for 30 days: \${gpu_hour * 24 * 30:,.2f}")`, out: `trained tokens: 3,600,000
hosted training: $90.00
self-hosted training: 0.4 GPU-hours = $1.00
serving 1 dedicated GPU for 30 days: $1,800.00` },
          tips: [
            "Prices here are placeholders for the math. Check the current provider and GPU prices before quoting numbers."
          ],
          qa: [
            ["How would you estimate the cost of a fine-tuning project?", "Compute **trained tokens** (examples × tokens × epochs) and multiply by the hosted price, or divide by measured tokens/second to get GPU-hours. Then add **data** (labelling, synthetic generation), **eval runs**, **experiments** (usually several runs), and monthly **serving** cost. Serving and data usually dominate."],
            ["When does fine-tuning save money compared to prompting a big model?", "When volume is high and a **smaller fine-tuned model** can match the big model's quality on the task, or when fine-tuning removes thousands of prompt tokens per call. Compare cost per 1,000 requests including hosting; at low volume, a prompt on a hosted model is usually cheaper."],
            ["Does LoRA reduce training compute?", "Not by much. The forward and backward passes still go through the **whole** model. LoRA mainly cuts **memory** (no gradients or optimizer state for frozen weights), which lets you use fewer or smaller GPUs and bigger batches. QLoRA saves even more memory but adds dequantisation compute."]
          ]
        }
      ]
    }
  ]
});
