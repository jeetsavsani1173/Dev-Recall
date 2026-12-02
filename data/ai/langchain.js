/* Dev Recall — LangChain & LangGraph interview cheat sheet.
   Sources consulted: docs.langchain.com (LangChain v1 release notes and migration guide, agents,
   middleware, models, structured output, tools, retrieval, multi-agent, LangGraph graph API,
   persistence, interrupts, streaming), python.langchain.com API reference, LangSmith docs, and
   common GenAI interview question lists (GeeksforGeeks, InterviewBit, GitHub LLM interview repos).
   Written in our own words. LangChain is not installed here, so framework snippets have no `out`.
   Every snippet with `out` is pure-stdlib Python that imitates a concept, and it is executed by
   tools/check.mjs and must print exactly that output. */
DR.register({
  id: "langchain",
  module: "ai",
  title: "LangChain & LangGraph",
  sub: "LCEL, tools, agents, RAG, memory, graphs, checkpoints and LangSmith",
  lang: "py",
  intro: "GenAI interviews use LangChain to check that you can **build real LLM apps**, not just call an API. Expect questions on the package layout, LCEL and Runnables, structured output, tool calling, `create_agent` and middleware, RAG, and memory. For agent roles they go deeper into **LangGraph**: state and reducers, conditional edges, checkpointers and threads, interrupts, streaming and multi-agent design. All code targets **LangChain 1.x / LangGraph 1.x**. Snippets marked with output are small stdlib Python models of the idea, so you can see what the framework does under the hood. Read the 15-minute list first, then use Quiz mode.",
  quick: [
    "**LangChain** = standard interfaces (chat models, tools, retrievers) + `create_agent`. **LangGraph** = low-level runtime for stateful graphs (state, loops, checkpoints, interrupts). **LangSmith** = tracing, evals and deployment.",
    "Packages: `langchain-core` (base abstractions, LCEL), `langchain` (agents, `init_chat_model`), partner packages like `langchain-openai`, `langchain-community` (third-party integrations), `langchain-text-splitters`, and `langchain-classic` for legacy chains.",
    "v1 (Oct 2025) slimmed `langchain` down: old chains, `LLMChain`, `ConversationChain`, memory classes and `langchain.retrievers` moved to **`langchain-classic`**. Python 3.10+ is required.",
    "Chat models take a list of messages (`SystemMessage`, `HumanMessage`, `AIMessage`, `ToolMessage`) and return an `AIMessage`. `init_chat_model(\"provider:model\")` picks a provider from a string.",
    "Everything is a **Runnable** with `invoke / batch / stream` and async twins `ainvoke / abatch / astream`. The `|` operator builds a `RunnableSequence` (LCEL).",
    "A dict inside a chain becomes **RunnableParallel**. `RunnablePassthrough` forwards the input; `.assign(...)` adds keys; `RunnableLambda` wraps a plain function.",
    "Prefer `model.with_structured_output(PydanticModel)` over prompt-based parsing. It uses native tool calling or JSON schema mode, and `include_raw=True` keeps the raw message.",
    "Tool calling: `@tool` turns a typed function plus docstring into a schema. `bind_tools` sends schemas; the model returns `ai.tool_calls`; you run them and send back `ToolMessage`s.",
    "`create_agent(model, tools, system_prompt=...)` is the v1 agent. It replaces `langgraph.prebuilt.create_react_agent` (`prompt=` became `system_prompt=`). It runs on LangGraph.",
    "**Middleware** hooks: `before_agent`, `before_model`, `wrap_model_call`, `wrap_tool_call`, `after_model`, `after_agent`. Built-ins include summarization, HITL, PII, call limits, fallbacks and retries.",
    "RAG pipeline: load → split (`RecursiveCharacterTextSplitter`) → embed → store (vector store) → retrieve (`as_retriever`) → generate with context and citations.",
    "Memory today = **graph state + checkpointer + `thread_id`** (short-term) and a **Store** with namespaces (long-term). The old `ConversationBufferMemory` family is legacy.",
    "LangGraph: `StateGraph(State)` → `add_node` → `add_edge` / `add_conditional_edges` from `START` to `END` → `compile(checkpointer=...)`. Nodes return **partial updates**; **reducers** merge them.",
    "Checkpoints are saved after every super-step per thread. They give memory, `get_state_history` time travel, fault tolerance and `interrupt()` human-in-the-loop (resume with `Command(resume=...)`).",
    "Stream modes: `values` (full state), `updates` (node deltas), `messages` (LLM tokens), `custom` (your events), plus `checkpoints`, `tasks`, `debug`. Use `subgraphs=True` to see nested graphs.",
    "Criticism: heavy abstractions, fast API churn and hard debugging. For one prompt plus one API call, the plain provider SDK is often better. Use LangGraph when you need state, loops, persistence or HITL."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "what-is-langchain", t: "What LangChain is & package layout", level: "basic",
          tldr: "LangChain is a framework of standard interfaces for LLM apps and agents; LangGraph is the runtime underneath, and LangSmith is the observability platform.",
          points: [
            "**LangChain** gives one interface over many model providers, tools, vector stores and retrievers, plus a ready agent (`create_agent`). Swap OpenAI for Anthropic by changing one string.",
            "**LangGraph** is a lower-level orchestration runtime. You model an app as a graph of nodes sharing **state**, with loops, branching, persistence, streaming and human-in-the-loop.",
            "**LangSmith** is a separate (framework-agnostic) platform for tracing, evaluation, prompt management and deployment.",
            "**v1.0** (Oct 2025) focused `langchain` on agents: `langchain.agents`, `langchain.messages`, `langchain.tools`, `langchain.chat_models`, `langchain.embeddings`. Legacy code moved to `langchain-classic`.",
            "Deep Agents (`deepagents`) is a higher-level harness on top of `create_agent` with planning, a virtual file system and subagents. Mention it only if asked about long-running agents."
          ],
          table: {
            title: "Package layout (Python)",
            head: ["Package", "What lives there", "Example import"],
            rows: [
              ["`langchain-core`", "Base types: messages, prompts, Runnables/LCEL, tools, output parsers, vector store interface", "`from langchain_core.prompts import ChatPromptTemplate`"],
              ["`langchain`", "Agents, middleware, `init_chat_model`, re-exports of core types", "`from langchain.agents import create_agent`"],
              ["Partner packages", "One provider each, versioned separately", "`from langchain_openai import ChatOpenAI`"],
              ["`langchain-community`", "Community-maintained integrations (loaders, stores, tools)", "`from langchain_community.document_loaders import PyPDFLoader`"],
              ["`langchain-text-splitters`", "Chunking utilities", "`from langchain_text_splitters import RecursiveCharacterTextSplitter`"],
              ["`langchain-classic`", "Legacy chains, memory classes, old retrievers, hub", "`from langchain_classic.chains import LLMChain`"],
              ["`langgraph`", "StateGraph, checkpointers, interrupts, Command/Send", "`from langgraph.graph import StateGraph`"]
            ]
          },
          tips: [
            "Interviewers like the split: **langchain-core is stable and light**; integrations live in their own packages so a provider update does not force a framework upgrade.",
            "Do not import from `langchain.chains` or `langchain.memory` in new code. In v1 they are gone from `langchain`; you need `langchain-classic`."
          ],
          qa: [
            ["What is LangChain and why would you use it?", "**LangChain** is an open-source framework that gives standard interfaces for chat models, prompts, tools, retrievers and agents. You use it to avoid vendor lock-in (swap providers with one string), to reuse many integrations, and to get a production-ready agent loop with `create_agent`.\nI would mention that it sits on **LangGraph** for durable execution and pairs with **LangSmith** for tracing and evals."],
            ["Difference between LangChain, LangGraph and LangSmith?", "**LangChain** is the high-level framework: integrations plus `create_agent`. **LangGraph** is the low-level runtime for stateful, looping graphs with checkpoints and interrupts; `create_agent` is built on it. **LangSmith** is a platform for tracing, evaluating and deploying, and works even without LangChain."],
            ["What changed in LangChain 1.0?", "Three big things. **`create_agent`** became the standard agent (replacing `create_react_agent`), customised through **middleware**. Messages gained standard **`content_blocks`** across providers. And the namespace was **slimmed**: legacy chains, memory and many retrievers moved to `langchain-classic`. It also needs Python 3.10+."],
            ["Why are integrations split into separate packages like langchain-openai?", "So each provider can be **versioned, tested and released independently**, and so `langchain-core` stays small and stable. You install only what you use, and a provider SDK change does not break the whole framework."]
          ]
        },
        {
          id: "chat-models-messages", t: "Chat models & messages", level: "basic",
          tldr: "A chat model takes a list of typed messages and returns an `AIMessage`; every provider looks the same through this interface.",
          points: [
            "Message types: `SystemMessage` (instructions), `HumanMessage` (user), `AIMessage` (model output, may hold `tool_calls`), `ToolMessage` (tool result, linked by `tool_call_id`).",
            "`init_chat_model(\"anthropic:claude-sonnet-4-6\", temperature=0)` builds a model from a string. Or construct a class like `ChatOpenAI(model=...)` directly.",
            "`AIMessage` carries `content`, `tool_calls`, `usage_metadata` (token counts) and `response_metadata` (provider details). In v1, `.content_blocks` gives a provider-neutral view (text, reasoning, tool calls, citations).",
            "`stream()` yields `AIMessageChunk`s that can be added (`a + b`) to rebuild the full message. `.text` gives the text part.",
            "Chat models are Runnables, so they also have `batch`, `ainvoke` and work inside LCEL chains.",
            "Plain dicts (`{\"role\": \"user\", \"content\": \"...\"}`) and `(role, text)` tuples are accepted as message input."
          ],
          code: { title: "Calling a chat model", src: `# pip install -U langchain langchain-anthropic
from langchain.chat_models import init_chat_model
from langchain.messages import SystemMessage, HumanMessage

model = init_chat_model("anthropic:claude-sonnet-4-6", temperature=0)

reply = model.invoke([
    SystemMessage("You are terse."),
    HumanMessage("Capital of France?"),
])                                   # -> AIMessage
print(reply.content)                 # "Paris."
print(reply.usage_metadata)          # input/output/total token counts

# Plain dicts work too (OpenAI-style roles)
model.invoke([{"role": "user", "content": "Hi"}])

# Token streaming: yields AIMessageChunk objects that can be added together
for chunk in model.stream("Write a haiku about graphs"):
    print(chunk.text, end="", flush=True)` },
          table: {
            title: "Message types",
            head: ["Class", "Role", "Key fields"],
            rows: [
              ["`SystemMessage`", "system", "`content`: instructions and persona"],
              ["`HumanMessage`", "user", "`content`: text or multimodal blocks"],
              ["`AIMessage`", "assistant", "`content`, `tool_calls`, `usage_metadata`"],
              ["`ToolMessage`", "tool", "`content`, `tool_call_id`, optional `artifact`"]
            ]
          },
          tips: [
            "Every `ToolMessage` must answer a `tool_call_id` from the previous `AIMessage`. Missing or orphaned tool results cause provider errors, often after aggressive history trimming.",
            "Set `temperature=0` for extraction and classification, and higher values for creative text."
          ],
          qa: [
            ["What are the main message types in LangChain?", "**SystemMessage** for instructions, **HumanMessage** for user input, **AIMessage** for model output (including `tool_calls`), and **ToolMessage** for tool results tied to a `tool_call_id`. A conversation is just a list of these."],
            ["What does init_chat_model give you over ChatOpenAI(...)?", "**`init_chat_model`** builds a model from a `\"provider:model\"` string, so the provider becomes configuration, not code. That makes A/B tests and fallbacks easy. The class constructor gives you all provider-specific options directly."],
            ["How do you get token usage from a call?", "Read **`usage_metadata`** on the returned `AIMessage`: input, output and total tokens. For cost tracking across a whole app, LangSmith aggregates this per trace."]
          ]
        },
        {
          id: "prompt-templates", t: "Prompt templates", level: "basic",
          tldr: "A prompt template turns a dict of variables into a list of messages, and it is a Runnable you can pipe into a model.",
          points: [
            "`ChatPromptTemplate.from_messages([(\"system\", \"...{x}...\"), (\"human\", \"{q}\")])` is the common form. `PromptTemplate` is the plain-string version.",
            "`MessagesPlaceholder(\"history\")` splices a list of earlier messages (chat history, agent scratchpad) into the prompt.",
            "`.partial(lang=\"English\")` pre-fills some variables. `input_variables` tells you what is still needed.",
            "Invoking a template returns a `PromptValue`; `.to_messages()` or `.to_string()` converts it.",
            "Templates use Python `str.format` syntax by default, so literal braces in JSON examples must be doubled: `{{` and `}}`."
          ],
          code: [
            { title: "ChatPromptTemplate (LangChain)", src: `from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder

prompt = ChatPromptTemplate.from_messages([
    ("system", "You are a {persona}. Answer in {lang}."),
    MessagesPlaceholder("history"),          # splice earlier messages here
    ("human", "{question}"),
])

english = prompt.partial(lang="English")     # pre-fill a variable

value = english.invoke({
    "persona": "patient tutor",
    "history": [("human", "hi"), ("ai", "hello!")],
    "question": "What is LCEL?",
})                                           # -> ChatPromptValue
value.to_messages()   # [SystemMessage, HumanMessage, AIMessage, HumanMessage]

chain = english | model                      # a prompt is a Runnable too` },
            { title: "What a chat prompt template does (stdlib model)", src: `# Mini ChatPromptTemplate: (role, template) pairs plus a history placeholder.
import string

class ChatPrompt:
    def __init__(self, messages, partials=None):
        self.messages = messages
        self.partials = partials or {}

    @property
    def input_variables(self):
        names = set()
        for role, tpl in self.messages:
            if role == "placeholder":
                names.add(tpl)
            else:
                names |= {f for _, f, _, _ in string.Formatter().parse(tpl) if f}
        return sorted(names - set(self.partials))

    def partial(self, **kw):
        return ChatPrompt(self.messages, {**self.partials, **kw})

    def invoke(self, values):
        values = {**self.partials, **values}
        out = []
        for role, tpl in self.messages:
            if role == "placeholder":
                out.extend(values.get(tpl, []))   # splice prior messages
            else:
                out.append((role, tpl.format(**values)))
        return out


prompt = ChatPrompt([
    ("system", "You are a {persona}. Answer in {lang}."),
    ("placeholder", "history"),
    ("human", "{question}"),
])
print(prompt.input_variables)
p2 = prompt.partial(lang="English")
print(p2.input_variables)
msgs = p2.invoke({
    "persona": "tutor",
    "history": [("human", "hi"), ("ai", "hello!")],
    "question": "What is LCEL?",
})
for role, text in msgs:
    print(role.ljust(6), text)`, out: `['history', 'lang', 'persona', 'question']
['history', 'persona', 'question']
system You are a tutor. Answer in English.
human  hi
ai     hello!
human  What is LCEL?` }
          ],
          tips: [
            "A JSON example inside a template must use `{{ }}`. Otherwise you get a `KeyError` about a missing variable.",
            "Keep user text in the **human** message, never formatted into the system prompt, to reduce prompt-injection impact."
          ],
          qa: [
            ["Why use a prompt template instead of an f-string?", "A **template** declares its input variables, validates them, supports partials and message placeholders, and is a **Runnable**. So it composes with `|`, traces cleanly in LangSmith, and can be versioned separately from code."],
            ["What is MessagesPlaceholder used for?", "It reserves a slot for a **list of messages** whose length varies, such as chat history or few-shot examples. At invoke time you pass the list under that variable name."]
          ]
        },
        {
          id: "structured-output", t: "Output parsers & structured output", level: "mid",
          tldr: "Use `with_structured_output(Schema)` to get validated objects from the model; output parsers are the older, prompt-based way.",
          points: [
            "**`model.with_structured_output(Schema)`** accepts a Pydantic model, `TypedDict` or JSON schema and returns parsed objects. It uses the provider's native tool calling or JSON-schema mode.",
            "`method=\"json_schema\"` uses strict provider schema mode where supported; `include_raw=True` returns `{raw, parsed, parsing_error}` for debugging.",
            "**Output parsers** (`StrOutputParser`, `JsonOutputParser`, `PydanticOutputParser`) parse text after the call. They rely on format instructions in the prompt, so they fail more often.",
            "`StrOutputParser` is still everywhere: it turns an `AIMessage` into a plain string at the end of an LCEL chain and streams text chunks.",
            "In agents, pass `response_format=Schema` to `create_agent`. The result lands in `result[\"structured_response\"]`, generated in the main loop (no extra LLM call).",
            "Repair parsers like `OutputFixingParser` and `RetryOutputParser` moved to `langchain-classic` in v1."
          ],
          code: [
            { title: "Structured output (LangChain)", src: `from pydantic import BaseModel, Field
from langchain_core.output_parsers import StrOutputParser

class Movie(BaseModel):
    """A movie the user asked about."""
    title: str
    year: int = Field(description="Release year")
    rating: float = Field(ge=0, le=10)

# 1) Preferred: let the provider enforce the schema (tool calling / JSON schema)
movie_llm = model.with_structured_output(Movie)
m = movie_llm.invoke("Tell me about Inception")     # -> Movie(title=..., year=2010, ...)

# Keep the raw AIMessage too (token usage, debugging bad parses)
raw_llm = model.with_structured_output(Movie, include_raw=True)
res = raw_llm.invoke("Tell me about Up")   # {"raw": AIMessage, "parsed": Movie, "parsing_error": None}

# 2) Plain text out of a chain
chain = prompt | model | StrOutputParser()           # AIMessage -> str` },
            { title: "What a parser + validator does (stdlib model)", src: `# What a JSON output parser + schema validation does with messy model text.
import json, re
from dataclasses import dataclass, fields

@dataclass
class Movie:
    title: str
    year: int
    rating: float

def parse_json(text):
    m = re.search(r"\`\`\`(?:json)?\\s*(.*?)\`\`\`", text, re.S)   # strip code fences
    return json.loads(m.group(1) if m else text)

def validate(cls, data):
    errors = []
    for f in fields(cls):
        if f.name not in data:
            errors.append(f.name + ": missing")
        elif not isinstance(data[f.name], f.type) and not (
            f.type is float and isinstance(data[f.name], int)
        ):
            errors.append(f.name + ": expected " + f.type.__name__)
    if errors:
        raise ValueError("; ".join(errors))
    return cls(**{f.name: data[f.name] for f in fields(cls)})

good = 'Sure! \`\`\`json\\n{"title": "Inception", "year": 2010, "rating": 9}\\n\`\`\`'
bad = '{"title": "Up", "year": "2009"}'

print(validate(Movie, parse_json(good)))
try:
    validate(Movie, parse_json(bad))
except ValueError as e:
    print("OutputParserException:", e)`, out: `Movie(title='Inception', year=2010, rating=9)
OutputParserException: year: expected int; rating: missing` }
          ],
          table: {
            title: "Getting structured data out of an LLM",
            head: ["Approach", "Reliability", "When"],
            rows: [
              ["Prompt + `JsonOutputParser`", "Lowest; model may add prose or break JSON", "Models without tool calling"],
              ["`with_structured_output` (tool calling)", "High; schema sent as a tool", "Default choice"],
              ["`with_structured_output(method=\"json_schema\")`", "Highest; provider enforces schema", "Supported providers, strict contracts"],
              ["`create_agent(response_format=...)`", "High; part of the agent loop", "Agent must finish with a typed answer"]
            ]
          },
          tips: [
            "Field `description`s in the Pydantic model are sent to the model. Good descriptions improve accuracy more than prompt tweaks.",
            "Even with schema enforcement, validate business rules (ranges, enums) yourself and handle refusals."
          ],
          qa: [
            ["Difference between an output parser and with_structured_output?", "An **output parser** post-processes free text, relying on format instructions in the prompt, so malformed output is common. **`with_structured_output`** sends the schema to the provider via tool calling or JSON-schema mode, so the model is constrained to produce valid structure. Prefer the second whenever the model supports it."],
            ["How do you debug a structured output call that sometimes fails?", "Use **`include_raw=True`** to get the raw `AIMessage` and the `parsing_error`, look at the trace in LangSmith, improve field descriptions, try `method=\"json_schema\"`, and add a retry or fallback model."],
            ["What does StrOutputParser actually do?", "It takes the model's `AIMessage` (or chunks) and returns just the **text content** as a string. It is the usual last step of a chain, and it streams token by token."]
          ]
        }
      ]
    },
    {
      g: "LCEL & Runnables",
      items: [
        {
          id: "lcel-runnables", t: "LCEL & the Runnable interface", level: "mid",
          tldr: "LCEL composes Runnables with `|`; every piece shares `invoke`, `batch`, `stream` and their async versions.",
          points: [
            "**Runnable** is the common interface: `invoke`, `batch`, `stream`, `ainvoke`, `abatch`, `astream`, `astream_events`. Prompts, models, parsers, retrievers, tools and graphs all implement it.",
            "**LCEL** (LangChain Expression Language) is the `|` syntax. `a | b | c` builds a `RunnableSequence`; output of one step is input of the next.",
            "Python functions and dicts are **coerced**: a function becomes `RunnableLambda`, a dict becomes `RunnableParallel`.",
            "`batch` runs inputs concurrently (thread pool for sync, `asyncio` for async). Control it with `config={\"max_concurrency\": n}`.",
            "**Streaming** passes chunks through steps that support it (model → `StrOutputParser`). A step that needs its full input (like a plain function) blocks the stream until it is done.",
            "`config` carries `tags`, `metadata`, `callbacks`, `run_name` and `configurable`. It flows to every child run, which is how LangSmith shows nested traces."
          ],
          code: [
            { title: "LCEL in LangChain", src: `from langchain_core.output_parsers import StrOutputParser

chain = prompt | model | StrOutputParser()     # RunnableSequence

chain.invoke({"topic": "vector DBs"})          # one input -> one output
chain.batch(                                   # many inputs, run in parallel
    [{"topic": "RAG"}, {"topic": "agents"}],
    config={"max_concurrency": 4},
)
for token in chain.stream({"topic": "LCEL"}):  # parser streams string chunks
    print(token, end="")

# Async twins: ainvoke / abatch / astream
answer = await chain.ainvoke({"topic": "LangGraph"})

# Per-call config: tags/metadata show up in LangSmith, callbacks get events
chain.invoke({"topic": "x"}, config={"tags": ["faq"], "run_name": "faq-chain"})` },
            { title: "A mini Runnable with the | operator (stdlib model)", src: `# A tiny LCEL clone: every step is a Runnable and \`|\` builds a sequence.
class Runnable:
    def invoke(self, x):
        raise NotImplementedError

    def batch(self, xs):
        return [self.invoke(x) for x in xs]

    def stream(self, x):
        yield self.invoke(x)          # default: one chunk

    def __or__(self, other):
        return Sequence(*steps_of(self), *steps_of(coerce(other)))

    def __ror__(self, other):         # lets \`dict | runnable\` work
        return Sequence(*steps_of(coerce(other)), *steps_of(self))


class Lambda(Runnable):
    def __init__(self, fn):
        self.fn = fn

    def invoke(self, x):
        return self.fn(x)


class Sequence(Runnable):
    def __init__(self, *steps):
        self.steps = steps

    def invoke(self, x):
        for step in self.steps:
            x = step.invoke(x)
        return x

    def stream(self, x):
        for step in self.steps[:-1]:
            x = step.invoke(x)
        yield from self.steps[-1].stream(x)   # only the last step streams


class Parallel(Runnable):
    def __init__(self, branches):
        self.branches = {k: coerce(v) for k, v in branches.items()}

    def invoke(self, x):
        return {k: r.invoke(x) for k, r in self.branches.items()}


def steps_of(r):                       # flatten nested sequences
    return r.steps if isinstance(r, Sequence) else (r,)


def coerce(obj):
    if isinstance(obj, Runnable):
        return obj
    if isinstance(obj, dict):
        return Parallel(obj)
    if callable(obj):
        return Lambda(obj)
    raise TypeError(obj)


class FakeLLM(Runnable):
    def invoke(self, prompt):
        return "ANSWER(" + prompt + ")"

    def stream(self, prompt):
        for word in self.invoke(prompt).split("("):
            yield word + "|"


prompt = Lambda(lambda d: "Q: {q} ctx={c}".format(q=d["question"], c=d["context"]))
retrieve = lambda q: "doc-about-" + q
chain = {"context": retrieve, "question": lambda q: q} | prompt | FakeLLM() | str.lower

print(type(chain).__name__, len(chain.steps))
print(chain.invoke("cats"))
print(chain.batch(["a", "b"]))
print(list(({"q": lambda q: q} | Lambda(lambda d: d["q"]) | FakeLLM()).stream("hi")))`, out: `Sequence 4
answer(q: cats ctx=doc-about-cats)
['answer(q: a ctx=doc-about-a)', 'answer(q: b ctx=doc-about-b)']
['ANSWER|', 'hi)|']` }
          ],
          tips: [
            "LCEL is great for **linear** pipelines. When you need loops, branching on state, retries per step or human approval, move to LangGraph instead of nesting `RunnableBranch`es.",
            "`await` inside a sync `invoke` path will not work. In async web servers use `ainvoke`/`astream` end to end."
          ],
          qa: [
            ["What is LCEL and why was it introduced?", "**LCEL** is a declarative way to compose Runnables with the `|` operator. Every chain built this way automatically gets **sync, async, batch and streaming** support, parallel steps, and tracing, without writing that plumbing per chain. It replaced the subclass-heavy `LLMChain` style."],
            ["Difference between invoke, batch and stream?", "**invoke** runs one input to one output. **batch** runs a list of inputs concurrently and returns a list. **stream** yields output chunks as they are produced, which improves perceived latency. Each has an async twin."],
            ["What is a Runnable?", "A **Runnable** is LangChain's unit of work with a standard interface (`invoke/batch/stream` + async). Because everything implements it, you can pipe any component into any other and get tracing and config propagation for free."],
            ["When does streaming break in a chain?", "When a step cannot work on chunks, for example a `RunnableLambda` that needs the whole string. That step **buffers** the full input, so tokens only start flowing after it. Put such steps before the model, or write a generator-based step."]
          ],
          hood: {
            impl: "`__or__` / `__ror__` on Runnable build a flat RunnableSequence; invoke walks the steps, passing one child config per step so traces nest.",
            diagram: `chain = {"ctx": retriever, "q": passthrough} | prompt | model | parser

 input "cats"
     │
     ▼
┌─────────────── RunnableParallel ───────────────┐
│ ctx: retriever("cats")  q: passthrough("cats") │  (run concurrently)
└───────────────────────┬────────────────────────┘
                        ▼ {"ctx": [...], "q": "cats"}
                 ┌─────────────┐
                 │   prompt    │  dict → PromptValue
                 └──────┬──────┘
                        ▼
                 ┌─────────────┐
                 │    model    │  → AIMessage (or chunks)
                 └──────┬──────┘
                        ▼
                 ┌─────────────┐
                 │   parser    │  → str (streams)
                 └─────────────┘`,
            points: [
              "Each step gets a child run with the parent's tags, metadata and callbacks, which is why LangSmith shows a neat tree.",
              "`dict | runnable` works because `dict.__or__` returns NotImplemented, so Python calls the Runnable's `__ror__`.",
              "Stream of a sequence invokes every step except the streaming tail normally, unless the steps implement `transform` to process chunks."
            ]
          }
        },
        {
          id: "runnable-composition", t: "RunnableParallel, Passthrough, Lambda & resilience", level: "mid",
          tldr: "The building blocks for non-trivial chains: fan out, pass input through, add keys, wrap functions, retry and fall back.",
          points: [
            "**RunnableParallel** runs branches on the same input and returns a dict. A dict literal in a chain is turned into one.",
            "**RunnablePassthrough** returns its input unchanged; typical use is forwarding the question next to retrieved context.",
            "**`.assign(key=runnable)`** keeps the input dict and adds computed keys, useful to return answer **and** sources.",
            "**RunnableLambda** wraps a normal function (sync or async) so it can be piped and traced.",
            "**`with_retry(stop_after_attempt=3)`** retries transient errors; **`with_fallbacks([backup])`** tries other Runnables in order when one fails.",
            "`RunnableBranch` and routing functions exist, but complex routing is clearer as a LangGraph conditional edge."
          ],
          code: [
            { title: "Composition in LangChain", src: `from langchain_core.runnables import (
    RunnableParallel, RunnablePassthrough, RunnableLambda,
)

def format_docs(docs):
    return "\\n\\n".join(d.page_content for d in docs)

# The dict is coerced into a RunnableParallel: both branches get the same input
rag_chain = (
    {"context": retriever | RunnableLambda(format_docs),
     "question": RunnablePassthrough()}
    | prompt
    | model
    | StrOutputParser()
)
rag_chain.invoke("What is the refund window?")

# Return sources alongside the answer: keep inputs, add a key with .assign
with_sources = RunnableParallel(
    docs=retriever, question=RunnablePassthrough()
).assign(answer=(lambda x: {"context": format_docs(x["docs"]),
                            "question": x["question"]})
                | prompt | model | StrOutputParser())

# Resilience
safe_model = model.with_retry(stop_after_attempt=3).with_fallbacks([backup_model])` },
            { title: "assign, retry and fallbacks (stdlib model)", src: `# How RunnablePassthrough.assign, with_fallbacks and with_retry behave.
class R:
    def __init__(self, fn, name):
        self.fn, self.name = fn, name

    def invoke(self, x):
        return self.fn(x)

    def assign(self, **fields):         # keep the input dict, add new keys
        return R(lambda d: {**d, **{k: f(d) for k, f in fields.items()}}, "assign")

    def with_retry(self, attempts):
        def run(x):
            for i in range(1, attempts + 1):
                try:
                    return self.invoke(x)
                except Exception as e:
                    print("  retry", i, "failed:", e)
            raise RuntimeError(self.name + " gave up")
        return R(run, self.name + "+retry")

    def with_fallbacks(self, others):
        def run(x):
            for r in [self] + others:
                try:
                    return r.invoke(x)
                except Exception as e:
                    print("  fallback from", r.name, "->", type(e).__name__)
            raise RuntimeError("all failed")
        return R(run, self.name + "+fallbacks")


passthrough = R(lambda x: x, "passthrough")
add_len = passthrough.assign(n=lambda d: len(d["q"]), upper=lambda d: d["q"].upper())
print(add_len.invoke({"q": "rag"}))

def flaky(prompt):
    raise TimeoutError("primary down")

primary = R(flaky, "gpt-big").with_retry(2)
backup = R(lambda p: "backup says: " + p, "small-model")
print(primary.with_fallbacks([backup]).invoke("hi"))`, out: `{'q': 'rag', 'n': 3, 'upper': 'RAG'}
  retry 1 failed: primary down
  retry 2 failed: primary down
  fallback from gpt-big+retry -> RuntimeError
backup says: hi` }
          ],
          table: {
            title: "Runnable primitives",
            head: ["Primitive", "Input → output", "Typical use"],
            rows: [
              ["`RunnableParallel`", "x → {k: branch(x)}", "Fetch context and pass question together"],
              ["`RunnablePassthrough`", "x → x", "Keep the original input"],
              ["`RunnablePassthrough.assign`", "dict → dict + new keys", "Add answer next to docs"],
              ["`RunnableLambda`", "x → f(x)", "Formatting, light glue code"],
              ["`with_retry`", "same", "Rate limits, timeouts"],
              ["`with_fallbacks`", "same", "Backup model or provider"]
            ]
          },
          tips: [
            "Put retries **inside** fallbacks (retry the primary, then fall back), not the other way round.",
            "Fallback models must accept the same input type; a fallback on a chat model will not fix a broken prompt."
          ],
          qa: [
            ["How do you return the retrieved sources together with the answer?", "Use **`RunnableParallel`** to compute `docs` and keep `question`, then **`.assign(answer=...)`** to add the generated answer. The output dict has docs, question and answer, so the UI can show citations."],
            ["Difference between RunnablePassthrough and RunnableLambda?", "**RunnablePassthrough** returns its input as is (optionally adding keys with `.assign`). **RunnableLambda** runs your own function on the input. Both make plain values or functions usable in a chain."],
            ["How do you handle a provider outage in a chain?", "Wrap the model with **`with_retry`** for short transient failures and **`with_fallbacks`** to switch to another model or provider. In agents, the same is done with `ModelRetryMiddleware` and `ModelFallbackMiddleware`."]
          ]
        }
      ]
    },
    {
      g: "Tools & agents",
      items: [
        {
          id: "tools-tool-calling", t: "Tools & tool calling", level: "basic",
          tldr: "A tool is a function with a name, description and argument schema; the model asks for calls, your code runs them.",
          points: [
            "`@tool` (from `langchain.tools`) builds a tool from a typed function: name from the function, **description from the docstring**, args schema from type hints.",
            "`model.bind_tools([...])` sends the schemas with each request. The model replies with an `AIMessage` whose **`tool_calls`** list has `name`, `args` and `id`.",
            "The model never executes anything. **Your code** runs the tool and appends a `ToolMessage` with the matching `tool_call_id`, then calls the model again.",
            "Invoking a tool with a whole `ToolCall` dict returns a ready `ToolMessage`.",
            "`tool_choice` can force a specific tool or require any tool. Parallel tool calls are allowed by most providers.",
            "In v1, a parameter typed **`ToolRuntime`** is hidden from the model and gives the tool access to state, context, store and stream writer."
          ],
          code: [
            { title: "Tool calling by hand (LangChain)", src: `from langchain.tools import tool

@tool
def get_weather(city: str) -> str:
    """Get the current weather for a city."""   # docstring = tool description
    return weather_api(city)

print(get_weather.name, get_weather.args)    # schema inferred from type hints

model_with_tools = model.bind_tools([get_weather])
ai_msg = model_with_tools.invoke("Is it raining in Pune?")
print(ai_msg.tool_calls)
# [{'name': 'get_weather', 'args': {'city': 'Pune'}, 'id': 'call_1', 'type': 'tool_call'}]

messages = [{"role": "user", "content": "Is it raining in Pune?"}, ai_msg]
for call in ai_msg.tool_calls:
    messages.append(get_weather.invoke(call))   # ToolCall in -> ToolMessage out
final = model_with_tools.invoke(messages)       # model now answers in text

# Force a tool: model.bind_tools([get_weather], tool_choice="get_weather")` },
            { title: "The tool-calling loop (stdlib model)", src: `# The tool-calling loop that create_agent runs for you, with a fake model.
import inspect, json

def tool(fn):
    """Build a JSON-ish schema from the signature + docstring, like @tool."""
    sig = inspect.signature(fn)
    fn.schema = {
        "name": fn.__name__,
        "description": inspect.getdoc(fn),
        "parameters": {p: a.annotation.__name__ for p, a in sig.parameters.items()},
    }
    return fn

@tool
def get_weather(city: str) -> str:
    """Get current weather for a city."""
    return {"Pune": "31C sunny", "Oslo": "2C snow"}.get(city, "unknown")

@tool
def add(a: int, b: int) -> int:
    """Add two integers."""
    return a + b

TOOLS = {t.__name__: t for t in [get_weather, add]}
print(json.dumps(get_weather.schema))

def fake_model(messages):
    """Pretend LLM: asks for tools first, answers once results are present."""
    tool_msgs = [m for m in messages if m["role"] == "tool"]
    if not tool_msgs:
        return {"role": "ai", "content": "", "tool_calls": [
            {"id": "c1", "name": "get_weather", "args": {"city": "Pune"}},
            {"id": "c2", "name": "add", "args": {"a": 2, "b": 3}},
        ]}
    facts = ", ".join(m["content"] for m in tool_msgs)
    return {"role": "ai", "content": "Final: " + facts, "tool_calls": []}

messages = [{"role": "human", "content": "Weather in Pune, and 2+3?"}]
for step in range(5):                       # a recursion limit, in miniature
    ai = fake_model(messages)
    messages.append(ai)
    if not ai["tool_calls"]:
        break
    for call in ai["tool_calls"]:
        result = TOOLS[call["name"]](**call["args"])
        messages.append({"role": "tool", "tool_call_id": call["id"],
                         "content": str(result)})
        print("step", step, "ran", call["name"], call["args"], "->", result)
print(messages[-1]["content"])
print([m["role"] for m in messages])`, out: `{"name": "get_weather", "description": "Get current weather for a city.", "parameters": {"city": "str"}}
step 0 ran get_weather {'city': 'Pune'} -> 31C sunny
step 0 ran add {'a': 2, 'b': 3} -> 5
Final: 31C sunny, 5
['human', 'ai', 'tool', 'tool', 'ai']` }
          ],
          tips: [
            "The **docstring and argument names** are the prompt for tool selection. Vague docs cause wrong tool choices.",
            "Return errors as tool results (`\"error: city not found\"`) so the model can recover, instead of crashing the loop.",
            "Never let the model pass raw SQL or shell commands to a privileged tool without validation or human approval."
          ],
          qa: [
            ["How does tool calling work end to end?", "You **bind** tool schemas to the model. The model returns an `AIMessage` with **`tool_calls`** (name, args, id). Your code runs each tool and appends a **`ToolMessage`** with the same id. You call the model again with the full history, and repeat until it answers without tool calls. `create_agent` automates this loop."],
            ["Does the LLM execute the tool?", "No. The model only produces **structured arguments**. Execution happens in your process, which is why you control permissions, validation, timeouts and approval."],
            ["How does a tool get the current user id without the model seeing it?", "Add a **`ToolRuntime`** parameter (or use injected state/context). It is excluded from the schema the model sees, and LangChain fills it at run time from `context` or graph state."]
          ]
        },
        {
          id: "create-agent", t: "create_agent (LangChain v1)", level: "mid",
          tldr: "`create_agent` is the standard tool-calling agent: model + tools + system prompt, running as a LangGraph graph.",
          points: [
            "Signature basics: `create_agent(model, tools, system_prompt=..., middleware=[...], response_format=..., state_schema=..., context_schema=..., checkpointer=..., store=...)`.",
            "It runs the **ReAct-style loop**: call model → if `tool_calls`, run tools → feed results back → stop when the model answers without tool calls.",
            "Input and output are **state**: `{\"messages\": [...]}`. Read the answer from `result[\"messages\"][-1]`.",
            "Because it is a compiled LangGraph graph, you get streaming, checkpointers, interrupts and time travel for free.",
            "**Migration**: `langgraph.prebuilt.create_react_agent` → `langchain.agents.create_agent`; `prompt=` → `system_prompt=`; `pre_model_hook`/`post_model_hook` → middleware; `config[\"configurable\"]` context → `context=` with `context_schema`.",
            "Older `AgentExecutor` + `create_tool_calling_agent` patterns are legacy (now in `langchain-classic`)."
          ],
          code: { title: "A persistent agent", src: `from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver

agent = create_agent(
    model="anthropic:claude-sonnet-4-6",          # or an initialized chat model
    tools=[get_weather, search_docs],
    system_prompt="You are a helpful travel assistant. Be brief.",
    checkpointer=InMemorySaver(),                  # enables multi-turn memory
)

config = {"configurable": {"thread_id": "user-42"}}
result = agent.invoke(
    {"messages": [{"role": "user", "content": "Weather in Pune?"}]},
    config,
)
print(result["messages"][-1].content)     # state is returned: messages list

# Stream each step (model turn, tool results) as it happens
for chunk in agent.stream(
    {"messages": [{"role": "user", "content": "And in Oslo?"}]},
    config, stream_mode="updates",
):
    print(chunk)` },
          table: {
            title: "Agent APIs across versions",
            head: ["Era", "API", "Status"],
            rows: [
              ["0.1–0.2", "`AgentExecutor` + `create_*_agent`", "Legacy, `langchain-classic`"],
              ["0.3 / LangGraph 0.x", "`langgraph.prebuilt.create_react_agent`", "Deprecated in favour of `create_agent`"],
              ["1.x", "`langchain.agents.create_agent` + middleware", "Recommended"],
              ["Any", "Custom `StateGraph`", "When the flow is not a simple loop"]
            ]
          },
          tips: [
            "An agent without a checkpointer forgets everything between `invoke` calls. Pass the whole history yourself or add a checkpointer plus `thread_id`.",
            "Cap runaway loops with `ModelCallLimitMiddleware` / `ToolCallLimitMiddleware` or the graph `recursion_limit`."
          ],
          qa: [
            ["What is create_agent and what does it replace?", "**`create_agent`** is LangChain 1.x's standard agent factory: a model calling tools in a loop until done, built on LangGraph. It replaces **`langgraph.prebuilt.create_react_agent`** and the older `AgentExecutor`, and it is customised through **middleware** instead of hook parameters."],
            ["What is the ReAct pattern?", "**Reason + Act**: the model thinks about the next step, calls a tool (act), observes the result, and repeats until it can answer. Modern agents do this with native **tool calling** rather than parsing `Thought:/Action:` text."],
            ["When would you write a custom StateGraph instead of using create_agent?", "When the control flow is **not just a tool loop**: fixed multi-step workflows, parallel branches, explicit approval steps, several agents with routing, or deterministic validation between steps. `create_agent` can also be used as a node inside such a graph."]
          ]
        },
        {
          id: "middleware", t: "Agent middleware", level: "adv",
          tldr: "Middleware hooks into the agent loop before/after/around model and tool calls, which is how you do context engineering, guardrails and HITL.",
          points: [
            "**Node-style hooks** run at points and can return state updates: `before_agent`, `before_model`, `after_model`, `after_agent`. They can also `jump_to` `\"end\"`, `\"tools\"` or `\"model\"`.",
            "**Wrap-style hooks** surround a call and control the handler: `wrap_model_call` (swap model, tools, prompt; retry; cache) and `wrap_tool_call` (log, retry, block).",
            "Write them as decorators (`@before_model`, `@wrap_model_call`, `@dynamic_prompt`) or as an `AgentMiddleware` subclass with several hooks and config.",
            "Built-ins: `SummarizationMiddleware`, `HumanInTheLoopMiddleware`, `PIIMiddleware`, `ModelCallLimitMiddleware`, `ToolCallLimitMiddleware`, `ModelFallbackMiddleware`, `ModelRetryMiddleware`, `ToolRetryMiddleware`, `LLMToolSelectorMiddleware`, `TodoListMiddleware`, `ContextEditingMiddleware`.",
            "Middleware can add **state fields** (`state_schema`) and **tools**. Runtime context (user role, tenant) comes from `context_schema` + `invoke(..., context=...)`.",
            "Order matters: `before_*` hooks run in list order, `after_*` in reverse, and wrap hooks nest like onion layers (first in the list is outermost)."
          ],
          code: { title: "Mixing custom and built-in middleware", src: `from dataclasses import dataclass
from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver
from langchain.agents.middleware import (
    SummarizationMiddleware, HumanInTheLoopMiddleware, ModelCallLimitMiddleware,
    dynamic_prompt, wrap_tool_call, ModelRequest,
)

@dataclass
class Context:
    user_role: str

@dynamic_prompt                       # recomputes the system prompt per model call
def role_prompt(request: ModelRequest) -> str:
    if request.runtime.context.user_role == "beginner":
        return "Explain simply and avoid jargon."
    return "Be precise and technical."

@wrap_tool_call                       # wraps every tool execution
def log_tools(request, handler):
    print("calling", request.tool_call["name"])
    return handler(request)

agent = create_agent(
    model="anthropic:claude-sonnet-4-6",
    tools=[search_docs, send_email],
    context_schema=Context,
    middleware=[
        role_prompt,
        log_tools,
        SummarizationMiddleware(model="anthropic:claude-sonnet-4-6",
                                trigger={"tokens": 4000}),
        ModelCallLimitMiddleware(run_limit=10),
        HumanInTheLoopMiddleware(interrupt_on={"send_email": True}),
    ],
    checkpointer=InMemorySaver(),    # HITL needs a checkpointer to pause
)
agent.invoke({"messages": [...]}, config, context=Context(user_role="beginner"))` },
          table: {
            title: "Which hook for which job",
            head: ["Need", "Hook / middleware"],
            rows: [
              ["Trim or summarise long history", "`before_model` / `SummarizationMiddleware`"],
              ["Prompt depends on user or state", "`@dynamic_prompt` / `wrap_model_call`"],
              ["Pick a cheaper model for easy turns", "`wrap_model_call` (override model)"],
              ["Approve risky tool calls", "`HumanInTheLoopMiddleware`"],
              ["Redact emails and cards", "`PIIMiddleware`"],
              ["Stop infinite loops", "`ModelCallLimitMiddleware`, `ToolCallLimitMiddleware`"],
              ["Validate final answer", "`after_model` / `after_agent`"]
            ]
          },
          tips: [
            "`HumanInTheLoopMiddleware` relies on interrupts, so the agent needs a **checkpointer** and a `thread_id`.",
            "Do heavy I/O in `before_agent` (once per run), not in `before_model` (every loop turn)."
          ],
          qa: [
            ["What is middleware in LangChain v1 and why does it exist?", "**Middleware** is a set of hooks around the agent loop (`before_model`, `wrap_model_call`, `wrap_tool_call`, `after_model`, etc.). It exists for **context engineering**: changing what the model sees and can do at each step (dynamic prompts, tool selection, summarisation, guardrails, approvals) without forking the agent loop."],
            ["Difference between node-style and wrap-style hooks?", "**Node-style** hooks (`before_model`, `after_model`) run at a point, read state and return updates or a jump. **Wrap-style** hooks (`wrap_model_call`, `wrap_tool_call`) receive the request and a `handler`, so they can change the request, call the handler zero, one or many times (cache, retry) and change the response."],
            ["How would you add human approval before an agent sends an email?", "Add **`HumanInTheLoopMiddleware(interrupt_on={\"send_email\": True})`** and a checkpointer. The run pauses with an interrupt describing the tool call. The UI shows it, and you resume on the same `thread_id` with `Command(resume={\"decisions\": [{\"type\": \"approve\"}]})`, or edit/reject."],
            ["How do you keep a long-running agent inside the context window?", "Use **`SummarizationMiddleware`** (summarise old turns past a token trigger) or a `before_model` hook that trims messages, keep tool outputs short, and move durable facts to a long-term **Store** instead of the chat history."]
          ],
          hood: {
            impl: "create_agent compiles a LangGraph graph: middleware node-hooks become extra nodes around the model node, and wrap hooks are composed into one handler chain.",
            diagram: `            ┌──────────────┐
  START ──► │ before_agent │  (once per invoke)
            └──────┬───────┘
                   ▼
            ┌──────────────┐
      ┌───► │ before_model │
      │     └──────┬───────┘
      │            ▼
      │     ┌──────────────────────────────┐
      │     │ wrap_model_call(A(B(model))) │
      │     └──────┬───────────────────────┘
      │            ▼
      │     ┌──────────────┐  no tool_calls  ┌─────────────┐
      │     │ after_model  ├────────────────►│ after_agent ├─► END
      │     └──────┬───────┘                 └─────────────┘
      │            │ tool_calls
      │            ▼
      │     ┌──────────────────────────────┐
      └─────┤ tools: wrap_tool_call(tool)  │
            └──────────────────────────────┘`,
            points: [
              "Hooks can return `jump_to` to skip ahead, for example ending the run when a limit is hit.",
              "Because the result is a normal graph, checkpoints are written between these nodes, so a HITL pause survives restarts."
            ]
          }
        }
      ]
    },
    {
      g: "Retrieval, RAG & memory",
      items: [
        {
          id: "loaders-splitters-stores", t: "Loaders, splitters, embeddings & vector stores", level: "basic",
          tldr: "Indexing turns files into searchable chunks: load Documents, split them, embed them, and store vectors behind a retriever.",
          points: [
            "A **Document** has `page_content` and `metadata` (source, page, ids). Loaders (`PyPDFLoader`, `WebBaseLoader`, `CSVLoader`, ...) return lists of Documents.",
            "**Text splitters** chunk long text. `RecursiveCharacterTextSplitter` tries `\\n\\n`, then `\\n`, then spaces, then characters, so it keeps paragraphs whole when possible. `chunk_overlap` repeats a tail so ideas are not cut in half.",
            "**Embeddings** map text to vectors (`OpenAIEmbeddings`, `init_embeddings(\"provider:model\")`). Use the same model for indexing and querying.",
            "**Vector stores** (InMemory, Chroma, FAISS, PGVector, Pinecone, Qdrant, ...) share one interface: `add_documents`, `similarity_search`, `similarity_search_with_score`, `as_retriever`.",
            "A **retriever** is a Runnable: string in, `list[Document]` out. `search_type=\"mmr\"` adds diversity; `search_kwargs` sets `k` and metadata filters.",
            "Other splitters exist for Markdown headers, code and tokens. Chunk size is a tuning knob: small chunks are precise, big ones keep context."
          ],
          code: [
            { title: "Indexing pipeline (LangChain)", src: `# pip install langchain-community langchain-text-splitters langchain-openai pypdf
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings
from langchain_core.vectorstores import InMemoryVectorStore

docs = PyPDFLoader("handbook.pdf").load()       # list[Document], one per page
print(docs[0].page_content[:80], docs[0].metadata)   # {'source': ..., 'page': 0}

splitter = RecursiveCharacterTextSplitter(
    chunk_size=1000, chunk_overlap=200, add_start_index=True,
)
chunks = splitter.split_documents(docs)         # metadata is copied to chunks

embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
store = InMemoryVectorStore(embeddings)         # swap for Chroma, PGVector, ...
store.add_documents(chunks)

store.similarity_search_with_score("refund window", k=3)
retriever = store.as_retriever(search_type="mmr", search_kwargs={"k": 4})
retriever.invoke("refund window")               # retrievers are Runnables` },
            { title: "Recursive splitting with overlap (stdlib model)", src: `# Simplified RecursiveCharacterTextSplitter: try big separators first,
# fall back to smaller ones, then merge pieces with overlap.
def split(text, size, overlap, seps=("\\n\\n", "\\n", " ", "")):
    sep = next(s for s in seps if s == "" or s in text)
    parts = list(text) if sep == "" else text.split(sep)
    pieces = []
    for p in parts:                       # recurse on pieces that are too big
        if len(p) > size and sep != "":
            pieces.extend(split(p, size, overlap, seps[seps.index(sep) + 1:]))
        elif p:
            pieces.append(p)
    chunks, cur = [], []
    for p in pieces:
        if cur and len(sep.join(cur + [p])) > size:
            chunks.append(sep.join(cur))
            while cur and len(sep.join(cur)) > overlap:   # keep a tail
                cur.pop(0)
        cur.append(p)
    if cur:
        chunks.append(sep.join(cur))
    return chunks

doc = ("LangGraph saves a checkpoint after every step.\\n\\n"
       "Threads group checkpoints so a chat can resume later on any server.")
for c in split(doc, size=40, overlap=12):
    print(len(c), repr(c))`, out: `40 'LangGraph saves a checkpoint after every'
17 'after every step.'
39 'Threads group checkpoints so a chat can'
38 'a chat can resume later on any server.'` }
          ],
          table: {
            title: "Retriever choices",
            head: ["Retriever", "Idea", "Good for"],
            rows: [
              ["Vector similarity", "Nearest embeddings", "Semantic questions"],
              ["MMR", "Relevant but diverse results", "Avoiding near-duplicate chunks"],
              ["BM25 / keyword", "Term frequency", "IDs, codes, exact names"],
              ["Ensemble / hybrid", "Merge keyword + vector ranks", "Mixed query types"],
              ["Multi-query", "LLM writes query variants", "Vague questions (now in `langchain-classic`)"],
              ["Self-query / metadata filter", "LLM builds a filter", "\"docs from 2024 about X\""]
            ]
          },
          tips: [
            "Store **source, page and section** in metadata at load time; you need them for citations and filters later.",
            "Changing the embedding model means **re-embedding everything**; vectors from different models are not comparable."
          ],
          qa: [
            ["Why do we split documents before embedding?", "Embedding models and LLM context windows have **size limits**, and one vector for a whole book loses detail. Smaller **chunks** give precise matches and let you send only relevant text to the model. Overlap keeps sentences that cross a boundary findable."],
            ["Difference between a vector store and a retriever?", "A **vector store** stores embeddings and supports add/search. A **retriever** is a narrower Runnable interface: query string in, documents out. Every vector store can become one with `as_retriever()`, but retrievers can also wrap BM25, web search or SQL."],
            ["How do you choose chunk size and overlap?", "Start around **500–1000 characters with 10–20% overlap**, then **evaluate** retrieval on real questions. Use structure-aware splitters for Markdown or code. Short factual FAQs like small chunks; narrative docs like bigger ones."]
          ]
        },
        {
          id: "rag", t: "Building RAG with LangChain", level: "mid",
          tldr: "RAG retrieves relevant chunks at query time and gives them to the model as context, either in a fixed two-step chain or as an agent tool.",
          points: [
            "**Two-step RAG chain**: always retrieve once, then one model call. Fast and predictable; built with LCEL (`{context, question} | prompt | model | parser`).",
            "**Agentic RAG**: retrieval is a **tool**; the agent decides whether to search, can reformulate and search several times. Better for multi-hop questions, but slower and costlier.",
            "Prompt the model to **answer only from context**, cite sources and say \"I don't know\" when the context lacks the answer.",
            "Quality levers: chunking, hybrid search, metadata filters, re-ranking (cross-encoder), query rewriting, and keeping `k` small.",
            "`@tool(response_format=\"content_and_artifact\")` returns text for the model and the raw Documents as an artifact for your UI.",
            "Evaluate **retrieval** (did the right chunk come back?) separately from **generation** (faithful, relevant answer), for example with LangSmith datasets."
          ],
          code: [
            { title: "Agentic RAG with create_agent", src: `from langchain.agents import create_agent
from langchain.tools import tool

# Agentic RAG: retrieval is a tool, the model decides when (and how often) to search
@tool(response_format="content_and_artifact")
def retrieve_context(query: str):
    """Search the company handbook for passages relevant to the query."""
    docs = store.similarity_search(query, k=4)
    text = "\\n\\n".join(f"[{d.metadata['source']} p{d.metadata['page']}] {d.page_content}"
                       for d in docs)
    return text, docs            # text goes to the model, docs kept as artifact

agent = create_agent(
    model="anthropic:claude-sonnet-4-6",
    tools=[retrieve_context],
    system_prompt=("Answer HR questions using retrieve_context. "
                   "Cite sources in brackets. If the context has no answer, say so."),
)
agent.invoke({"messages": [{"role": "user", "content": "How many leave days do I get?"}]})

# Two-step RAG chain (always retrieve once, one model call) - see the LCEL section:
# {"context": retriever | format_docs, "question": RunnablePassthrough()} | prompt | model` },
            { title: "Retrieve, rank and stuff context (stdlib model)", src: `# RAG in miniature: "embed" with word counts, rank by cosine similarity,
# stuff the top-k chunks into a prompt with source ids.
import math, re
from collections import Counter

DOCS = [
    ("faq#1", "Refunds are issued within 5 business days of approval."),
    ("faq#2", "Shipping is free for orders above 50 dollars."),
    ("faq#3", "A refund request needs the order id and a photo."),
    ("blog#9", "Our team loves hiking and coffee."),
]

def embed(text):
    return Counter(re.findall(r"[a-z]+", text.lower().replace("refunds", "refund")))

def cosine(a, b):
    dot = sum(a[w] * b[w] for w in a)
    norm = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return dot / norm if norm else 0.0

INDEX = [(src, text, embed(text)) for src, text in DOCS]        # "vector store"

def retrieve(query, k=2):
    q = embed(query)
    ranked = sorted(INDEX, key=lambda row: cosine(q, row[2]), reverse=True)
    return [(src, text, round(cosine(q, vec), 2)) for src, text, vec in ranked[:k]]

question = "How do I get a refund?"
hits = retrieve(question)
for src, _, score in hits:
    print(src, score)
context = "\\n".join("[{}] {}".format(src, text) for src, text, _ in hits)
prompt = "Answer only from the context. Cite sources.\\n{}\\nQ: {}".format(context, question)
print(prompt)`, out: `faq#3 0.35
faq#1 0.14
Answer only from the context. Cite sources.
[faq#3] A refund request needs the order id and a photo.
[faq#1] Refunds are issued within 5 business days of approval.
Q: How do I get a refund?` }
          ],
          table: {
            title: "Two-step RAG vs agentic RAG",
            head: ["", "Two-step chain", "Agentic RAG"],
            rows: [
              ["LLM calls", "1", "2 or more"],
              ["Retrieval", "Always, once", "Model decides, can repeat"],
              ["Latency / cost", "Low, predictable", "Higher, variable"],
              ["Multi-hop questions", "Weak", "Strong"],
              ["Control", "High", "Needs limits and evals"]
            ]
          },
          tips: [
            "Retrieved text is **untrusted input**. A poisoned document can contain prompt-injection instructions; never give retrieval-driven agents dangerous tools without approval.",
            "If answers are wrong, check the trace first: most RAG bugs are **retrieval** bugs, not model bugs."
          ],
          qa: [
            ["Walk me through building a RAG app in LangChain.", "**Index** offline: load documents, split with `RecursiveCharacterTextSplitter`, embed, store in a vector store. **Serve** online: turn the store into a retriever, fetch top-k chunks for the question, format them with source tags into a prompt, call the model, and return answer plus sources. Then add **evals** in LangSmith and tune chunking, `k` and re-ranking."],
            ["Your RAG bot gives confident wrong answers. How do you debug it?", "Open the **trace**. If the right chunk was not retrieved, fix retrieval (chunking, hybrid search, filters, re-ranker, query rewriting). If it was retrieved but ignored, fix the prompt (answer only from context, cite), reduce `k` noise, or use a stronger model. Lock the fix in with a **dataset eval** so it does not regress."],
            ["When would you choose agentic RAG over a simple chain?", "When questions need **several searches** or reasoning across sources, or when some questions need no retrieval at all. For a single-hop FAQ bot with strict latency, the **two-step chain** is cheaper and more predictable."]
          ],
          hood: {
            impl: "RAG is two pipelines sharing one vector store: an offline indexing job and an online query path.",
            diagram: `INDEXING (offline)
┌────────┐   ┌─────────┐   ┌─────────┐   ┌───────────────┐
│ Loader ├──►│Splitter ├──►│Embedder ├──►│ Vector store  │
└────────┘   └─────────┘   └─────────┘   └───────▲───────┘
 PDFs, web     chunks +       vectors             │ similarity
               metadata                           │ search
QUERY (online)                                    │
┌──────────┐   ┌──────────┐   ┌──────────────┐    │
│ question ├──►│ embed q  ├──►│  retriever   ├────┘
└──────────┘   └──────────┘   └──────┬───────┘
                                     ▼ top-k chunks
                       ┌──────────────────────────┐
                       │ prompt: context + q      │
                       └────────────┬─────────────┘
                                    ▼
                       ┌──────────────────────────┐
                       │ LLM → answer + citations │
                       └──────────────────────────┘`,
            points: [
              "Most vector stores use approximate nearest neighbour indexes (HNSW, IVF) so search stays fast at millions of vectors.",
              "Re-rankers score (question, chunk) pairs jointly, which is more accurate than comparing two separate embeddings."
            ]
          }
        },
        {
          id: "memory", t: "Memory: legacy classes vs LangGraph persistence", level: "mid",
          tldr: "Old LangChain memory classes are legacy; today short-term memory is checkpointed graph state per thread, and long-term memory is a Store.",
          points: [
            "Legacy: `ConversationBufferMemory`, `ConversationBufferWindowMemory`, `ConversationSummaryMemory` plugged into `ConversationChain`/`LLMChain`. Deprecated in 0.3 and moved to `langchain-classic` in v1.",
            "Interim: `RunnableWithMessageHistory` wrapped an LCEL chain with a session-keyed history store. Still works, but agents now use checkpointers.",
            "**Short-term memory** = the `messages` list in graph state, saved by a **checkpointer** after each step and loaded by **`thread_id`**.",
            "**Long-term memory** = a **Store** (`InMemoryStore`, Postgres store) with namespaces like `(\"users\", user_id)`, shared across threads. Tools reach it via `ToolRuntime`.",
            "Control context size with `trim_messages`, `SummarizationMiddleware`, or deleting messages with `RemoveMessage`.",
            "Memory types people ask about: semantic (facts), episodic (past examples), procedural (instructions/prompt updates)."
          ],
          code: [
            { title: "Checkpointer + Store (LangGraph / LangChain v1)", src: `# Legacy (deprecated since 0.3, now only in langchain-classic):
#   memory = ConversationBufferMemory()
#   chain = ConversationChain(llm=llm, memory=memory)
# Modern: short-term memory = graph state persisted per thread by a checkpointer
from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.store.memory import InMemoryStore

agent = create_agent(
    model="anthropic:claude-sonnet-4-6",
    tools=[save_preference],
    checkpointer=InMemorySaver(),     # short-term: per thread_id
    store=InMemoryStore(),            # long-term: shared across threads
)
cfg = {"configurable": {"thread_id": "ravi-chat-1"}}
agent.invoke({"messages": [{"role": "user", "content": "Hi, I'm Ravi"}]}, cfg)
agent.invoke({"messages": [{"role": "user", "content": "What's my name?"}]}, cfg)
# -> "Ravi": earlier messages were loaded from the checkpoint

# Long-term memory API: namespaced key-value docs (searchable if an index is set)
store = InMemoryStore()
store.put(("users", "ravi"), "prefs", {"diet": "vegetarian"})
store.get(("users", "ravi"), "prefs").value      # {'diet': 'vegetarian'}` },
            { title: "Trimming history to a token budget (stdlib model)", src: `# Short-term memory = the message list in state. Before each model call you
# trim it (like trim_messages(strategy="last")) to fit a token budget.
def count_tokens(msg):
    return len(msg[1].split())               # crude: 1 word = 1 token

def trim_last(messages, max_tokens, keep_system=True):
    system = [m for m in messages[:1] if keep_system and m[0] == "system"]
    budget = max_tokens - sum(map(count_tokens, system))
    kept = []
    for m in reversed(messages[len(system):]):
        if count_tokens(m) > budget:
            break
        kept.insert(0, m)
        budget -= count_tokens(m)
    while kept and kept[0][0] != "human":     # history must start with a human turn
        kept.pop(0)
    return system + kept

history = [
    ("system", "You are terse."),
    ("human", "My name is Ravi and I live in Pune"),
    ("ai", "Nice to meet you Ravi"),
    ("human", "Recommend a weekend trek"),
    ("ai", "Try Rajmachi fort near Lonavala"),
    ("human", "What is my name?"),
]
for role, text in trim_last(history, max_tokens=16):
    print(role, "|", text)`, out: `system | You are terse.
human | Recommend a weekend trek
ai | Try Rajmachi fort near Lonavala
human | What is my name?` }
          ],
          table: {
            title: "Old vs new memory",
            head: ["Need", "Legacy (0.x)", "Now (1.x)"],
            rows: [
              ["Keep chat history", "`ConversationBufferMemory`", "Checkpointer + `thread_id`"],
              ["Last N turns", "`ConversationBufferWindowMemory`", "`trim_messages` / `before_model` hook"],
              ["Summarise old turns", "`ConversationSummaryMemory`", "`SummarizationMiddleware`"],
              ["Facts across sessions", "Custom vector memory", "Store with namespaces"],
              ["Per-session wrapper", "`RunnableWithMessageHistory`", "Graph state + checkpointer"]
            ]
          },
          tips: [
            "`InMemorySaver` loses everything on restart and is per process. Use a Postgres/SQLite/Redis checkpointer in production.",
            "Trimming can cut a `ToolMessage` away from its `AIMessage`. Make sure kept history starts with a human turn and keeps tool pairs together."
          ],
          qa: [
            ["How is memory handled in modern LangChain?", "Through **LangGraph persistence**. The conversation is the `messages` channel of graph state; a **checkpointer** saves it after every step under a **`thread_id`**, so the next `invoke` with the same id continues the chat. Long-term facts go into a **Store** keyed by namespace, available across threads."],
            ["Difference between short-term and long-term memory?", "**Short-term** is scoped to one thread (a conversation) and lives in checkpointed state. **Long-term** survives across threads and sessions, lives in a Store, and the app decides what to save (preferences, facts) and when to search it."],
            ["Why were ConversationBufferMemory and friends deprecated?", "They were tied to legacy chains, did not handle **tool calls**, multiple users or persistence well, and could not pause or resume. Checkpointers give the same history plus durability, time travel and human-in-the-loop."]
          ]
        }
      ]
    },
    {
      g: "LangGraph",
      items: [
        {
          id: "langgraph-basics", t: "StateGraph: state, reducers, nodes & edges", level: "basic",
          tldr: "A LangGraph app is a graph of nodes that read shared state and return partial updates; reducers decide how updates merge.",
          points: [
            "**State schema**: a `TypedDict`, dataclass or Pydantic model. `MessagesState` is a ready one with a `messages` key.",
            "**Reducers** via `Annotated[type, reducer]`: `add_messages` appends and updates by message id; `operator.add` concatenates lists. No reducer means **last write wins**.",
            "**Nodes** are functions `(state) -> dict` that return only the keys they change. They can also be compiled graphs or Runnables.",
            "**Edges**: `add_edge(a, b)` is a fixed transition. `START` and `END` are the virtual entry and exit nodes.",
            "**`compile()`** validates the graph and returns a Runnable (`invoke`, `stream`, `batch`), optionally with a checkpointer, store and interrupt points.",
            "Execution follows a **Pregel/BSP** model: nodes scheduled in the same super-step run in parallel, then all updates are applied together."
          ],
          code: [
            { title: "A small StateGraph (LangGraph)", src: `import operator
from typing import Annotated
from typing_extensions import TypedDict
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages

class State(TypedDict):
    messages: Annotated[list, add_messages]     # append + update by message id
    steps: Annotated[list[str], operator.add]   # list concatenation
    draft: str                                  # no reducer: last write wins

def write(state: State) -> dict:
    reply = model.invoke(state["messages"])
    return {"messages": [reply], "draft": reply.content, "steps": ["write"]}

def polish(state: State) -> dict:                # return ONLY the keys you change
    return {"draft": state["draft"].strip(), "steps": ["polish"]}

builder = StateGraph(State)
builder.add_node("write", write)
builder.add_node("polish", polish)
builder.add_edge(START, "write")
builder.add_edge("write", "polish")
builder.add_edge("polish", END)
graph = builder.compile()             # validates the graph, returns a Runnable

out = graph.invoke({"messages": [{"role": "user", "content": "Tweet about RAG"}]})
print(out["steps"])                   # ['write', 'polish']` },
            { title: "A tiny state-graph executor with reducers, routing and checkpoints (stdlib model)", src: `# A tiny StateGraph: nodes return partial updates, reducers merge them,
# conditional edges route, and a checkpoint is saved per thread after each step.
import copy, operator

START, END = "__start__", "__end__"

class StateGraph:
    def __init__(self, reducers):
        self.reducers = reducers          # key -> fn(old, new); default: overwrite
        self.nodes, self.edges, self.cond = {}, {}, {}

    def add_node(self, name, fn):
        self.nodes[name] = fn

    def add_edge(self, a, b):
        self.edges[a] = b

    def add_conditional_edges(self, a, router):
        self.cond[a] = router

    def compile(self, checkpointer):
        return Compiled(self, checkpointer)


class Compiled:
    def __init__(self, g, saver):
        self.g, self.saver = g, saver

    def apply(self, state, update):
        for k, v in update.items():
            r = self.g.reducers.get(k)
            state[k] = r(state[k], v) if r and k in state else v

    def next_node(self, node, state):
        if node in self.g.cond:
            return self.g.cond[node](state)
        return self.g.edges[node]

    def invoke(self, inp, thread_id):
        saved = self.saver.get(thread_id)
        state = copy.deepcopy(saved["state"]) if saved else {}
        self.apply(state, inp)
        node = self.next_node(START, state)
        while node != END:
            self.apply(state, self.g.nodes[node](state))
            self.saver.setdefault(thread_id, {"history": []})
            self.saver[thread_id]["state"] = copy.deepcopy(state)
            self.saver[thread_id]["history"].append(node)
            node = self.next_node(node, state)
        return state


def draft(state):
    n = state.get("attempts", 0) + 1
    return {"attempts": n, "log": ["draft v%d" % n],
            "score": 4 + 3 * n}                      # pretend quality improves

def review(state):
    return {"log": ["review score=%d" % state["score"]]}

def route(state):
    return END if state["score"] >= 10 else "draft"  # loop until good enough

g = StateGraph(reducers={"log": operator.add})       # log is append-only
g.add_node("draft", draft)
g.add_node("review", review)
g.add_edge(START, "draft")
g.add_edge("draft", "review")
g.add_conditional_edges("review", route)

checkpoints = {}
app = g.compile(checkpointer=checkpoints)
out = app.invoke({"topic": "LCEL", "log": []}, thread_id="t1")
print(out["log"])
print("attempts:", out["attempts"], "| steps saved:", checkpoints["t1"]["history"])

out = app.invoke({"topic": "graphs"}, thread_id="t1")   # same thread: state resumes
print(out["attempts"], out["log"][-2:])
print(app.invoke({"topic": "x", "log": []}, thread_id="t2")["attempts"])`, out: `['draft v1', 'review score=7', 'draft v2', 'review score=10']
attempts: 2 | steps saved: ['draft', 'review', 'draft', 'review']
3 ['draft v3', 'review score=13']
2` }
          ],
          tips: [
            "Returning the whole state from a node is a common bug with reducers: `operator.add` will **duplicate** the list.",
            "Two parallel nodes writing the same key without a reducer raise `InvalidUpdateError`. Add a reducer for keys written in parallel."
          ],
          qa: [
            ["What is a reducer in LangGraph?", "A **reducer** is a function `(old, new) -> merged` attached to a state key with `Annotated`. It decides how a node's update combines with the current value. Without one the new value **overwrites**; `add_messages` appends messages and replaces those with the same id; `operator.add` concatenates."],
            ["Why do nodes return partial updates instead of the full state?", "So that nodes stay **independent** and parallel nodes can update different keys safely. The runtime applies each update through the reducers, which also makes checkpoint diffs and `updates` streaming meaningful."],
            ["What does compile() do?", "It **validates** structure (no dangling edges, entry point set), wires channels and reducers, and returns a **CompiledStateGraph**, a Runnable. You attach the checkpointer, store and static interrupt points at compile time."],
            ["Difference between LCEL chains and LangGraph?", "LCEL builds **directed acyclic** pipelines with no shared state. LangGraph supports **cycles**, explicit shared state, branching, persistence, interrupts and durable execution, which agents need."]
          ],
          hood: {
            impl: "LangGraph compiles to a Pregel-style runtime: state keys are channels, nodes subscribe to channels, and execution runs in super-steps with a checkpoint after each.",
            diagram: `super-step N
┌──────────────────────────────────────────────────┐
│ 1. plan:    which nodes were triggered?          │
│ 2. execute: run them in parallel on a snapshot   │
│ 3. update:  apply all writes through reducers    │
│ 4. save:   checkpoint {channels, versions, next} │
└──────────────────────┬───────────────────────────┘
                       ▼
               more nodes triggered?
                 │ yes          │ no
                 ▼              ▼
          super-step N+1       END → return state`,
            points: [
              "Writes from one super-step are invisible to other nodes in the same step; they see them in the next step.",
              "If a node in a parallel step fails, writes of the successful ones are saved as pending writes, so a retry does not redo them."
            ]
          }
        },
        {
          id: "conditional-edges", t: "Conditional edges, Command & Send", level: "mid",
          tldr: "Routing functions pick the next node from state; `Command` lets a node update state and route at once; `Send` fans out work dynamically.",
          points: [
            "`add_conditional_edges(source, router, path_map)`: the router reads state and returns a node name, a list of names (run in parallel) or `END`.",
            "Declaring the possible targets (list, dict or `Literal` return type) lets LangGraph draw the graph and validate names.",
            "The classic agent loop: `agent → (tool_calls? tools : END)`, `tools → agent`. `ToolNode` and `tools_condition` in `langgraph.prebuilt` implement it.",
            "**`Command(update=..., goto=...)`** returned from a node combines a state update with routing; `graph=Command.PARENT` hands off to a node in the parent graph (multi-agent handoffs).",
            "**`Send(node, payload)`** from a conditional edge creates one task per item with its own input: the **map-reduce** pattern (summarise N docs in parallel, reduce with a reducer key).",
            "Every run has a **`recursion_limit`** on super-steps; exceeding it raises `GraphRecursionError`. Old versions defaulted to 25; recent 1.x releases default much higher, so set your own for agents."
          ],
          code: { title: "Agent loop, Command and Send", src: `from typing import Literal
from langgraph.graph import MessagesState, StateGraph, START, END
from langgraph.prebuilt import ToolNode
from langgraph.types import Command, Send

def call_model(state: MessagesState):
    return {"messages": [model_with_tools.invoke(state["messages"])]}

def should_continue(state: MessagesState) -> Literal["tools", "__end__"]:
    last = state["messages"][-1]
    return "tools" if last.tool_calls else END

builder = StateGraph(MessagesState)
builder.add_node("agent", call_model)
builder.add_node("tools", ToolNode([get_weather]))
builder.add_edge(START, "agent")
builder.add_conditional_edges("agent", should_continue, ["tools", END])
builder.add_edge("tools", "agent")           # the loop that makes it an agent
graph = builder.compile()

# Command: update state AND choose the next node from inside a node
def triage(state) -> Command[Literal["billing", "tech"]]:
    kind = classify(state["messages"][-1].content)
    return Command(update={"category": kind}, goto=kind)

# Send: dynamic fan-out (map-reduce); each Send runs the node with its own input
def fan_out(state):
    return [Send("summarize", {"doc": d}) for d in state["docs"]]
# builder.add_conditional_edges("split", fan_out, ["summarize"])

graph.invoke(inputs, {"recursion_limit": 50})   # cap super-steps per run` },
          table: {
            title: "Ways to route",
            head: ["Mechanism", "Decided where", "Best for"],
            rows: [
              ["`add_edge`", "Graph definition", "Fixed order"],
              ["`add_conditional_edges`", "Router function after a node", "Branching on state"],
              ["`Command(goto=...)`", "Inside the node", "Update + route together, handoffs"],
              ["`Send`", "Router returns many", "Dynamic parallel fan-out"]
            ]
          },
          tips: [
            "Keep routers **pure and cheap**: read state, return a name. Do LLM classification in a node and store the result in state.",
            "A loop with no exit condition only stops at the recursion limit. Always add a counter or a max-iterations check."
          ],
          qa: [
            ["How do you implement a loop in LangGraph?", "Add an edge back to an earlier node and a **conditional edge** that exits to `END` when a condition holds. For agents: `agent → tools` when there are tool calls, `tools → agent`, and `END` when there are none. Protect it with a counter in state and `recursion_limit`."],
            ["Difference between conditional edges and Command?", "A **conditional edge** is a separate routing function evaluated after a node. **`Command`** is returned by the node itself and carries both a **state update and the next node**, which is convenient for handoffs and when the routing decision is a side result of the node's work."],
            ["How would you summarise 50 documents in parallel and combine them?", "Use **`Send`**: a conditional edge returns `[Send(\"summarize\", {\"doc\": d}) for d in docs]`. Each summary is written to a key with an `operator.add` reducer, and a final node **reduces** the list into one summary."]
          ]
        },
        {
          id: "persistence", t: "Checkpointers, threads & time travel", level: "adv",
          tldr: "A checkpointer saves graph state after every super-step under a thread id, which gives memory, fault tolerance, time travel and human-in-the-loop.",
          points: [
            "Compile with a checkpointer: `InMemorySaver` (dev), `SqliteSaver`, `PostgresSaver` (separate `langgraph-checkpoint-*` packages), Redis and others.",
            "A **thread** is a sequence of checkpoints identified by `config[\"configurable\"][\"thread_id\"]`. Each checkpoint has a `checkpoint_id`.",
            "`get_state(config)` returns a `StateSnapshot` (`values`, `next`, `tasks`, `config`, `metadata`). `get_state_history(config)` lists past checkpoints, newest first.",
            "**Time travel**: invoke with a past checkpoint's config to replay from there, or `update_state` it to **fork** a new branch.",
            "**Fault tolerance**: after a crash you re-invoke the thread and it continues from the last checkpoint; pending writes of finished parallel nodes are reused.",
            "`durability` (`\"exit\"`, `\"async\"`, `\"sync\"`) trades write overhead against how much progress survives a crash."
          ],
          code: { title: "Inspecting and rewinding a thread", src: `from langgraph.checkpoint.memory import InMemorySaver

graph = builder.compile(checkpointer=InMemorySaver())
config = {"configurable": {"thread_id": "order-991"}}
graph.invoke({"messages": [{"role": "user", "content": "Track my order"}]}, config)

snap = graph.get_state(config)           # latest StateSnapshot
snap.values, snap.next                   # current state, nodes still to run

history = list(graph.get_state_history(config))   # newest first
past = history[2].config                 # has a checkpoint_id
graph.update_state(past, {"draft": "edited by a human"})   # fork from the past
graph.invoke(None, past)                 # time travel: resume from that checkpoint

# Production: a durable saver (pip install langgraph-checkpoint-postgres)
from langgraph.checkpoint.postgres import PostgresSaver
with PostgresSaver.from_conn_string(DB_URI) as saver:
    saver.setup()                        # create tables once
    graph = builder.compile(checkpointer=saver)` },
          table: {
            title: "Checkpointer vs Store",
            head: ["", "Checkpointer", "Store"],
            rows: [
              ["Scope", "One thread", "Across threads and users"],
              ["Holds", "Full graph state per step", "Namespaced JSON documents"],
              ["Written by", "Runtime, automatically", "Your code / tools"],
              ["Used for", "Chat history, resume, HITL, time travel", "User profile, learned facts"],
              ["Search", "By thread and checkpoint id", "Key lookup, optional semantic search"]
            ]
          },
          tips: [
            "Thread ids should be **stable and scoped** (for example `user:42:chat:7`). Reusing one across users leaks conversations.",
            "Checkpoints grow with history; plan retention and pruning for long-lived threads."
          ],
          qa: [
            ["What is a checkpointer and what features depend on it?", "A **checkpointer** persists the graph's state after each super-step, keyed by `thread_id`. Memory across turns, **human-in-the-loop** interrupts, **time travel**, and **resuming after failures** all depend on it."],
            ["What is a thread in LangGraph?", "A **thread** is one conversation or job: the ordered list of checkpoints under a `thread_id`. Invoking with the same id continues it; a new id starts with empty state."],
            ["How does time travel work and when would you use it?", "Call `get_state_history` to find an earlier checkpoint, then **invoke with its config** to replay, or **`update_state`** it to fork with edited state. Useful for debugging a bad agent decision, letting a user edit an earlier step, or exploring alternatives."],
            ["Your agent runs on 4 pods behind a load balancer. How do you keep conversations working?", "Use a **shared durable checkpointer** (Postgres or Redis) instead of `InMemorySaver`, and send the `thread_id` with every request. Any pod can then load the thread's latest checkpoint, so no sticky sessions are needed."]
          ]
        },
        {
          id: "interrupts-hitl", t: "Interrupts & human-in-the-loop", level: "adv",
          tldr: "`interrupt(payload)` pauses a node and saves a checkpoint; the caller resumes later with `Command(resume=value)`, which becomes the return value of `interrupt`.",
          points: [
            "Requirements: a **checkpointer**, a **thread_id**, and a JSON-serialisable payload.",
            "With `invoke`, the payload comes back under `result[\"__interrupt__\"]`; with `version=\"v2\"` it is on `result.interrupts`. The graph waits indefinitely.",
            "Resume with `graph.invoke(Command(resume=...), same_config)`. The node **restarts from its first line**, and `interrupt()` now returns the resume value.",
            "So code **before** `interrupt()` runs twice: keep it idempotent (no double charges or emails before the pause).",
            "Patterns: approve/reject an action, edit a tool call or draft, ask for missing info, validate input in a loop.",
            "Static breakpoints (`interrupt_before=[...]`, `interrupt_after=[...]` at compile) exist mainly for debugging; prefer dynamic `interrupt()` in apps."
          ],
          code: [
            { title: "Approval step with interrupt (LangGraph)", src: `from langgraph.types import interrupt, Command
from langgraph.checkpoint.memory import InMemorySaver

def approve_refund(state):
    decision = interrupt({                 # pauses here, payload goes to caller
        "question": "Approve this refund?",
        "amount": state["amount"],
    })
    if decision["approved"]:
        return Command(goto="issue_refund")
    return Command(goto="notify_rejected", update={"reason": decision.get("note")})

graph = builder.compile(checkpointer=InMemorySaver())   # required for interrupts
config = {"configurable": {"thread_id": "refund-17"}}

result = graph.invoke({"amount": 120}, config)
print(result["__interrupt__"])           # [Interrupt(value={...}, id=...)]

# ...hours later, maybe on another server with the same durable checkpointer:
graph.invoke(Command(resume={"approved": True}), config)

# With create_agent, use HumanInTheLoopMiddleware(interrupt_on={"send_email": True})
# and resume with Command(resume={"decisions": [{"type": "approve"}]})` },
            { title: "Why the node re-runs on resume (stdlib model)", src: `# How interrupt() + Command(resume=...) work: the node raises, the runtime
# saves a checkpoint, and on resume the WHOLE node re-runs from its first line.
class Interrupt(Exception):
    def __init__(self, value):
        self.value = value

class Runtime:
    def __init__(self):
        self.saved = {}                      # thread_id -> checkpoint

    def interrupt(self, payload):
        cp = self.current
        if "resume" in cp:                   # second pass: hand back the answer
            return cp.pop("resume")
        raise Interrupt(payload)

    def run(self, nodes, thread_id, state=None, resume=None):
        cp = self.saved.get(thread_id) or {"state": state, "next": 0}
        if resume is not None:
            cp["resume"] = resume
        self.current = cp
        while cp["next"] < len(nodes):
            node = nodes[cp["next"]]
            try:
                cp["state"].update(node(cp["state"]))
            except Interrupt as i:
                self.saved[thread_id] = cp
                return {"__interrupt__": i.value}
            cp["next"] += 1
        self.saved.pop(thread_id, None)
        return cp["state"]

rt = Runtime()

def plan(state):
    return {"action": "refund 120 USD to " + state["user"]}

def approve(state):
    print("  approve() started")             # prints twice: before and after pause
    decision = rt.interrupt({"question": "Approve?", "action": state["action"]})
    return {"approved": decision == "yes"}

def act(state):
    return {"result": "done" if state["approved"] else "skipped"}

nodes = [plan, approve, act]
print(rt.run(nodes, "t1", state={"user": "asha"}))
print("paused threads:", list(rt.saved))
print(rt.run(nodes, "t1", resume="yes"))`, out: `  approve() started
{'__interrupt__': {'question': 'Approve?', 'action': 'refund 120 USD to asha'}}
paused threads: ['t1']
  approve() started
{'user': 'asha', 'action': 'refund 120 USD to asha', 'approved': True, 'result': 'done'}` }
          ],
          tips: [
            "Do not wrap `interrupt()` in a bare `try/except Exception`; it works by raising a special exception.",
            "With several `interrupt()` calls in one node, matching is **by order**. Do not make the number or order of calls depend on changing data."
          ],
          qa: [
            ["How does human-in-the-loop work in LangGraph?", "A node calls **`interrupt(payload)`**. The runtime saves a checkpoint and returns the payload to the caller under `__interrupt__`. Later, the caller invokes the graph with **`Command(resume=value)`** on the same `thread_id`; the node re-runs and `interrupt` returns that value."],
            ["Why must code before interrupt() be idempotent?", "Because on resume the **whole node runs again from the start**, not from the `interrupt` line. Side effects before it (API calls, DB writes) would happen twice. Move them after the interrupt or into a separate node."],
            ["How would you build an approval flow for refunds over 100 USD?", "Add an **approval node** that calls `interrupt()` only when amount > 100, with a durable checkpointer. The API returns the interrupt payload to an ops dashboard; an approver's click calls resume with `Command(resume={\"approved\": ...})`, and a conditional edge or `Command(goto=...)` routes to issue or reject. Thread ids map to refund ids."]
          ],
          hood: {
            impl: "interrupt() raises a GraphInterrupt; the runtime catches it, saves the checkpoint with the pending task, and on resume replays the node with the stored resume value.",
            diagram: `invoke(input, thread=t1)
  plan ──► approve() ──► interrupt(payload)
                              │ raises GraphInterrupt
                              ▼
               ┌───────────────────────────────┐
               │ checkpoint t1: next=[approve] │
               └──────────────┬────────────────┘
                              ▼
          caller gets {"__interrupt__": payload}

invoke(Command(resume="yes"), thread=t1)
  load checkpoint ──► approve() runs AGAIN from line 1
                           │ interrupt() returns "yes"
                           ▼
                         act ──► END`,
            points: [
              "Resume values are matched to interrupt calls inside the node by index, which is why call order must be deterministic.",
              "Because state lives in the checkpointer, the resume can happen days later on a different server."
            ]
          }
        },
        {
          id: "streaming-subgraphs", t: "Streaming modes & subgraphs", level: "adv",
          tldr: "LangGraph streams state, node updates, LLM tokens and custom events; subgraphs let you nest graphs as nodes with their own state.",
          points: [
            "`stream_mode=\"values\"` emits the full state after each step; `\"updates\"` emits only what each node returned.",
            "`\"messages\"` emits `(token_chunk, metadata)` from any LLM call inside nodes, with the node name in metadata, for chat UIs.",
            "`\"custom\"` emits whatever a node writes with `get_stream_writer()`, such as progress bars. `\"checkpoints\"`, `\"tasks\"` and `\"debug\"` are for tooling.",
            "Pass a list of modes to get `(mode, chunk)` tuples. `version=\"v2\"` (LangGraph 1.1+) gives a uniform `{type, ns, data}` dict for every chunk.",
            "**Subgraphs**: add a compiled graph directly as a node when it **shares state keys**; otherwise call it inside a node function and map state in and out.",
            "`subgraphs=True` includes nested events with a namespace tuple. A subgraph uses the parent's checkpointer automatically."
          ],
          code: { title: "Stream modes and subgraphs", src: `# stream_mode: "values" | "updates" | "messages" | "custom" | "checkpoints" | "tasks" | "debug"
for mode, chunk in graph.stream(inputs, config, stream_mode=["updates", "messages"]):
    if mode == "messages":
        token, meta = chunk                   # LLM token + node metadata
        print(token.content, end="")
    else:
        print("\\nstep:", chunk)               # {"node_name": {...partial update}}

# Custom progress events from inside a node
from langgraph.config import get_stream_writer
def fetch(state):
    get_stream_writer()({"progress": "downloaded 3/10 files"})
    return {"files": files}

# Subgraph 1: shares state keys -> add the compiled graph directly as a node
parent.add_node("research", research_graph)

# Subgraph 2: different schema -> call it inside a node and map state in/out
def call_research(state):
    out = research_graph.invoke({"query": state["question"]})
    return {"notes": out["summary"]}

for ns, chunk in app.stream(inputs, stream_mode="updates", subgraphs=True):
    print(ns, chunk)                          # ns shows which subgraph emitted it` },
          table: {
            title: "Stream modes",
            head: ["Mode", "Emits", "Use it for"],
            rows: [
              ["`values`", "Full state after each step", "Simple UIs, debugging"],
              ["`updates`", "`{node: partial_update}`", "Progress per step, logs"],
              ["`messages`", "`(LLM token, metadata)`", "Token-by-token chat"],
              ["`custom`", "Data from `get_stream_writer()`", "Progress, intermediate results"],
              ["`checkpoints` / `tasks` / `debug`", "Runtime internals", "Dev tools, deep debugging"]
            ]
          },
          tips: [
            "For a chat UI, combine `messages` (tokens) and `updates` (tool steps) in one stream.",
            "If tokens do not stream from inside a node in async Python before 3.11, pass the `config` into the model call explicitly."
          ],
          qa: [
            ["Difference between stream_mode values and updates?", "**values** sends the **entire state** after every super-step; **updates** sends only the **delta** each node returned, keyed by node name. Updates are smaller and tell you which node did what."],
            ["How do you stream LLM tokens from inside a graph?", "Use **`stream_mode=\"messages\"`**. LangGraph captures chat model calls inside nodes and yields `(chunk, metadata)` pairs; metadata has `langgraph_node` so you can filter which node's tokens to show."],
            ["When would you use a subgraph?", "To **encapsulate** a reusable workflow (a research agent, a RAG pipeline), to let teams own parts of a system, or to give a component **private state**. Shared keys → add it as a node; different schema → wrap it in a node function that maps inputs and outputs."]
          ]
        },
        {
          id: "multi-agent", t: "Multi-agent patterns", level: "adv",
          tldr: "Split work across specialised agents only when one agent with good tools is not enough; the main patterns are subagents, handoffs, router and custom workflows.",
          points: [
            "**Subagents (supervisor)**: a main agent calls specialists **as tools**. Only their final summary returns, which keeps the main context clean. Easy to parallelise.",
            "**Handoffs (swarm-style)**: the active agent changes via tool calls that update state (often `Command(goto=..., graph=Command.PARENT)`), so specialists talk to the user directly.",
            "**Router**: a classification step sends the input to one or more agents and merges results.",
            "**Skills**: one agent loads specialised prompts and knowledge on demand instead of spawning agents.",
            "**Custom workflow**: a LangGraph graph mixing deterministic steps and agent nodes; any pattern can be a node.",
            "Main reasons for multi-agent: **context management**, independent team ownership, and parallelism. Costs: more LLM calls, latency and harder debugging."
          ],
          code: { title: "Supervisor with a subagent as a tool", src: `from langchain.agents import create_agent
from langchain.tools import tool

# Subagents pattern: specialists wrapped as tools of a supervisor agent
research_agent = create_agent(
    model="anthropic:claude-sonnet-4-6",
    tools=[web_search],
    system_prompt="You research facts and return a short cited summary.",
)

@tool
def research(question: str) -> str:
    """Delegate a research question to the research specialist."""
    out = research_agent.invoke({"messages": [{"role": "user", "content": question}]})
    return out["messages"][-1].content      # only the summary returns: clean context

supervisor = create_agent(
    model="anthropic:claude-sonnet-4-6",
    tools=[research, draft_email],
    system_prompt="Plan the task, delegate research, then draft the reply.",
)` },
          table: {
            title: "Choosing a pattern",
            head: ["Pattern", "Who talks to the user", "Strength", "Weakness"],
            rows: [
              ["Subagents", "Main agent", "Clean context, parallel", "Extra hop per delegation"],
              ["Handoffs", "Active specialist", "Natural multi-turn flows", "State and routing get complex"],
              ["Router", "Router + merge", "Cheap fan-out", "No multi-hop reasoning"],
              ["Custom graph", "You decide", "Full control", "Most code to write"]
            ]
          },
          tips: [
            "Start with **one agent**. Go multi-agent when there are too many tools, prompts conflict, or context overflows.",
            "Trace the whole thing in LangSmith; without traces, multi-agent bugs are nearly impossible to find."
          ],
          qa: [
            ["When do you need a multi-agent system?", "When a single agent has **too many tools** and picks badly, when domains need long specialised prompts that would overflow context, when teams must own parts independently, or when subtasks can run **in parallel**. Otherwise one agent with good tools is simpler, cheaper and easier to debug."],
            ["Difference between the supervisor (subagents) and handoff patterns?", "In **subagents**, the main agent keeps control and calls specialists like tools, receiving only their results. In **handoffs**, control **moves** to another agent, which then talks to the user directly until it hands off again."],
            ["Design a customer-support system with billing and tech specialists.", "A **router or supervisor** classifies the request. Billing and tech are `create_agent` instances with their own tools and prompts, exposed as subagent tools or graph nodes. A shared checkpointer keeps the thread; HITL middleware guards refunds; LangSmith traces and evals measure routing accuracy and resolution rate."]
          ]
        }
      ]
    },
    {
      g: "Production & judgment",
      items: [
        {
          id: "langsmith", t: "LangSmith tracing & evals", level: "mid",
          tldr: "LangSmith records every run as a trace tree and lets you test prompts and agents against datasets with evaluators.",
          points: [
            "Turn on **tracing** with env vars `LANGSMITH_TRACING=true` and `LANGSMITH_API_KEY` (optional `LANGSMITH_PROJECT`). LangChain and LangGraph runs are traced automatically.",
            "Each trace shows nested runs: prompts, model inputs and outputs, tool calls, latency, token usage and cost, errors.",
            "`@traceable` traces any Python function, so it works with plain SDK code too.",
            "**Evals**: build a **dataset** of inputs (and reference outputs), write **evaluators** (code checks or LLM-as-judge), and run `client.evaluate(target, data=..., evaluators=[...])` to create an experiment you can compare.",
            "**Online evaluation** scores production traces; feedback (thumbs up/down) can be attached to runs.",
            "Also: prompt hub/versioning, annotation queues for human review, and deployment of LangGraph apps."
          ],
          code: { title: "Tracing and an offline eval", src: `# Tracing: set env vars; LangChain/LangGraph runs are traced automatically
#   LANGSMITH_TRACING=true  LANGSMITH_API_KEY=...  LANGSMITH_PROJECT=support-bot
from langsmith import Client, traceable

@traceable                                  # trace plain functions too
def answer(question: str) -> str:
    return rag_chain.invoke(question)

client = Client()
ds = client.create_dataset("refund-faq")
client.create_examples(dataset_id=ds.id, examples=[
    {"inputs": {"question": "Refund window?"}, "outputs": {"answer": "5 business days"}},
])

def contains_answer(outputs: dict, reference_outputs: dict) -> bool:
    return reference_outputs["answer"].lower() in outputs["answer"].lower()

client.evaluate(
    lambda inputs: {"answer": answer(inputs["question"])},
    data="refund-faq",
    evaluators=[contains_answer],           # add LLM-as-judge evaluators too
    experiment_prefix="prompt-v2",
)` },
          tips: [
            "Never log secrets or PII into traces; mask inputs and outputs or use PII middleware.",
            "Evaluate retrieval and generation separately, and keep a small **regression dataset** that runs in CI on every prompt change."
          ],
          qa: [
            ["What is LangSmith used for?", "**Observability and evaluation** for LLM apps: tracing every step of chains and agents, measuring latency, tokens and cost, debugging failures, and running **evals** on datasets to compare prompts, models and code versions. It also handles prompt management and deployment."],
            ["How would you evaluate a RAG chatbot?", "Build a **dataset** of real questions with reference answers and expected sources. Use evaluators for **retrieval** (was the right doc in top-k) and **generation** (correctness vs reference, faithfulness to context, often LLM-as-judge). Run experiments per change and compare in LangSmith; add online evals and user feedback in production."],
            ["What is LLM-as-a-judge and its risks?", "Using a model to **grade** outputs against a rubric. It scales well, but it can be biased (prefers longer answers, its own style), inconsistent, and costly. Calibrate it against human labels and keep rubrics specific."]
          ]
        },
        {
          id: "comparison-criticism", t: "LangChain vs LlamaIndex vs plain SDK, and when not to use it", level: "basic",
          tldr: "Pick the lightest tool that fits: plain SDK for simple calls, LlamaIndex for data-heavy RAG, LangChain/LangGraph for agents and stateful workflows.",
          points: [
            "**Common criticism**: too many abstractions, frequent breaking changes (0.1 → 0.2 → 0.3 → 1.0), confusing docs across versions, deep stack traces, and hidden prompts inside old chains.",
            "v1 answered some of this: smaller `langchain` package, one agent API, legacy split into `langchain-classic`, stable 1.x promise (no breaking changes until 2.0).",
            "**Use it** for multi-provider portability, tool-calling agents, RAG with many integrations, and with LangGraph for durable, stateful, human-in-the-loop workflows.",
            "**Skip it** for one prompt and one API call, latency-critical paths where you want full control, or when your team prefers small explicit code.",
            "You can mix: use LangGraph for orchestration with plain SDK calls inside nodes, and LangSmith with no LangChain at all.",
            "Alternatives interviewers mention: LlamaIndex (data/RAG), Haystack (pipelines), OpenAI Agents SDK, Pydantic AI, CrewAI and AutoGen (multi-agent), DSPy (prompt optimisation)."
          ],
          table: {
            title: "LangChain vs LlamaIndex vs plain SDK",
            head: ["Aspect", "LangChain + LangGraph", "LlamaIndex", "Plain provider SDK"],
            rows: [
              ["Main focus", "Agents, tools, orchestration", "Data ingestion, indexing, RAG", "Direct model API calls"],
              ["Abstraction level", "High (LangChain) to low (LangGraph)", "High for retrieval", "None"],
              ["Integrations", "Very many providers and stores", "Many loaders and indexes", "One provider"],
              ["Stateful workflows", "Strong: checkpoints, interrupts", "Workflows API, less central", "Build yourself"],
              ["Learning curve", "Medium to high", "Medium", "Low"],
              ["Debugging", "Needs LangSmith/tracing", "Own tooling and callbacks", "Simplest stack traces"],
              ["Best when", "Agents, multi-step, HITL", "Document-heavy Q&A", "Simple, fast, single provider"]
            ]
          },
          code: { title: "Migrating legacy chains", src: `# 0.x style (deprecated; lives in langchain-classic now)
from langchain.chains import LLMChain
chain = LLMChain(llm=llm, prompt=prompt)
chain.run(topic="RAG")

# Modern LCEL equivalent
chain = prompt | model | StrOutputParser()
chain.invoke({"topic": "RAG"})

# Old agent:  langgraph.prebuilt.create_react_agent(model, tools, prompt="...")
# LangChain 1.x: langchain.agents.create_agent(model, tools, system_prompt="...")` },
          tips: [
            "In interviews, a balanced view scores better than fandom: say what it saves you and what it costs.",
            "Pin versions (`langchain`, `langchain-core`, partner packages, `langgraph`) together; mismatched versions are a common source of import errors."
          ],
          qa: [
            ["What are the main criticisms of LangChain?", "**Over-abstraction** (simple things need many classes), **API churn** across 0.x versions, outdated tutorials, hard-to-read stack traces, and hidden prompts in legacy chains. v1 reduced this with a smaller core, one agent API and a stability promise, but the trade-off of abstraction vs control remains."],
            ["When would you not use LangChain?", "For a **single prompt to a single provider**, a tiny script, or a latency-critical path where every layer matters. The plain SDK is simpler and easier to debug. I would still consider **LangGraph** later if the app grows loops, state or approvals."],
            ["LangChain vs LlamaIndex: how do you choose?", "**LlamaIndex** shines at **data**: ingestion, many index types and query engines for RAG. **LangChain/LangGraph** shines at **agents and orchestration**: tools, middleware, stateful graphs, HITL. Many teams use LlamaIndex for retrieval inside a LangGraph agent."],
            ["How would you migrate an old LLMChain/ConversationChain app to LangChain 1.x?", "Replace `LLMChain` with an **LCEL** chain (`prompt | model | StrOutputParser()`), replace `ConversationChain` + memory with **`create_agent` or a StateGraph plus a checkpointer** keyed by `thread_id`, move agents from `AgentExecutor`/`create_react_agent` to **`create_agent`**, and install `langchain-classic` only for pieces you cannot move yet."]
          ]
        }
      ]
    }
  ]
});
