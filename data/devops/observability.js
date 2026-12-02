/* Dev Recall — Observability interview cheat sheet.
   Sources consulted: prometheus.io docs (data model, metric types, PromQL, histograms, alerting),
   opentelemetry.io docs (concepts, Collector, sampling, semantic conventions), W3C Trace Context spec,
   Google SRE book and SRE workbook (monitoring distributed systems, SLOs, alerting on SLOs, postmortems),
   grafana.com docs (Loki, Tempo), jaegertracing.io, and common question lists (roadmap.sh,
   GeeksforGeeks, InterviewBit). Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "observability",
  module: "devops",
  title: "Observability",
  sub: "Logs, metrics, traces, Prometheus, OpenTelemetry, SLOs and on-call",
  lang: "yaml",
  intro: "Observability interviews check whether you can **find out why production is broken** without shipping new code. Expect questions on the three pillars, metric types and cardinality, Prometheus and PromQL, distributed tracing with OpenTelemetry, and SLOs with error budgets and burn-rate alerts. Senior rounds add alert design, incident management and telemetry cost. Read the 15-minute revision first, then walk through the debugging scenarios out loud.",
  quick: [
    "**Monitoring** watches known failure modes with predefined checks. **Observability** lets you ask new questions about unknown failures from the telemetry the system already emits.",
    "Three pillars: **logs** (discrete events with detail), **metrics** (cheap numeric time series), **traces** (one request's path across services). Profiles and events are the newer additions.",
    "Log in **structured JSON** with a level, timestamp, service and a **correlation / trace id**, so you can join logs across services and jump from a trace to its logs.",
    "Four Prometheus metric types: **counter** (only goes up), **gauge** (up and down), **histogram** (buckets, aggregatable), **summary** (client-side quantiles, not aggregatable).",
    "**Cardinality** = number of unique label combinations. Never put user ids, request ids or raw URLs in metric labels.",
    "**RED** for services (Rate, Errors, Duration). **USE** for resources (Utilisation, Saturation, Errors). **Golden signals**: latency, traffic, errors, saturation.",
    "Prometheus **pulls** (scrapes) `/metrics` over HTTP, stores samples in a local **TSDB**, evaluates rules, and sends alerts to **Alertmanager** for grouping, routing and silencing.",
    "`rate()` = per-second average over the range and handles counter resets. `irate()` uses only the last two samples. `increase()` = `rate()` × range. Always `rate` a counter before `sum`.",
    "Percentiles from histograms: `histogram_quantile(0.95, sum by (le) (rate(x_bucket[5m])))`. Averages hide tail latency.",
    "A **trace** is a tree of **spans** sharing one trace id. Context travels in the W3C `traceparent` header: `version-traceid-parentid-flags`.",
    "**Head sampling** decides at the start (cheap, may drop errors). **Tail sampling** decides after the trace ends (keeps errors and slow traces, needs buffering in a Collector).",
    "**OpenTelemetry** = vendor-neutral API + SDK + **Collector** (receivers → processors → exporters) + the **OTLP** protocol (gRPC 4317, HTTP 4318).",
    "**SLI** = measured ratio of good events. **SLO** = internal target for it. **SLA** = contract with penalties. **Error budget** = 1 − SLO (99.9% ⇒ ~43 min per 30 days).",
    "**Burn rate** = how fast you spend the budget (1 = exactly on budget). Page on fast burn (14.4× over 1h and 5m), ticket on slow burn: multiwindow, multi-burn-rate alerts.",
    "Alert on **symptoms users feel**, not causes. Every page needs an owner, a runbook and an action. Track **MTTD** and **MTTR**; write **blameless postmortems**.",
    "Control telemetry cost with sampling, dropping debug logs and unused metrics, shorter retention, recording rules and strict label hygiene."
  ],
  groups: [
    {
      g: "Foundations & logging",
      items: [
        {
          id: "monitoring-vs-observability", t: "Monitoring vs observability", level: "basic",
          tldr: "Monitoring tells you **that** a known thing broke. Observability helps you find **why**, even for failures you never predicted.",
          points: [
            "**Monitoring**: collect predefined metrics, draw dashboards, fire alerts on known thresholds. It answers questions you already thought of.",
            "**Observability** is a property of the system: how well you can understand its internal state from its outputs (telemetry) without deploying new code.",
            "Microservices, containers and autoscaling create **unknown unknowns**. You can't pre-build a dashboard for every failure, so you need rich, correlated, high-dimensional data.",
            "Observability does not replace monitoring. Monitoring (alerts, SLOs) is how you **detect**; observability is how you **debug**.",
            "**Black-box** monitoring tests from outside (probes, synthetic checks). **White-box** monitoring uses data the app exposes (metrics, logs, traces)."
          ],
          table: {
            title: "Monitoring vs observability",
            head: ["Aspect", "Monitoring", "Observability"],
            rows: [
              ["Question", "Is it broken?", "Why is it broken, and for whom?"],
              ["Failure type", "Known unknowns", "Unknown unknowns"],
              ["Data", "Aggregated metrics, health checks", "Logs, metrics, traces, profiles with rich context"],
              ["Typical output", "Dashboards and threshold alerts", "Ad-hoc queries, drill-down, correlation"],
              ["Approach", "Reactive", "Exploratory"]
            ]
          },
          tips: [
            "Don't say observability is “just the three pillars”. Having logs, metrics and traces in three separate tools with no shared ids is not observability.",
            "A good one-liner: monitoring is something you **do**; observability is something the system **has**."
          ],
          qa: [
            ["What is the difference between monitoring and observability?", "**Monitoring** collects predefined signals and alerts when they cross thresholds. It works for failures you can predict.\n**Observability** is the ability to understand the internal state of a system from its telemetry, so you can debug failures you did not predict. Monitoring tells you that checkout is slow; observability lets you find that it is slow only for one region on one app version because of one database query."],
            ["Why did observability become important with microservices?", "In a monolith one stack trace often explains a bug. With **microservices** one user request crosses many services, queues and databases, and instances come and go. Failures become partial and emergent. You need **correlated** telemetry (trace ids in logs, exemplars on metrics) to follow a request and to slice data by many dimensions."],
            ["What is black-box vs white-box monitoring?", "**Black-box** monitoring tests the system from the outside like a user does: HTTP probes, synthetic transactions. It catches real user-facing outages.\n**White-box** monitoring uses internal data the app exposes: metrics, logs and traces. It shows causes and early warnings. You need both."]
          ]
        },
        {
          id: "pillars", t: "The pillars: logs, metrics, traces (+ profiles, events)", level: "basic",
          tldr: "Metrics tell you something is wrong, traces tell you where, logs and profiles tell you why.",
          points: [
            "**Metrics**: numeric samples over time with labels. Cheap to store and query, ideal for dashboards and alerts, but aggregated, so detail is lost.",
            "**Logs**: timestamped records of discrete events. Most detail, but expensive at volume and hard to aggregate unless structured.",
            "**Traces**: the end-to-end path of one request as a tree of timed **spans**. Best for latency breakdowns and finding which service failed.",
            "**Profiles** (continuous profiling): CPU, memory and lock usage by code line over time. Answers “which function burns the CPU”. OpenTelemetry is adding profiles as a fourth signal.",
            "**Events**: notable changes such as deploys, config changes, feature-flag flips and scaling actions. Overlay them on dashboards; many incidents start with a change.",
            "Correlation is the real value: an **exemplar** links a metric spike to a sample trace id, and logs carry the same `trace_id` so you can pivot between signals."
          ],
          table: {
            title: "Which signal for what",
            head: ["Signal", "Strength", "Weakness", "Typical tools"],
            rows: [
              ["Metrics", "Cheap, fast, great for alerts and trends", "No per-request detail; cardinality limits", "Prometheus, Mimir, Thanos, CloudWatch"],
              ["Logs", "Full detail and context", "Volume and cost; slow to aggregate", "Elasticsearch/OpenSearch, Loki, Splunk"],
              ["Traces", "Cross-service latency and causality", "Needs instrumentation and sampling", "Jaeger, Tempo, Zipkin, X-Ray"],
              ["Profiles", "Code-level CPU and memory hot spots", "Newer; language-specific agents", "Pyroscope, Parca, pprof"],
              ["Events", "Explains what changed", "Often scattered across tools", "Deploy annotations, audit logs"]
            ]
          },
          tips: [
            "Answer “metrics vs logs” with cost and cardinality: a metric costs the same whether you had 10 or 10 million requests; logs grow with traffic.",
            "Mention **wide structured events** (one rich event per request) as the approach some tools use to unify logs and traces."
          ],
          qa: [
            ["What are the three pillars of observability?", "**Logs**, **metrics** and **traces**. Metrics are aggregated numbers for alerting and trends. Logs are detailed records of individual events. Traces show one request's path and timing across services.\nModern stacks add **profiles** and **events**, and stress that the signals must be **correlated** through shared ids and labels."],
            ["When would you use a metric instead of a log?", "Use a **metric** when you need to count or measure something continuously and alert on it: request rate, error ratio, queue depth. It is cheap and fast to query.\nUse a **log** when you need the details of a specific event: the error message, the user, the input. Don't derive key alerts from log searches if a metric can do it."],
            ["What is an exemplar?", "An **exemplar** is a sample trace id attached to a metric data point, for example to one histogram bucket. In Grafana you click a dot on a latency graph and jump straight to a trace that fell into that slow bucket. It bridges aggregated metrics and individual traces."]
          ]
        },
        {
          id: "structured-logging", t: "Structured logging, levels & correlation IDs", level: "basic",
          tldr: "Log machine-readable key-value events with a consistent level and a request or trace id on every line.",
          points: [
            "**Structured logs** (usually JSON) have fields like `timestamp`, `level`, `service`, `msg`, `trace_id`, `user_id`. Backends can filter and aggregate on fields instead of regex-parsing text.",
            "Levels: **TRACE/DEBUG** for developers, **INFO** for normal business events, **WARN** for unusual but handled, **ERROR** for a failed operation, **FATAL** before the process dies.",
            "Run production at **INFO** and allow changing the level at runtime for one service when debugging.",
            "A **correlation id** (or request id) is created at the edge, passed in a header, and added to every log line. With OpenTelemetry, use the **trace id and span id** so logs link to traces.",
            "Log to **stdout** in containers and let an agent ship the logs. Don't let the app manage log files.",
            "Never log secrets, tokens, passwords or full card numbers. Mask PII at the source."
          ],
          code: {
            title: "JSON logs with a request id from context",
            lang: "py",
            src: `import json, logging, sys, contextvars

request_id = contextvars.ContextVar("request_id", default="-")

class JsonFormatter(logging.Formatter):
    def format(self, record):
        entry = {
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "request_id": request_id.get(),
        }
        entry.update(getattr(record, "fields", {}))
        return json.dumps(entry)

handler = logging.StreamHandler(sys.stdout)
handler.setFormatter(JsonFormatter())
log = logging.getLogger("checkout")
log.addHandler(handler)
log.setLevel(logging.INFO)

def handle(order_id, rid):
    request_id.set(rid)              # normally taken from an incoming header
    log.debug("cart loaded")         # below INFO, dropped
    log.info("order placed", extra={"fields": {"order_id": order_id, "ms": 42}})
    log.warning("payment retry", extra={"fields": {"attempt": 2}})

handle(1001, "req-7f3a")`,
            out: `{"level": "INFO", "logger": "checkout", "msg": "order placed", "request_id": "req-7f3a", "order_id": 1001, "ms": 42}
{"level": "WARNING", "logger": "checkout", "msg": "payment retry", "request_id": "req-7f3a", "attempt": 2}`
          },
          tips: [
            "Log a message template plus fields (`\"order placed\", order_id=1001`), not an interpolated string. Grouping by message then works.",
            "Logging every request at INFO in a high-traffic service is a cost problem. Prefer metrics for counts and sample the success logs.",
            "Use `contextvars` (Python), MDC (Java) or `AsyncLocalStorage` (Node) so the id follows async code without passing it everywhere."
          ],
          qa: [
            ["What is structured logging and why use it?", "**Structured logging** writes each log entry as key-value data, usually JSON, instead of free text. Log backends can index the fields, so you can query `level=ERROR AND service=checkout AND status=502` and aggregate by field. It also makes logs consistent across teams and languages."],
            ["What is a correlation ID and how do you propagate it?", "A **correlation id** is a unique id for one request or business flow. The edge (gateway or first service) creates it, or reuses the trace id, and every service passes it on in a header (`traceparent` or `X-Request-ID`) and in message metadata for queues. Every log line includes it, so you can pull all logs for one request across services."],
            ["How do you choose log levels?", "**ERROR**: an operation failed and someone may need to act. **WARN**: unexpected but handled, such as a retry or fallback. **INFO**: important business or lifecycle events. **DEBUG**: detail for developers, off in production by default.\nIf an ERROR log does not need attention, it is the wrong level, and it trains people to ignore errors."]
          ]
        },
        {
          id: "centralised-logging", t: "Centralised logging: ELK/EFK & Loki", level: "mid",
          tldr: "Ship logs from every node to one searchable store. ELK indexes full text; Loki indexes only labels and is much cheaper.",
          points: [
            "Pipeline: **collect** (agent on each node reads container stdout) → **process** (parse, enrich with pod and namespace, drop, mask) → **store** → **query and visualise**.",
            "**ELK**: Elasticsearch (store and full-text index), Logstash (heavy processing), Kibana (UI). **EFK** swaps Logstash for **Fluentd** or **Fluent Bit**, which are lighter and common on Kubernetes.",
            "**Loki** (Grafana) indexes only a small set of **labels** (`app`, `namespace`, `level`) and stores compressed log chunks in object storage. Queries use **LogQL** and filter the text at query time.",
            "Agents: Fluent Bit, Fluentd, Vector, Grafana **Alloy** (successor of Promtail, which is deprecated), Filebeat, and the **OpenTelemetry Collector**.",
            "Use a buffer such as Kafka between agents and the store if bursts can overload indexing.",
            "Set **retention tiers**: hot (days, fast) → warm → cold or archive (object storage) to control cost."
          ],
          table: {
            title: "Elasticsearch stack vs Loki",
            head: ["Aspect", "ELK / EFK", "Loki"],
            rows: [
              ["Indexing", "Full-text inverted index on every field", "Labels only; content is grepped at query time"],
              ["Cost", "High (index can rival the raw data size)", "Low (compressed chunks in S3/GCS)"],
              ["Query", "KQL / Lucene, very fast search", "LogQL, fast when labels narrow the search"],
              ["Best for", "Rich search, security analytics", "High-volume app logs, Grafana users"],
              ["Cardinality risk", "Mapping explosion with dynamic fields", "Too many label values create many small streams"]
            ]
          },
          code: [
            {
              title: "Fluent Bit: tail container logs, add k8s metadata, send to Loki",
              src: `pipeline:
  inputs:
    - name: tail
      path: /var/log/containers/*.log
      parser: cri
      tag: kube.*
  filters:
    - name: kubernetes            # adds pod, namespace, labels
      match: kube.*
      merge_log: on               # lifts JSON app log fields to the top level
    - name: grep
      match: kube.*
      exclude: level ^debug$      # drop debug lines before they cost money
  outputs:
    - name: loki
      match: kube.*
      host: loki-gateway.monitoring.svc
      port: 80
      labels: job=fluent-bit, namespace=$kubernetes['namespace_name'], app=$kubernetes['labels']['app']`
            },
            {
              title: "LogQL: filter, parse JSON, turn logs into a metric",
              lang: "text",
              src: `# all error lines for checkout that mention a timeout
{namespace="prod", app="checkout"} |= "timeout" | json | level="error"

# errors per second by route, computed from logs
sum by (route) (rate({app="checkout"} | json | level="error" [5m]))`
            }
          ],
          tips: [
            "In Loki keep labels low-cardinality. Put `trace_id` and `user_id` inside the log line, not in labels.",
            "Don't parse unstructured logs with huge regexes in Logstash if you can make the app log JSON instead."
          ],
          qa: [
            ["Why centralise logs?", "Containers are short-lived and spread over many nodes. When a pod dies its local logs go with it. A **central store** keeps logs after restarts, lets you search across all services at once, correlate by trace id, apply access control and retention, and build alerts on log patterns."],
            ["Difference between ELK and Loki?", "**ELK** builds a full-text index of every log line, so arbitrary searches are fast but storage and memory costs are high. **Loki** indexes only labels and keeps compressed raw logs in object storage, then filters the text at query time. Loki is much cheaper at scale and pairs naturally with Prometheus-style labels, but searches over huge time ranges without good labels are slower."],
            ["How would you design logging for 500 microservices on Kubernetes?", "Apps write **structured JSON to stdout** with `trace_id`. A **DaemonSet agent** (Fluent Bit, Alloy or the OTel Collector) tails node log files, adds Kubernetes metadata, drops debug lines and masks PII. It ships to a central store (Loki or OpenSearch), optionally through Kafka for buffering. Add per-team quotas and rate limits, tiered retention, and dashboards with links from traces to logs."]
          ]
        }
      ]
    },
    {
      g: "Metrics & Prometheus",
      items: [
        {
          id: "metric-types", t: "Metric types: counter, gauge, histogram, summary", level: "basic",
          tldr: "Counters only go up, gauges go both ways, histograms bucket observations on the server side of the query, summaries compute quantiles in the client.",
          points: [
            "**Counter**: a cumulative value that only increases and resets to 0 on restart. Examples: requests served, errors, bytes sent. Name ends in `_total`. Always query with `rate()` or `increase()`.",
            "**Gauge**: a current value that can go up or down. Examples: memory in use, queue depth, temperature, in-flight requests.",
            "**Histogram**: counts observations into configurable **cumulative buckets** (`_bucket{le=\"0.5\"}`) plus `_sum` and `_count`. Quantiles are computed at query time and can be **aggregated across instances**.",
            "**Summary**: the client calculates quantiles (such as 0.99) over a sliding window. They are accurate per instance but **cannot be averaged or summed** across instances.",
            "Newer **native histograms** in Prometheus use exponential, sparse buckets in a single series, so you don't have to pick bucket boundaries up front.",
            "Units in names: use base units (`_seconds`, `_bytes`), e.g. `http_request_duration_seconds`."
          ],
          table: {
            title: "Picking a metric type",
            head: ["Type", "Can go down?", "Query with", "Example"],
            rows: [
              ["Counter", "No (only reset)", "`rate()`, `increase()`", "`http_requests_total`"],
              ["Gauge", "Yes", "Raw value, `avg_over_time()`, `max()`", "`queue_depth`, `memory_bytes`"],
              ["Histogram", "No (counters inside)", "`histogram_quantile()` over `rate(_bucket)`", "`http_request_duration_seconds`"],
              ["Summary", "No", "Read `{quantile=\"0.99\"}` directly", "Legacy client latency quantiles"]
            ]
          },
          code: {
            title: "How histogram_quantile estimates percentiles from buckets",
            lang: "py",
            src: `# Cumulative buckets as Prometheus exposes them: count of observations <= le
buckets = [(0.1, 40), (0.25, 70), (0.5, 90), (1.0, 98), (float("inf"), 100)]

def histogram_quantile(q, buckets):
    total = buckets[-1][1]
    rank = q * total
    prev_le, prev_count = 0.0, 0
    for le, count in buckets:
        if count >= rank:
            if le == float("inf"):
                return prev_le       # can't interpolate into +Inf
            # linear interpolation inside the bucket
            return prev_le + (le - prev_le) * (rank - prev_count) / (count - prev_count)
        prev_le, prev_count = le, count

for q in (0.5, 0.9, 0.95, 0.99):
    print(f"p{int(q*100)} ~ {histogram_quantile(q, buckets):.3f}s")

per_bucket = [c - p for (_, c), (_, p) in zip(buckets, [(0, 0)] + buckets[:-1])]
print("per-bucket counts:", per_bucket)`,
            out: `p50 ~ 0.150s
p90 ~ 0.500s
p95 ~ 0.812s
p99 ~ 1.000s
per-bucket counts: [40, 30, 20, 8, 2]`
          },
          tips: [
            "Histogram percentiles are **estimates**: the error depends on bucket width. Put bucket boundaries near your SLO threshold (e.g. 0.3s if the SLO is “under 300 ms”).",
            "If the quantile falls in the `+Inf` bucket, Prometheus returns the upper bound of the highest finite bucket, so p99 is capped there. Add a larger bucket.",
            "Never average p99s across pods. Sum the bucket rates, then take the quantile."
          ],
          qa: [
            ["Difference between a counter and a gauge?", "A **counter** only goes up (or resets to zero on restart), so you look at its rate of change: requests per second. A **gauge** is a snapshot that can go up and down, so you look at the value itself: current memory or queue length.\nUsing a gauge for request counts breaks on restarts and loses increments between scrapes."],
            ["Histogram vs summary: which and why?", "A **histogram** exposes bucket counters, and the quantile is computed in PromQL. You can aggregate across instances and choose quantiles later, but accuracy depends on the buckets. A **summary** computes quantiles in the client. It is accurate for that one instance, but you cannot combine quantiles from many pods, and the quantiles are fixed in code.\nFor services with many replicas, use **histograms** (ideally native histograms)."],
            ["Why can't you average percentiles?", "A percentile is a position in a sorted distribution. The average of two pods' p99 values is not the p99 of the combined traffic, especially if the pods have different load. To combine you need the **underlying distribution**: sum the histogram buckets, then compute the quantile."]
          ]
        },
        {
          id: "red-use-golden", t: "RED, USE & the four golden signals", level: "basic",
          tldr: "RED for request-driven services, USE for resources, golden signals as Google's general set. They tell you what to dashboard and alert on first.",
          points: [
            "**RED** (Tom Wilkie): **R**ate (requests/s), **E**rrors (failed requests/s), **D**uration (latency distribution). Use it for every service and endpoint.",
            "**USE** (Brendan Gregg): for every resource (CPU, memory, disk, network, connection pool) check **U**tilisation (% busy), **S**aturation (queued work), **E**rrors.",
            "**Four golden signals** (Google SRE book): **latency**, **traffic**, **errors**, **saturation**. It is RED plus saturation.",
            "Measure latency for successful and failed requests **separately**: fast errors can make latency look better.",
            "Use **percentiles** (p50, p95, p99), not averages. A small slow tail hits many users, since one page load makes many calls.",
            "Saturation is the leading indicator: queue length, thread pool usage, connection pool waits, memory pressure, CPU throttling."
          ],
          table: {
            title: "Methods compared",
            head: ["Method", "Applies to", "Signals"],
            rows: [
              ["RED", "Services, endpoints, queues consumers", "Rate, Errors, Duration"],
              ["USE", "Hardware and software resources", "Utilisation, Saturation, Errors"],
              ["Golden signals", "User-facing systems in general", "Latency, Traffic, Errors, Saturation"]
            ]
          },
          code: [
            {
              title: "Averages hide the tail",
              lang: "py",
              src: `import math, statistics

# 100 request latencies in ms: most are fast, a few are very slow
latencies = [20] * 90 + [30] * 5 + [800, 900, 1200, 1500, 3000]

def percentile(data, p):
    s = sorted(data)
    rank = math.ceil(len(s) * p / 100)      # nearest-rank method
    return s[rank - 1]

print("mean:", statistics.mean(latencies), "ms")
for p in (50, 90, 95, 99):
    print(f"p{p}:", percentile(latencies, p), "ms")
print("max:", max(latencies), "ms")`,
              out: `mean: 93.5 ms
p50: 20 ms
p90: 20 ms
p95: 30 ms
p99: 1500 ms
max: 3000 ms`
            },
            {
              title: "RED in PromQL",
              lang: "text",
              src: `# Rate
sum by (service) (rate(http_requests_total[5m]))
# Errors (ratio)
sum by (service) (rate(http_requests_total{status=~"5.."}[5m]))
  / sum by (service) (rate(http_requests_total[5m]))
# Duration (p95)
histogram_quantile(0.95,
  sum by (service, le) (rate(http_request_duration_seconds_bucket[5m])))`
            }
          ],
          tips: [
            "The mean (93.5 ms) above describes no real request. p50 is 20 ms, and 1 in 100 users waits 1.5 s or more.",
            "For queues, rate and errors are not enough. Add **consumer lag** or the age of the oldest message as the saturation signal."
          ],
          qa: [
            ["What are the four golden signals?", "From the Google SRE book: **latency** (how long requests take, split by success and failure), **traffic** (demand, e.g. requests per second), **errors** (rate of failed requests, explicit or implicit like wrong content), and **saturation** (how full the service is, e.g. queue depth or CPU near its limit). If you can only measure four things on a user-facing system, measure these."],
            ["RED vs USE: when to use which?", "**RED** is for things that handle requests: services, APIs, workers. It describes what users experience. **USE** is for resources: CPU, disks, network links, connection pools. It explains why. Typically a RED alert fires, then you check USE dashboards of the dependencies to find the bottleneck."],
            ["Why use p99 latency instead of average?", "Latency distributions are long-tailed. The **average** is pulled by outliers but also hides them: a 93 ms average can mean most users get 20 ms and 1% wait seconds. **Percentiles** describe what real users experience. And since one page often makes dozens of backend calls, most page loads hit at least one p99-slow call."]
          ]
        },
        {
          id: "prometheus", t: "Prometheus architecture: pull, scrape, exporters, TSDB", level: "mid",
          tldr: "Prometheus discovers targets, scrapes their `/metrics` endpoint on an interval, stores samples in a local TSDB, and evaluates rules.",
          points: [
            "**Data model**: a time series is a metric name plus a set of labels, e.g. `http_requests_total{method=\"GET\",status=\"200\"}`, with (timestamp, float) samples.",
            "**Pull model**: Prometheus scrapes targets over HTTP every `scrape_interval` (often 15–30 s). It records `up` = 1 or 0 per target, so a dead target is visible.",
            "**Service discovery**: Kubernetes, Consul, EC2, file-based. **Relabeling** rewrites or filters targets and labels before scraping.",
            "**Exporters** translate third-party metrics into the Prometheus format: `node_exporter` (host), `kube-state-metrics`, `blackbox_exporter` (probes), MySQL, Redis and so on. Your own apps use a client library.",
            "**Pushgateway** is only for short-lived batch jobs that finish before a scrape. It is not a general push path.",
            "**TSDB**: recent samples in memory (head block) plus a write-ahead log; every 2 hours they are compacted into immutable blocks on disk. Local storage is single-node, so use **Thanos**, **Mimir** or **Cortex** (via `remote_write`) for HA, global view and long retention."
          ],
          code: {
            title: "prometheus.yml: scrape config with Kubernetes discovery",
            src: `global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - /etc/prometheus/rules/*.yml

alerting:
  alertmanagers:
    - static_configs:
        - targets: ["alertmanager:9093"]

scrape_configs:
  - job_name: node
    static_configs:
      - targets: ["10.0.1.11:9100", "10.0.1.12:9100"]

  - job_name: kubernetes-pods
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      # only scrape pods annotated prometheus.io/scrape: "true"
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        action: keep
        regex: "true"
      - source_labels: [__meta_kubernetes_namespace]
        target_label: namespace
      - source_labels: [__meta_kubernetes_pod_name]
        target_label: pod

remote_write:
  - url: https://mimir.example.com/api/v1/push`
          },
          tips: [
            "With the Prometheus Operator you write `ServiceMonitor` / `PodMonitor` objects instead of raw scrape configs.",
            "Prometheus 3.x can also **receive** OTLP metrics when the OTLP receiver is enabled, so push from OpenTelemetry is possible.",
            "Run two identical Prometheus replicas for HA. Alertmanager deduplicates their alerts."
          ],
          qa: [
            ["Why does Prometheus pull instead of push? Pros and cons?", "**Pull** gives Prometheus control: it knows the full target list, so a target that is down shows `up == 0` instead of just silence. You can scrape a target by hand with curl, and slow apps can't flood the server.\nDownsides: Prometheus must be able to reach every target (hard across firewalls or NAT), and short-lived jobs may finish before a scrape, which is why **Pushgateway** and remote-write agents exist."],
            ["What is an exporter?", "An **exporter** is a small process that reads metrics from a system that doesn't speak the Prometheus format and exposes them on `/metrics`. Examples: `node_exporter` for Linux host metrics, `mysqld_exporter`, `blackbox_exporter` for HTTP/TCP/ICMP probes. For your own code you use a **client library** instead."],
            ["How do you scale Prometheus and keep data long-term?", "One Prometheus is a single node with local disk, typically with weeks of retention. To scale: **shard** scrapes by job or hash, run HA pairs, and use `remote_write` to a horizontally scalable store such as **Mimir**, **Cortex** or **Thanos** (Thanos can also upload blocks via a sidecar). They give global queries, deduplication and object-storage retention for months or years."]
          ],
          hood: {
            impl: "Prometheus is one binary with discovery, scraping, a TSDB, a rule engine and an HTTP query API. Alertmanager is a separate process.",
            diagram: `┌──────────────┐  discover   ┌──────────────────────────────────┐
│ K8s API /    │────────────►│ Prometheus server                │
│ Consul / EC2 │             │ ┌─────────┐ ┌──────┐ ┌─────────┐ │
└──────────────┘   scrape    │ │ scraper │►│ TSDB │►│ rules   │ │
┌──────────────┐◄────────────│ └─────────┘ └──┬───┘ └────┬────┘ │
│ app /metrics │  HTTP pull  └────────────────┼──────────┼──────┘
│ node_exporter│                  PromQL API  │          │ alerts
└──────────────┘                  ┌───────────▼──┐  ┌────▼─────────┐
                                  │   Grafana    │  │ Alertmanager │
                                  └──────────────┘  └──────┬───────┘
                                                           │ route
                                           Slack / PagerDuty / email`,
            points: [
              "Head block: in-memory, append-only, backed by a **WAL** so a crash loses no acknowledged samples.",
              "Every 2 h the head is cut into a block (index + chunks + tombstones); background compaction merges blocks into larger ones.",
              "Samples are compressed with delta-of-delta timestamps and XOR-encoded values (Gorilla-style), averaging around 1–2 bytes per sample."
            ]
          }
        },
        {
          id: "promql", t: "PromQL: rate, irate, increase, histogram_quantile", level: "mid",
          tldr: "Select series with label matchers, turn counters into rates over a range, then aggregate with `sum by`.",
          points: [
            "**Instant vector**: latest value of each series (`up`). **Range vector**: samples over a window (`http_requests_total[5m]`); range vectors feed functions like `rate`.",
            "`rate(c[5m])`: per-second average increase over 5 minutes, **corrected for counter resets** and extrapolated to the window edges. Use it for alerts and most graphs.",
            "`irate(c[5m])`: uses only the **last two samples** in the window. Very reactive and spiky; good for zoomed-in graphs, bad for alerts.",
            "`increase(c[1h])`: total growth over the window (`rate` × seconds). It may return non-integers because of extrapolation.",
            "Order matters: **rate first, then sum**: `sum by (job) (rate(x[5m]))`. Summing raw counters breaks reset handling.",
            "Make the range at least **4× the scrape interval** so there are enough samples; Grafana's `$__rate_interval` does this for you.",
            "Matchers: `=`, `!=`, `=~` (regex), `!~`. Aggregations: `sum`, `avg`, `max`, `topk`, `count`, with `by` / `without`. `offset 1w` compares with last week."
          ],
          code: [
            {
              title: "Everyday queries",
              lang: "text",
              src: `# Requests per second per route, excluding health checks
sum by (route) (rate(http_requests_total{route!="/healthz"}[5m]))

# p99 latency across all pods of a service
histogram_quantile(0.99,
  sum by (le) (rate(http_request_duration_seconds_bucket{service="checkout"}[5m])))

# Top 5 pods by CPU
topk(5, sum by (pod) (rate(container_cpu_usage_seconds_total{namespace="prod"}[5m])))

# Targets that are down
up == 0

# Traffic compared with the same time last week
sum(rate(http_requests_total[5m])) / sum(rate(http_requests_total[5m] offset 1w))

# Disk will be full within 4 hours (linear prediction)
predict_linear(node_filesystem_avail_bytes{mountpoint="/"}[6h], 4 * 3600) < 0`
            },
            {
              title: "What rate/increase/irate do with a counter reset",
              lang: "js",
              src: `// Counter samples scraped every 15s: [timestampSec, value]. The process restarted at t=45.
const samples = [[0, 100], [15, 130], [30, 160], [45, 10], [60, 40]];

function increase(s) {
  let total = 0;
  for (let i = 1; i < s.length; i++) {
    const d = s[i][1] - s[i - 1][1];
    total += d >= 0 ? d : s[i][1];   // a drop means reset: count from zero again
  }
  return total;
}
const span = samples.at(-1)[0] - samples[0][0];
const inc = increase(samples);
console.log('increase =', inc);
console.log('rate     =', (inc / span).toFixed(2), 'per second');

const [a, b] = samples.slice(-2);   // irate: only the last two points
console.log('irate    =', ((b[1] - a[1]) / (b[0] - a[0])).toFixed(2), 'per second');
console.log('naive last-first =', samples.at(-1)[1] - samples[0][1], '(wrong, ignores reset)');`,
              out: `increase = 100
rate     = 1.67 per second
irate    = 2.00 per second
naive last-first = -60 (wrong, ignores reset)`
            }
          ],
          tips: [
            "This toy version skips Prometheus's **extrapolation** to the window edges, which is why real `increase()` can return values like 99.7.",
            "`histogram_quantile` needs the `le` label kept in the `by` clause. Dropping it gives an empty result.",
            "Use `rate` on counters only. For gauges use `deriv()`, `delta()` or `*_over_time()` functions."
          ],
          qa: [
            ["Difference between rate, irate and increase?", "`rate()` is the **per-second average** over the whole range, smoothed and reset-aware: use it for alerts and dashboards. `irate()` uses only the **last two samples**, so it reacts instantly but is noisy and can miss short spikes between points. `increase()` is the **total increase** over the range, which is just `rate` times the range length."],
            ["Why must you apply rate() before sum()?", "Counters reset to zero when a process restarts. `rate()` detects resets **per series** by seeing the value drop. If you sum first, one pod's reset looks like a small dip in the total and the reset logic can't work, giving wrong or negative results. So it is always `sum(rate(x[5m]))`, never `rate(sum(x)[5m])`."],
            ["How do you calculate p95 latency across all instances?", "`histogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[5m])))`. First take the per-second rate of every bucket counter, then sum the buckets across instances while **keeping `le`**, then let `histogram_quantile` interpolate. Add other labels to `by` (such as `route`) to get one p95 per route."]
          ]
        },
        {
          id: "rules-alertmanager", t: "Recording rules, alerting rules & Alertmanager", level: "adv",
          tldr: "Recording rules precompute expensive queries; alerting rules fire when an expression stays true for a duration; Alertmanager groups, routes, inhibits and silences.",
          points: [
            "**Recording rules** evaluate a PromQL expression on an interval and save the result as a new series. Naming convention: `level:metric:operations`, e.g. `job:http_requests:rate5m`. They make dashboards fast and are the base for SLO alerts.",
            "**Alerting rules** have `expr`, `for` (how long it must stay true, moving the alert from **pending** to **firing**), `labels` (such as `severity`) and `annotations` (summary, runbook URL).",
            "`keep_firing_for` keeps an alert firing for a while after the condition clears, to reduce flapping.",
            "**Alertmanager**: **grouping** (one notification for 50 pods failing), **routing** tree by labels to receivers, **inhibition** (mute warnings when a related critical alert fires), **silences** (mute during maintenance), and deduplication across HA Prometheus pairs.",
            "Timers: `group_wait` (wait to batch the first notification), `group_interval` (wait before sending updates for a group), `repeat_interval` (re-notify if still firing)."
          ],
          code: [
            {
              title: "Rules file",
              src: `groups:
  - name: checkout.rules
    interval: 30s
    rules:
      - record: job:http_requests:rate5m
        expr: sum by (job) (rate(http_requests_total[5m]))

      - record: job:http_errors:ratio_rate5m
        expr: |
          sum by (job) (rate(http_requests_total{status=~"5.."}[5m]))
            / sum by (job) (rate(http_requests_total[5m]))

      - alert: HighErrorRate
        expr: job:http_errors:ratio_rate5m{job="checkout"} > 0.05
        for: 5m
        keep_firing_for: 5m
        labels:
          severity: critical
          team: payments
        annotations:
          summary: "Checkout 5xx ratio is {{ $value | humanizePercentage }}"
          runbook_url: https://runbooks.example.com/checkout/high-error-rate`
            },
            {
              title: "alertmanager.yml: grouping, routing, inhibition",
              src: `route:
  receiver: default-slack
  group_by: [alertname, cluster, service]
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  routes:
    - matchers: [severity="critical"]
      receiver: pagerduty-oncall
    - matchers: [team="payments", severity="warning"]
      receiver: payments-slack

inhibit_rules:
  # if the whole cluster is down, don't also page for every service in it
  - source_matchers: [alertname="ClusterDown"]
    target_matchers: [severity=~"warning|critical"]
    equal: [cluster]

receivers:
  - name: default-slack
    slack_configs:
      - channel: "#alerts"
  - name: payments-slack
    slack_configs:
      - channel: "#payments-alerts"
  - name: pagerduty-oncall
    pagerduty_configs:
      - routing_key: <secret>`
            }
          ],
          tips: [
            "A `for:` that is too short causes flapping pages; too long delays detection. SLO burn-rate alerts handle this trade-off better than fixed thresholds.",
            "Test rules with `promtool check rules` and `promtool test rules` in CI.",
            "Alert when data is missing too: `absent(up{job=\"checkout\"})` catches a job that disappeared from discovery."
          ],
          qa: [
            ["What are recording rules and why use them?", "**Recording rules** run a PromQL query on a schedule and store the result as a new time series. Dashboards and alerts then read a cheap precomputed series instead of re-running a heavy aggregation over thousands of series on every refresh. They also give consistent definitions (one `error_ratio` everyone uses) and are the building block for SLO and burn-rate rules."],
            ["What does Alertmanager do that Prometheus does not?", "Prometheus only decides that an alert is firing. **Alertmanager** handles notification: it **deduplicates** alerts from HA replicas, **groups** related alerts into one message, **routes** them by labels to the right team and channel, **inhibits** lower-priority alerts when a root-cause alert fires, applies **silences** for maintenance, and repeats or resolves notifications."],
            ["How would you stop an alert storm when a whole cluster goes down?", "Group by `cluster` and `alertname` so you get one message, not hundreds. Add an **inhibition rule** so a `ClusterDown` or `NodeDown` alert mutes the dependent service alerts with the same `cluster` label. Long term, alert on **symptoms** (SLO burn) so one user-facing problem gives one page."]
          ],
          hood: {
            impl: "Each alert moves through a small state machine in Prometheus, then through Alertmanager's pipeline before anyone is notified.",
            diagram: `Prometheus rule eval (every evaluation_interval)
  expr false ──► inactive
  expr true  ──► pending ──(true for 'for')──► firing ──► sent to AM
                    ▲            │ false               │ false
                    └── reset ◄──┘                     ▼
                                                    resolved

Alertmanager pipeline
┌──────────┐  ┌──────────┐  ┌─────────┐  ┌─────────┐  ┌──────────┐
│ route &  │─►│ inhibit  │─►│ silence │─►│ dedupe  │─►│ notify   │
│ group    │  │ rules    │  │ match   │  │ (HA log)│  │ receiver │
└──────────┘  └──────────┘  └─────────┘  └─────────┘  └──────────┘`,
            points: [
              "Prometheus resends firing alerts to Alertmanager regularly; Alertmanager treats an alert as resolved if it stops receiving it.",
              "Alertmanager peers gossip silences and notification logs, so an HA cluster sends one notification, not one per instance."
            ]
          }
        },
        {
          id: "grafana-backends", t: "Grafana dashboards, Jaeger/Tempo & APM tools", level: "mid",
          tldr: "Grafana visualises many data sources in one place. Jaeger and Tempo store traces. Datadog and New Relic sell the whole stack as a hosted APM.",
          points: [
            "**Grafana** connects to data sources (Prometheus, Loki, Tempo, Elasticsearch, CloudWatch, SQL) and renders panels; it does not store metrics itself.",
            "Good dashboards: **template variables** (`$service`, `$env`), RED panels at the top, then dependencies and USE panels; **annotations** for deploys; links from panels to traces and logs.",
            "Manage dashboards **as code** (JSON provisioning, Terraform, Jsonnet/Grafonnet) and review them like code. Grafana can also run alerts.",
            "**Jaeger** (CNCF): trace storage and UI. Jaeger v2 is built on the OpenTelemetry Collector and accepts OTLP natively. Storage: Cassandra, Elasticsearch/OpenSearch, Badger, or memory.",
            "**Grafana Tempo**: stores traces only in object storage, indexed by trace id, so it is cheap. Find traces through **TraceQL**, exemplars or trace ids in logs.",
            "**APM SaaS** (Datadog, New Relic, Dynatrace, Elastic APM, Honeycomb): agents with auto-instrumentation, service maps, correlated logs/metrics/traces, RUM and synthetics out of the box. Fast to adopt, but cost grows with hosts, ingest volume and custom metrics."
          ],
          table: {
            title: "Self-hosted open source vs SaaS APM",
            head: ["Aspect", "OSS (Prometheus/Grafana/Loki/Tempo)", "SaaS APM (Datadog, New Relic)"],
            rows: [
              ["Setup", "You run and scale it", "Install agent, done"],
              ["Cost model", "Infra + engineers' time", "Per host, per GB ingested, per custom metric"],
              ["Lock-in", "Low, open formats", "Higher, unless you instrument with OpenTelemetry"],
              ["Features", "Compose from parts", "Integrated: APM, RUM, synthetics, security, AI insights"],
              ["Best for", "Platform teams, large volume, cost control", "Small teams, quick time-to-value"]
            ]
          },
          code: {
            title: "TraceQL in Tempo: slow or failing checkout spans",
            lang: "text",
            src: `{ resource.service.name = "checkout" && span.http.route = "/api/pay" && duration > 2s }

{ resource.service.name = "checkout" && status = error }`
          },
          tips: [
            "A dashboard nobody looks at during incidents is noise. Start each service dashboard with the SLO and RED panels.",
            "Instrument with **OpenTelemetry** even if you buy a SaaS APM, so you can switch vendors by changing the exporter."
          ],
          qa: [
            ["What makes a good Grafana dashboard?", "It answers one question for one audience. For a service: SLO status and **RED** panels at the top, then **saturation** and dependencies, then details. Use template variables instead of copy-pasted dashboards, consistent units and colours, **deploy annotations**, and links to logs, traces and the runbook. Keep it under version control."],
            ["Jaeger vs Tempo?", "Both store and show distributed traces. **Jaeger** indexes span attributes in a database such as Elasticsearch or Cassandra, so search by tags is rich but storage costs more. **Tempo** stores traces in object storage keyed by trace id with a light index, so it is cheap at very high volume and relies on TraceQL, exemplars and log links for discovery. Both accept OTLP."],
            ["When would you choose Datadog or New Relic over a self-hosted stack?", "When the team is small, needs results quickly, and the bill is acceptable: you get **auto-instrumentation**, service maps, RUM, synthetics and correlation without running anything. Self-host when ingest volume makes SaaS pricing painful, data must stay in your network, or you have a platform team. Either way, using OpenTelemetry keeps the exit door open."]
          ]
        }
      ]
    },
    {
      g: "Distributed tracing & OpenTelemetry",
      items: [
        {
          id: "distributed-tracing", t: "Distributed tracing: spans & W3C trace context", level: "mid",
          tldr: "A trace is a tree of spans with one trace id; the context is passed between services in the `traceparent` header.",
          points: [
            "A **span** is one timed operation: name, start and end time, **trace id**, **span id**, **parent span id**, kind (server, client, producer, consumer, internal), status, **attributes** and **events**.",
            "The **root span** has no parent. Child spans form a tree, shown as a waterfall where you see which hop took the time.",
            "**Context propagation**: the caller injects context into outgoing headers; the callee extracts it and makes its spans children. For queues, put it in message headers.",
            "W3C `traceparent`: `00-<32 hex trace-id>-<16 hex parent-id>-<2 hex flags>`. Flag bit `01` = **sampled**. All-zero ids and version `ff` are invalid.",
            "`tracestate` carries vendor-specific data. **Baggage** (separate `baggage` header) carries app key-values such as `tenant=acme` to all downstream services; don't put secrets in it.",
            "Older formats: Zipkin **B3** (`X-B3-TraceId`), Jaeger `uber-trace-id`, AWS `X-Amzn-Trace-Id`. OTel propagators can read and write several."
          ],
          code: {
            title: "Parsing and forwarding traceparent",
            lang: "js",
            src: `function parseTraceparent(header) {
  const m = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/.exec(header.trim());
  if (!m) return null;
  const [, version, traceId, parentId, flags] = m;
  if (version === 'ff' || /^0+$/.test(traceId) || /^0+$/.test(parentId)) return null;
  return { version, traceId, parentId, sampled: (parseInt(flags, 16) & 1) === 1 };
}

function childHeader(ctx, newSpanId) {
  // same trace-id, our span becomes the parent of the next hop
  return \`00-\${ctx.traceId}-\${newSpanId}-\${ctx.sampled ? '01' : '00'}\`;
}

const incoming = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
const ctx = parseTraceparent(incoming);
console.log(ctx);
console.log(childHeader(ctx, 'b7ad6b7169203331'));
console.log(parseTraceparent('00-00000000000000000000000000000000-00f067aa0ba902b7-01'));
console.log(parseTraceparent('00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01'));`,
            out: `{
  version: '00',
  traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
  parentId: '00f067aa0ba902b7',
  sampled: true
}
00-4bf92f3577b34da6a3ce929d0e0e4736-b7ad6b7169203331-01
null
null`
          },
          tips: [
            "The spec requires **lowercase** hex in `traceparent`; a value with uppercase is invalid and must be ignored (start a new trace).",
            "Broken traces usually mean one hop doesn't propagate: a custom HTTP client, a thread pool or async hop that loses context, or a proxy that strips headers.",
            "Name spans by **operation**, not by value: `GET /users/{id}`, not `GET /users/123`."
          ],
          qa: [
            ["What is a span and what does it contain?", "A **span** represents one unit of work, such as an HTTP request handled, a DB query or a call to another service. It has a name, start and end timestamps, trace id, its own span id, the parent span id, a kind, a status, **attributes** (key-values like `http.response.status_code`), **events** (timestamped logs inside the span, like an exception) and links to other spans."],
            ["How does context propagation work across services?", "The calling service's instrumentation **injects** the current trace context into the outgoing request, normally the W3C `traceparent` header (plus `tracestate` and `baggage`). The receiving service **extracts** it, starts a server span with the same trace id and the caller's span as parent, and stores it in its in-process context so nested spans and logs pick it up. For Kafka or SQS the context goes into message headers."],
            ["Explain the traceparent header.", "Format: `version-traceid-parentid-flags`, for example `00-4bf9…4736-00f0…02b7-01`. **Version** is `00`. **trace-id** is 16 bytes (32 hex) and is the same for the whole trace. **parent-id** is 8 bytes (16 hex): the span id of the caller. **trace-flags**: bit 0 is the **sampled** flag, telling downstream services that the caller recorded this trace."],
            ["Tracing vs logging: why not just log with a request id?", "Logs with a request id let you collect events for one request, but you rebuild timing and causality by hand. **Traces** record parent-child structure and exact durations, so you see immediately that 1.8 s of a 2 s request was a single DB call in service C, including parallel calls and retries. They complement each other: put the trace id in every log line."]
          ],
          hood: {
            impl: "Each service extracts the incoming context, creates its own span with a new span id, and injects that span id as the parent for the next hop.",
            diagram: `trace-id 4bf9…4736 (same everywhere)

 Gateway            Orders              Payments
┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│ span A       │   │ span B       │   │ span C       │
│ parent: -    │──►│ parent: A    │──►│ parent: B    │
└──────────────┘   └──────────────┘   └──────────────┘
  traceparent:        traceparent:
  00-4bf9…-A-01       00-4bf9…-B-01

Waterfall view
A ├──────────────────────────────────────┤ 820 ms
B    ├───────────────────────────────┤     700 ms
C        ├────────────────────────┤        610 ms  ◄ slow hop`,
            points: [
              "Inside a process, the context lives in thread-local or async-local storage, so nested calls and log appenders can read the current span.",
              "Spans are exported asynchronously in batches. The backend rebuilds the tree from parent ids, so spans can arrive in any order."
            ]
          }
        },
        {
          id: "sampling", t: "Sampling: head vs tail", level: "adv",
          tldr: "Head sampling decides at the first span from the trace id; tail sampling decides after the whole trace is seen, so it can keep every error and slow trace.",
          points: [
            "Tracing every request at high traffic is expensive (network, storage, CPU). **Sampling** keeps a representative subset.",
            "**Head sampling**: the root service decides up front, e.g. 10% by trace id, and passes the decision downstream via the sampled flag. Cheap and simple, but blind: a rare error trace is dropped 90% of the time.",
            "OTel samplers: `AlwaysOn`, `AlwaysOff`, `TraceIdRatioBased`, and `ParentBased(root=...)`, which follows the caller's decision so traces aren't cut in half.",
            "**Tail sampling**: all spans go to a Collector layer that buffers each trace for a few seconds, then applies policies: keep all errors, all traces over 1 s, 5% of the rest.",
            "Tail sampling needs all spans of a trace on the **same Collector instance**: use the `loadbalancing` exporter keyed by trace id in front of the tail-sampling tier. It costs memory and adds a decision delay.",
            "Metrics should be computed **before** sampling (or from all spans), otherwise request rates and error counts are wrong. Record the sampling rate to extrapolate."
          ],
          table: {
            title: "Head vs tail sampling",
            head: ["Aspect", "Head sampling", "Tail sampling"],
            rows: [
              ["Decision time", "At the root span", "After the trace completes"],
              ["Can keep all errors / slow traces?", "No", "Yes"],
              ["Cost", "Lowest; unsampled spans never exported", "All spans sent to Collectors and buffered"],
              ["Where", "In the SDK", "In the Collector (`tail_sampling` processor)"],
              ["Complexity", "Trivial", "Needs trace-id-aware load balancing and memory sizing"]
            ]
          },
          code: [
            {
              title: "Deterministic head sampling vs tail policies",
              lang: "py",
              src: `# Head sampling, in the spirit of OTel's TraceIdRatioBased: decide from the trace id alone,
# so every service makes the SAME decision for the same trace.
def keep(trace_id_hex, ratio):
    low64 = int(trace_id_hex[-16:], 16)          # lower 8 bytes of the trace id
    return low64 < ratio * 2**64

traces = [
    "4bf92f3577b34da6a3ce929d0e0e4736",
    "0af7651916cd43dd8448eb211c80319c",
    "5b8aa5a2d2c872e8321cf37308d69df2",
    "a3ce929d0e0e47360000000000000001",
]
for t in traces:
    print(t[:8], "kept" if keep(t, 0.25) else "dropped")

# Tail sampling decides after the trace is complete
def tail_keep(trace):
    return trace["error"] or trace["duration_ms"] > 1000 or trace["id"] % 100 == 0

done = [{"id": 7, "error": False, "duration_ms": 80},
        {"id": 8, "error": True, "duration_ms": 95},
        {"id": 9, "error": False, "duration_ms": 2400}]
print([t["id"] for t in done if tail_keep(t)])`,
              out: `4bf92f35 dropped
0af76519 dropped
5b8aa5a2 kept
a3ce929d kept
[8, 9]`
            },
            {
              title: "Collector tail_sampling processor",
              src: `processors:
  tail_sampling:
    decision_wait: 10s          # buffer spans this long before deciding
    num_traces: 100000
    policies:
      - name: keep-errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: keep-slow
        type: latency
        latency: { threshold_ms: 1000 }
      - name: sample-rest
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }`
            }
          ],
          tips: [
            "Policies are OR-ed: a trace is kept if **any** policy says sample (unless you use `and` or drop policies).",
            "Common hybrid: ParentBased head sampling at a generous rate in SDKs, plus tail sampling in the Collector to cut volume further while keeping errors."
          ],
          qa: [
            ["Head-based vs tail-based sampling?", "**Head-based** sampling decides when the trace starts, usually from a hash of the trace id, and propagates the decision in the sampled flag. It is cheap but cannot know whether the request will fail or be slow. **Tail-based** sampling buffers all spans of a trace in a Collector and decides after it finishes, so it can keep 100% of errors and slow traces and only a small share of healthy ones, at the cost of memory, network and complexity."],
            ["How do you run tail sampling at scale?", "Two Collector tiers. The first tier receives spans from apps and uses the **load-balancing exporter** to route by trace id, so all spans of one trace reach the same second-tier instance. The second tier runs the `tail_sampling` processor with policies and exports to the backend. Size memory for `decision_wait` × spans per second, and watch dropped-trace metrics."],
            ["If you sample 10% of traces, can you still compute error rates from traces?", "Only if you know the sampling rate and it is unbiased, and even then low-volume endpoints get noisy. With tail sampling that keeps all errors, trace-based error ratios are **biased**. The better practice is to compute RED metrics from **all** requests (app metrics, or the Collector's span-metrics connector before sampling) and use traces for debugging."]
          ]
        },
        {
          id: "opentelemetry", t: "OpenTelemetry: API, SDK, Collector, OTLP", level: "mid",
          tldr: "OpenTelemetry is the vendor-neutral CNCF standard for producing and shipping traces, metrics and logs: instrument once, send anywhere.",
          points: [
            "**API**: interfaces your code and libraries call (`tracer.start_as_current_span`). With no SDK installed it is a no-op, so libraries can depend on it safely.",
            "**SDK**: the implementation: samplers, span processors (batching), resource detection, metric readers and **exporters**.",
            "**Collector**: a separate binary (agent on each node or a gateway tier) with pipelines of **receivers → processors → exporters**, plus **connectors** that turn one signal into another (e.g. spans → RED metrics).",
            "**OTLP**: the native protocol over gRPC (port **4317**) or HTTP/protobuf (port **4318**). Most backends now accept it directly.",
            "**Auto-instrumentation**: agents or wrappers (Java agent, `opentelemetry-instrument` for Python, Node `--require` hooks, Kubernetes Operator injection, eBPF) that instrument popular frameworks without code changes.",
            "**Manual instrumentation**: you create spans and attributes for business logic (`order.id`, `cart.items`) and custom metrics.",
            "**Semantic conventions**: standard attribute names such as `service.name`, `http.request.method`, `http.response.status_code`, `db.system`, so tools understand data from any language. Set `service.name` on every service."
          ],
          code: [
            {
              title: "Python: manual span with the SDK (needs opentelemetry-sdk + OTLP exporter)",
              lang: "py",
              src: `from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.trace.sampling import ParentBased, TraceIdRatioBased
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter

provider = TracerProvider(
    resource=Resource.create({"service.name": "checkout", "deployment.environment.name": "prod"}),
    sampler=ParentBased(TraceIdRatioBased(0.1)),
)
provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint="otel-collector:4317", insecure=True)))
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("checkout.payments")

def charge(order):
    with tracer.start_as_current_span("charge card") as span:
        span.set_attribute("order.id", order.id)
        try:
            gateway.charge(order)
        except Exception as exc:
            span.record_exception(exc)
            span.set_status(trace.Status(trace.StatusCode.ERROR))
            raise`
            },
            {
              title: "Collector config: OTLP in, process, fan out",
              src: `receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }

processors:
  memory_limiter: { check_interval: 1s, limit_percentage: 80 }
  k8sattributes: {}                       # add pod, namespace, deployment
  batch: {}

connectors:
  spanmetrics: {}                         # RED metrics from every span, before sampling

exporters:
  otlp/tempo: { endpoint: tempo:4317, tls: { insecure: true } }
  prometheusremotewrite: { endpoint: http://mimir/api/v1/push }
  otlphttp/loki: { endpoint: http://loki:3100/otlp }

service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, batch]
      exporters: [otlp/tempo, spanmetrics]
    metrics:
      receivers: [otlp, spanmetrics]
      processors: [memory_limiter, batch]
      exporters: [prometheusremotewrite]
    logs:
      receivers: [otlp]
      processors: [memory_limiter, k8sattributes, batch]
      exporters: [otlphttp/loki]`
            },
            {
              title: "Zero-code instrumentation via environment variables",
              lang: "bash",
              src: `pip install opentelemetry-distro opentelemetry-exporter-otlp
opentelemetry-bootstrap -a install          # installs instrumentations for detected libs

export OTEL_SERVICE_NAME=checkout
export OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318
export OTEL_TRACES_SAMPLER=parentbased_traceidratio
export OTEL_TRACES_SAMPLER_ARG=0.1
opentelemetry-instrument python app.py

# Java: same env vars, plus the agent jar
java -javaagent:opentelemetry-javaagent.jar -jar app.jar`
            }
          ],
          tips: [
            "Put `memory_limiter` first and `batch` last in processor lists.",
            "Use a Collector instead of exporting straight to a vendor: retries, batching, PII scrubbing and backend changes then happen in one place, not in every app.",
            "Traces and metrics are stable in most languages; logs are stable in the spec but SDK maturity varies by language; profiles are still in development. Check the status page for your language."
          ],
          qa: [
            ["What is OpenTelemetry and what problem does it solve?", "**OpenTelemetry** (OTel) is a CNCF project that merged OpenTracing and OpenCensus. It provides a vendor-neutral **API, SDKs, the Collector and the OTLP protocol** for traces, metrics and logs. Before it, every vendor had its own agent and format, so switching meant re-instrumenting. With OTel you instrument once and change only exporter config to move between Jaeger, Tempo, Datadog or others."],
            ["Difference between the OTel API and SDK?", "The **API** is the thin set of interfaces used to create spans and metrics; without an SDK it does nothing, which is why library authors depend only on it. The **SDK** is what the application owner installs and configures: sampling, processors, resource attributes and exporters. This split keeps libraries free of vendor or config decisions."],
            ["Why run an OpenTelemetry Collector?", "It **decouples apps from backends**. Apps send OTLP to a nearby Collector; the Collector batches, retries, adds Kubernetes metadata, drops or redacts data, does tail sampling, generates span metrics, and exports to one or many backends. Changing vendors or adding a destination becomes a config change, not a redeploy of every service. Run it as an **agent** (DaemonSet or sidecar) and/or a **gateway** (central Deployment)."],
            ["Auto vs manual instrumentation?", "**Auto-instrumentation** hooks into known frameworks and clients (HTTP servers, gRPC, JDBC, Redis, Kafka) via an agent or monkey-patching, so you get spans and propagation with no code changes. **Manual** instrumentation adds spans and attributes for your own business operations. In practice you start with auto and add manual spans where the waterfall has unexplained gaps."],
            ["What are semantic conventions and why do they matter?", "**Semantic conventions** are the agreed names and meanings for attributes, spans and metrics, e.g. `service.name`, `http.request.method`, `http.response.status_code`, `db.system`, `http.server.request.duration`. If every team and language uses the same keys, backends can build service maps, RED dashboards and cross-service queries automatically."]
          ],
          hood: {
            impl: "Inside an app the SDK pipes spans through samplers and processors to an exporter; the Collector repeats the pattern as configurable pipelines.",
            diagram: `Application process
┌──────────────────────────────────────────────────────────┐
│ your code ─► OTel API ─► SDK                             │
│                          ├─ Sampler (ParentBased 10%)    │
│                          ├─ BatchSpanProcessor           │
│                          └─ OTLP exporter ───────┐       │
└──────────────────────────────────────────────────┼───────┘
                                OTLP gRPC :4317    │
OpenTelemetry Collector                            ▼
┌──────────────────────────────────────────────────────────┐
│ receivers ──► processors ─────────────► exporters        │
│ otlp          memory_limiter            otlp → Tempo     │
│ prometheus    k8sattributes             remote_write →   │
│ filelog       tail_sampling, batch        Mimir          │
│                 connectors: spanmetrics  otlphttp → Loki │
└──────────────────────────────────────────────────────────┘`,
            points: [
              "The **resource** (service.name, k8s.pod.name, host) is attached once per batch, not per span, which keeps payloads small.",
              "`BatchSpanProcessor` queues ended spans and exports them in the background; if the queue fills, spans are dropped rather than blocking requests.",
              "A **connector** is both an exporter of one pipeline and a receiver of another, which is how span metrics are generated."
            ]
          }
        }
      ]
    },
    {
      g: "SLOs, alerting & incidents",
      items: [
        {
          id: "sli-slo-sla", t: "SLIs, SLOs, SLAs & error budgets", level: "basic",
          tldr: "SLI = what you measure, SLO = the target you aim for, SLA = what you promise customers with penalties; the error budget is the allowed failure, 1 − SLO.",
          points: [
            "**SLI**: a ratio of good events to valid events, e.g. requests served under 300 ms with non-5xx / all requests. Measure as close to the user as you can (load balancer, client).",
            "**SLO**: a target for an SLI over a window, e.g. 99.9% over 30 rolling days. Set by engineering and product together, based on what users need, not on what you have today.",
            "**SLA**: an external contract with consequences (credits). It should be **looser** than the SLO so you get warned before you breach it.",
            "**Error budget** = 1 − SLO. With 99.9% you may fail 0.1% of requests, about **43 minutes** of full downtime per 30 days.",
            "**Error budget policy**: if the budget is spent, freeze risky releases and focus on reliability; if budget remains, ship faster and experiment.",
            "100% is the wrong target: users can't tell 99.999% from 100% through their own Wi-Fi, and each extra nine costs a lot more."
          ],
          table: {
            title: "SLI, SLO, SLA",
            head: ["Term", "What it is", "Owner", "Example"],
            rows: [
              ["SLI", "Measurement", "Engineering", "Share of requests with status < 500 and latency < 300 ms"],
              ["SLO", "Internal target", "Engineering + product", "99.9% of requests good over 30 days"],
              ["SLA", "Customer contract", "Business / legal", "99.5% monthly or 10% service credit"],
              ["Error budget", "Allowed unreliability", "Shared", "0.1% of requests ≈ 43.2 min/30 days"]
            ]
          },
          code: {
            title: "Error budget math",
            lang: "py",
            src: `slo = 0.999                      # 99.9% of requests succeed over 30 days
window_min = 30 * 24 * 60

budget_fraction = 1 - slo
print(f"error budget: {budget_fraction:.1%} of requests")
print(f"as full downtime: {budget_fraction * window_min:.1f} minutes / 30 days")

requests = 50_000_000
allowed = round(requests * budget_fraction)
failed = 31_000
print(f"allowed failures: {allowed:,}")
print(f"used so far: {failed / allowed:.0%}, remaining: {allowed - failed:,}")

for nines in ("99", "99.9", "99.95", "99.99"):
    down = (1 - float(nines) / 100) * window_min
    print(f"{nines:>6}% -> {down:7.1f} min/month")`,
            out: `error budget: 0.1% of requests
as full downtime: 43.2 minutes / 30 days
allowed failures: 50,000
used so far: 62%, remaining: 19,000
    99% ->   432.0 min/month
  99.9% ->    43.2 min/month
 99.95% ->    21.6 min/month
 99.99% ->     4.3 min/month`
          },
          tips: [
            "A dependency chain multiplies availability: three serial services at 99.9% each give about 99.7% at best.",
            "Request-based SLOs (good/total) suit high-traffic APIs. Time-based SLOs (good minutes / total minutes) suit low-traffic or batch systems."
          ],
          qa: [
            ["Difference between SLI, SLO and SLA?", "An **SLI** is a measurement of service level, such as the share of successful requests. An **SLO** is the internal target for that SLI over a window, such as 99.9% over 30 days. An **SLA** is a contract with customers that includes consequences such as refunds if a level is missed. SLAs are set looser than SLOs so the team reacts before money is at stake."],
            ["What is an error budget and how is it used?", "The **error budget** is the amount of unreliability the SLO allows: 1 − SLO. At 99.9% over 30 days that is 0.1% of requests or about 43 minutes of total outage. It turns reliability into a shared, objective number: while budget remains, teams can ship fast and take risks; when it's exhausted, the **error budget policy** says to slow releases and invest in reliability."],
            ["How would you choose SLIs for an e-commerce checkout API?", "**Availability**: share of checkout requests that don't return 5xx (measured at the load balancer). **Latency**: share served under, say, 500 ms. Maybe **correctness**: share of orders that reach the payment provider and are confirmed. Exclude bad client input (4xx) from the denominator, and measure from the user's side where possible."],
            ["Why not aim for 100% availability?", "It's impossible and wasteful. Users' networks and devices are less reliable than your service, so they can't notice the difference past a point. Each extra nine needs much more redundancy, slower change and more cost. And a 100% target leaves **zero error budget**, which means you could never deploy safely."]
          ]
        },
        {
          id: "burn-rate", t: "Burn-rate alerting (multiwindow, multi-burn-rate)", level: "adv",
          tldr: "Alert on how fast the error budget is being spent, using a long window for significance and a short window for fast reset.",
          points: [
            "**Burn rate** = observed error ratio / allowed error ratio. Burn rate 1 spends exactly the whole budget in the SLO window; burn rate 10 spends it in a tenth of the time.",
            "Static thresholds (“error rate > 1% for 5 min”) are either noisy or slow. Burn-rate alerts tie urgency to **budget impact**.",
            "SRE workbook recommendation for a 30-day SLO: **page** at burn 14.4 over 1 h (2% of budget), **page** at burn 6 over 6 h (5%), **ticket** at burn 1 over 3 days (10%).",
            "**Multiwindow**: also require a **short window** (about 1/12 of the long one: 5 m, 30 m, 6 h) to be above the threshold, so the alert stops soon after the problem is fixed.",
            "Build it from **recording rules** for the error ratio at each window (5m, 30m, 1h, 6h, 3d) to keep evaluation cheap.",
            "Tools like **Sloth** and **Pyrra** (and Grafana SLO, Datadog, Google Cloud) generate these rules from a short SLO spec."
          ],
          table: {
            title: "Recommended burn-rate alerts (30-day SLO)",
            head: ["Severity", "Long window", "Short window", "Burn rate", "Budget spent"],
            rows: [
              ["Page", "1 h", "5 m", "14.4", "2%"],
              ["Page", "6 h", "30 m", "6", "5%"],
              ["Ticket", "3 d", "6 h", "1", "10%"]
            ]
          },
          code: [
            {
              title: "Burn-rate math",
              lang: "py",
              src: `SLO = 0.999
BUDGET = 1 - SLO
PERIOD_H = 30 * 24

def burn_rate(error_ratio):
    return error_ratio / BUDGET

def budget_spent(rate, hours):
    return rate * hours / PERIOD_H

# Google SRE workbook multiwindow, multi-burn-rate policy
policies = [  # (long window h, short window h, burn threshold, action)
    (1, 5 / 60, 14.4, "page"),
    (6, 0.5, 6, "page"),
    (72, 6, 1, "ticket"),
]
for long_h, short_h, thr, action in policies:
    print(f"{action:6} burn>{thr:<4} over {long_h}h -> {budget_spent(thr, long_h):.0%} of budget")

def evaluate(err_long, err_short, thr):
    return burn_rate(err_long) > thr and burn_rate(err_short) > thr

print("errors 2% for 1h, still 2% now :", evaluate(0.02, 0.02, 14.4))
print("errors 2% for 1h, recovered now:", evaluate(0.02, 0.0005, 14.4))
print("hours to exhaust at 1.5% errors:", round(PERIOD_H / burn_rate(0.015), 1))`,
              out: `page   burn>14.4 over 1h -> 2% of budget
page   burn>6    over 6h -> 5% of budget
ticket burn>1    over 72h -> 10% of budget
errors 2% for 1h, still 2% now : True
errors 2% for 1h, recovered now: False
hours to exhaust at 1.5% errors: 48.0`
            },
            {
              title: "Prometheus fast-burn page for a 99.9% SLO",
              src: `groups:
  - name: checkout-slo
    rules:
      - record: slo:error_ratio:rate5m
        expr: |
          sum(rate(http_requests_total{job="checkout",status=~"5.."}[5m]))
            / sum(rate(http_requests_total{job="checkout"}[5m]))
      - record: slo:error_ratio:rate1h
        expr: |
          sum(rate(http_requests_total{job="checkout",status=~"5.."}[1h]))
            / sum(rate(http_requests_total{job="checkout"}[1h]))

      - alert: CheckoutErrorBudgetFastBurn
        expr: |
          slo:error_ratio:rate1h > (14.4 * 0.001)
          and
          slo:error_ratio:rate5m > (14.4 * 0.001)
        labels:
          severity: page
        annotations:
          summary: "Checkout is burning its 30d error budget 14x too fast"
          runbook_url: https://runbooks.example.com/checkout/slo-burn`
            }
          ],
          tips: [
            "Low-traffic services make burn-rate alerts noisy: a single failure can be a 5% error ratio. Use synthetic traffic, combine services, or lengthen windows.",
            "The `for:` clause is usually unnecessary here because the long window already provides significance."
          ],
          qa: [
            ["What is burn rate?", "**Burn rate** is how fast you consume the error budget relative to the SLO. It equals the current error ratio divided by the allowed error ratio. With a 99.9% SLO (0.1% budget), a 1.4% error rate is a burn rate of 14, which would spend the 30-day budget in about two days."],
            ["Why multiwindow, multi-burn-rate alerts instead of a fixed error threshold?", "A fixed threshold can't tell a 2-minute blip from a slow leak. **Multiple burn rates** match urgency to budget impact: a fast burn pages immediately, a slow burn opens a ticket. **Multiple windows** add a short window so the alert only fires while the problem is still happening and resets minutes after recovery, giving good precision, recall and reset time together."],
            ["Where does 14.4 come from?", "It's the burn rate that spends **2% of a 30-day budget in 1 hour**: 0.02 × 720 h / 1 h = 14.4. Teams consider losing 2% of the month's budget in an hour serious enough to wake someone up."],
            ["How do you handle SLO alerting for a service with very low traffic?", "Few requests mean one error swings the ratio wildly. Options: add **synthetic traffic** so there's a steady base, **group** related low-traffic services into one SLO, use **longer windows** or a minimum request count in the alert (`and sum(rate(...)) > X`), or change the SLO to a time-based one."]
          ],
          hood: {
            impl: "Each alert is an AND of two windows on the same burn threshold: the long window proves significance, the short window proves it is still happening.",
            diagram: `error ratio
 2.0% ┤        ┌────────────┐
      │        │  incident  │
1.44% ┼────────┼────────────┼────────── threshold (14.4 × 0.1%)
      │        │            │
 0.0% ┴────────┘            └───────────────────────► time
               t0          t1 (fixed)

1h window  > thr :      ├─(after ~45 min)──────────┤ stays high ~1h
5m window  > thr :      ├──────────────────┤ drops ~5 min after t1
alert (AND)      :         ├───────────────┤ ◄ resets quickly`,
            points: [
              "Without the short window the alert would keep firing for up to an hour after the fix.",
              "The long window gives detection time = (budget fraction × period) / error ratio, so bigger incidents are detected faster."
            ]
          }
        },
        {
          id: "alerting-practices", t: "Alerting best practices & runbooks", level: "mid",
          tldr: "Page only for urgent, user-visible, actionable problems; send everything else to tickets or dashboards; every alert links to a runbook.",
          points: [
            "Alert on **symptoms** (users see errors or slowness, SLO burning), not **causes** (CPU 90%, one pod restarted). Causes belong on dashboards and in tickets.",
            "Every page must be **urgent, actionable and needing human judgement**. If the response is always the same, automate it.",
            "**Alert fatigue**: too many noisy or non-actionable alerts make people ignore all of them. Track alerts per shift and the share that needed action; delete or tune the rest.",
            "**Severity levels**: page (wake someone now), ticket (business hours), info (no notification).",
            "Each alert has an owner, a clear summary with impact, a **runbook** link, and a dashboard link.",
            "A **runbook** (playbook) says what the alert means, how to check impact, first mitigation steps (roll back, scale, fail over), escalation contacts and links."
          ],
          table: {
            title: "Symptom vs cause alerts",
            head: ["Cause-based (avoid paging)", "Symptom-based (page)"],
            rows: [
              ["CPU > 90% on a node", "p99 checkout latency breaching SLO"],
              ["Pod restarted", "Error budget burn rate 14× for 1 h"],
              ["Disk 80% full", "Disk will be full within 4 h (predictive, ticket or page)"],
              ["DB replica lag 5 s", "Users read stale orders (correctness SLI failing)"]
            ]
          },
          tips: [
            "Review every page in a weekly on-call handover: was it actionable? If not, fix or delete the alert.",
            "Alert on **absence** of data (exporter down, no requests at all) as well; silence is not health.",
            "Don't page on single-instance metrics in a horizontally scaled service; the load balancer should route around one bad pod."
          ],
          qa: [
            ["What is alert fatigue and how do you fix it?", "**Alert fatigue** is when on-call engineers get so many noisy, duplicate or non-actionable alerts that they start ignoring or muting them, and miss real incidents. Fix it by moving to **symptom-based SLO alerts**, deleting alerts nobody acts on, grouping and inhibiting duplicates, downgrading cause alerts to tickets, and reviewing alert quality every on-call rotation."],
            ["Symptom-based vs cause-based alerting?", "**Symptom-based** alerts fire on what users experience: errors, latency, failed transactions. **Cause-based** alerts fire on possible reasons: high CPU, a restart. Causes often don't hurt users (CPU at 95% may be fine) and many causes give one symptom. Page on symptoms; use cause metrics on dashboards to debug once paged."],
            ["What makes a good runbook?", "It is short and linked from the alert. It explains **what the alert means and its user impact**, how to confirm it (queries, dashboards), **safe first actions** (roll back the last deploy, scale out, fail over, disable a feature flag), when and whom to escalate to, and links to architecture docs. It is updated after every incident where it was wrong."],
            ["How would you review an existing noisy alerting setup?", "Pull alert history for the last month: count by alert, how often it was acknowledged, how often someone actually acted. Delete or downgrade alerts with no action, merge duplicates, add `for` or burn-rate logic to flappy ones, make sure every remaining page has an owner, runbook and severity, and add SLO burn alerts for the main user journeys."]
          ]
        },
        {
          id: "incident-management", t: "On-call & incident management", level: "mid",
          tldr: "Detect fast, mitigate first, communicate clearly with defined roles, then learn through blameless postmortems.",
          points: [
            "**On-call**: a rotation with primary and secondary, clear **escalation** policies (PagerDuty, Opsgenie, Grafana OnCall), handover notes and a sustainable load (Google suggests at most about 2 incidents per 12-hour shift).",
            "**Severity** levels (SEV1–SEV4) based on user impact decide who joins, how fast, and how often updates go out.",
            "Roles: **Incident Commander** (coordinates, decides, does not debug), **Ops / tech lead** (hands on keyboard), **Communications lead** (status page, stakeholders), **Scribe** (timeline).",
            "**Mitigate before root cause**: roll back, fail over, scale out, flip a feature flag. Debug fully after users are safe.",
            "**Blameless postmortem**: timeline, impact, root cause and contributing factors, what went well, action items with owners. Focus on systems and processes, not on who made the mistake.",
            "Metrics: **MTTD** (time to detect), **MTTA** (to acknowledge), **MTTR** (to recover/resolve), **MTBF** (between failures). Reduce MTTD with good SLO alerts and MTTR with runbooks, rollbacks and observability."
          ],
          table: {
            title: "Example severity scheme",
            head: ["Severity", "Impact", "Response"],
            rows: [
              ["SEV1", "Full outage or data loss for many users", "Page now, IC + comms, updates every 15–30 min"],
              ["SEV2", "Major feature broken or degraded for many", "Page now, IC assigned"],
              ["SEV3", "Minor feature or small user subset affected", "Business hours, ticket"],
              ["SEV4", "No user impact, cosmetic or internal", "Backlog"]
            ]
          },
          code: {
            title: "MTTD and MTTR from incident timestamps",
            lang: "py",
            src: `from datetime import datetime as dt

incidents = [  # started, detected, resolved
    ("2026-11-02 10:00", "2026-11-02 10:06", "2026-11-02 10:51"),
    ("2026-11-09 22:15", "2026-11-09 22:17", "2026-11-09 22:40"),
    ("2026-11-20 03:30", "2026-11-20 03:58", "2026-11-20 05:10"),
]
f = "%Y-%m-%d %H:%M"
def mins(a, b):
    return (dt.strptime(b, f) - dt.strptime(a, f)).total_seconds() / 60

ttd = [mins(s, d) for s, d, _ in incidents]
ttr = [mins(s, r) for s, _, r in incidents]
print("MTTD:", round(sum(ttd) / len(ttd), 1), "min")
print("MTTR:", round(sum(ttr) / len(ttr), 1), "min")
print("worst TTR:", max(ttr), "min")`,
            out: `MTTD: 12.0 min
MTTR: 58.7 min
worst TTR: 100.0 min`
          },
          tips: [
            "MTTR is ambiguous (repair, recover, respond, resolve). Say which one you mean and whether it is measured from impact start or from detection.",
            "Averages hide bad incidents; also look at the worst cases. The 3 a.m. incident above took 28 minutes just to detect.",
            "Postmortem action items without owners and due dates rarely get done."
          ],
          qa: [
            ["What does an incident commander do?", "The **incident commander** owns the incident, not the fix. They set severity, assign roles (ops lead, comms, scribe), keep the team focused on mitigation, make decisions such as rolling back, make sure stakeholders get regular updates, and declare the incident resolved and a postmortem owner. They avoid debugging themselves so they keep the big picture."],
            ["What is a blameless postmortem?", "A written review after an incident that asks **what** happened and **why the system allowed it**, not **who** caused it. It contains the timeline, impact, root cause and contributing factors, detection and response gaps, what went well, and owned action items. Blamelessness matters because people who fear punishment hide information, and then the same failure repeats."],
            ["Walk me through how you handle a SEV1 page.", "Acknowledge quickly, open an incident channel and **declare severity**; take or assign the IC role. Check the SLO dashboard to confirm impact and scope. Look for **recent changes** (deploys, config, flags) and **mitigate first**: roll back, fail over, or shed load. Post status updates on a fixed cadence. Once stable, confirm recovery with metrics, close the incident and schedule the postmortem."],
            ["How do you reduce MTTR?", "Detect sooner (**SLO burn alerts**, synthetics), diagnose faster (dashboards per service, traces with logs linked, runbooks, deploy annotations), and recover faster (one-click **rollback**, feature flags, automated failover, canary releases that limit blast radius). Practise with game days so the process is familiar."]
          ]
        },
        {
          id: "synthetic-rum-health", t: "Synthetic monitoring, RUM & health checks", level: "basic",
          tldr: "Synthetics test the system with scripted traffic; RUM measures what real users experience; health checks tell the platform whether an instance can serve.",
          points: [
            "**Synthetic monitoring**: scripted probes or browser journeys (login, checkout) run from several regions on a schedule. Catches outages even with no traffic, gives a clean baseline; covers only the paths you scripted.",
            "**RUM** (real user monitoring): a JS or mobile SDK records real page loads, **Core Web Vitals** (LCP, INP, CLS), JS errors and slow API calls, by browser, country and device.",
            "Use both: synthetics for availability alerts and pre-production checks, RUM for true user experience and long-tail problems.",
            "**Liveness** probe: is the process stuck? Failing restarts the container. Keep it cheap and **don't check dependencies**, or a DB blip will restart every pod.",
            "**Readiness** probe: can this instance take traffic now? Failing removes it from load balancing without restarting. It may check critical dependencies and warm-up.",
            "**Startup** probe: protects slow-starting apps by holding off liveness checks until the app has started."
          ],
          table: {
            title: "Synthetic vs RUM",
            head: ["Aspect", "Synthetic", "RUM"],
            rows: [
              ["Traffic", "Scripted, controlled", "Real users"],
              ["Works with no users?", "Yes (nights, new features)", "No"],
              ["Coverage", "Only scripted journeys", "Every device, network, region"],
              ["Best for", "Uptime alerts, SLA checks, regressions", "Real experience, Web Vitals, long tail"],
              ["Tools", "Blackbox exporter, Checkly, Datadog Synthetics", "Datadog RUM, New Relic Browser, Grafana Faro, Sentry"]
            ]
          },
          code: {
            title: "Kubernetes probes",
            src: `containers:
  - name: api
    image: example/api:1.4.2
    ports: [{ containerPort: 8080 }]
    startupProbe:              # allow up to 30 × 5s = 150s to start
      httpGet: { path: /healthz/live, port: 8080 }
      failureThreshold: 30
      periodSeconds: 5
    livenessProbe:             # process only: no DB or downstream checks
      httpGet: { path: /healthz/live, port: 8080 }
      periodSeconds: 10
      failureThreshold: 3
    readinessProbe:            # ready to serve: warmed up, critical deps reachable
      httpGet: { path: /healthz/ready, port: 8080 }
      periodSeconds: 5
      failureThreshold: 2`
          },
          tips: [
            "A deep health check that calls every downstream service can cause **cascading failures**: one slow dependency marks all pods unready and the whole service goes down.",
            "Exclude health-check and synthetic traffic from user-facing SLIs, or tag it so it can be filtered."
          ],
          qa: [
            ["Synthetic monitoring vs real user monitoring?", "**Synthetic monitoring** runs scripted requests or browser flows from known locations on a schedule. It works with zero traffic and gives a stable baseline, but only covers what you scripted. **RUM** instruments real users' browsers or apps and shows what they actually experience across devices, networks and regions, but needs traffic and is noisier. Teams use synthetics for alerting and RUM for experience analysis."],
            ["Liveness vs readiness probe?", "A **liveness** probe answers “is this process alive or stuck?”; failing it makes Kubernetes **restart** the container. A **readiness** probe answers “can it serve traffic right now?”; failing it **removes the pod from Service endpoints** but leaves it running. Liveness should be shallow; readiness can check warm-up and essential dependencies."],
            ["Should a health check verify the database connection?", "Not in **liveness**: if the DB has a blip, every pod fails liveness and gets restarted, which makes the outage worse. In **readiness** it can make sense if the instance truly can't serve without it, but if all pods depend on the same DB they'd all go unready at once. Often it's better to stay ready, return fast errors, and let SLO alerts on the error rate tell the story."]
          ]
        }
      ]
    },
    {
      g: "Production practice",
      items: [
        {
          id: "cardinality-cost", t: "Cardinality & telemetry cost control", level: "adv",
          tldr: "Every unique label combination is a new series; unbounded labels and unsampled data are the main drivers of observability bills.",
          points: [
            "**Cardinality** of a metric = product of distinct values of its labels. Each series costs memory in Prometheus's head block and money per series in SaaS tools.",
            "Unbounded labels to avoid: user id, email, request id, trace id, session id, full URL path with ids, raw error messages, timestamps. Put them in logs or traces instead.",
            "Find offenders: Prometheus TSDB status page (`/tsdb-status`), `topk(10, count by (__name__) ({__name__=~\".+\"}))`, `scrape_series_added`, vendor usage reports.",
            "Controls: `metric_relabel_configs` to drop metrics or labels, `sample_limit` / `label_limit` per scrape job, recording rules plus shorter retention for raw data, aggregating in the Collector.",
            "Logs: drop debug in production, **sample** repetitive success logs, don't log full payloads, route audit or rarely-read logs to cheap object storage, set retention per tier.",
            "Traces: head or tail sampling, drop health-check spans, limit attribute sizes. Show each team its own telemetry cost (showback) so they own it."
          ],
          table: {
            title: "Cost levers by signal",
            head: ["Signal", "Main cost driver", "Levers"],
            rows: [
              ["Metrics", "Active series (cardinality)", "Drop labels, relabel, fewer histogram buckets, recording rules, downsampling"],
              ["Logs", "GB ingested and indexed, retention", "Levels, sampling, drop noisy lines, Loki labels only, tiered storage"],
              ["Traces", "Spans per second", "Head/tail sampling, drop health checks, attribute limits"],
              ["All", "Data nobody reads", "Usage audits, per-team quotas and showback"]
            ]
          },
          code: [
            {
              title: "How labels multiply series",
              lang: "py",
              src: `# Each label multiplies the number of time series for one metric name
labels = {
    "method": 5,          # GET, POST, ...
    "route": 40,          # templated: /users/{id}, not /users/123
    "status": 8,
    "instance": 30,
}
series = 1
for name, values in labels.items():
    series *= values
print("http_requests_total series:", f"{series:,}")

buckets = 12  # a histogram adds one series per bucket + _sum + _count
print("as a histogram:", f"{series * (buckets + 2):,}")

labels["user_id"] = 50_000   # the classic mistake
print("with user_id label:", f"{series * labels['user_id']:,}")`,
              out: `http_requests_total series: 48,000
as a histogram: 672,000
with user_id label: 2,400,000,000`
            },
            {
              title: "Drop expensive metrics and labels at scrape time",
              src: `scrape_configs:
  - job_name: api
    sample_limit: 50000                 # fail the scrape if a target explodes
    kubernetes_sd_configs: [{ role: pod }]
    metric_relabel_configs:
      - source_labels: [__name__]
        regex: "go_gc_.*|process_.*"    # unused metrics
        action: drop
      - regex: "pod_template_hash|request_id"
        action: labeldrop               # remove high-cardinality labels`
            }
          ],
          tips: [
            "The 48,000 above is the worst case; in practice not every combination exists. But one unbounded label is always enough to blow up memory.",
            "Status codes as classes (`2xx`, `5xx`) instead of exact codes cut cardinality when exact codes are not needed.",
            "Observability backends built for high-cardinality events (columnar stores) handle user ids better than Prometheus, but they still bill by volume."
          ],
          qa: [
            ["What is cardinality and why does it matter in Prometheus?", "**Cardinality** is the number of unique time series, i.e. distinct combinations of metric name and label values. Every active series takes memory in the TSDB head and index, so very high cardinality slows queries, makes Prometheus run out of memory, and in SaaS tools increases the bill. A single label like `user_id` can turn thousands of series into millions."],
            ["A developer wants to add user_id as a metric label. What do you say?", "No for metrics: user ids are **unbounded**, so the series count grows with the user base. If they need per-user analysis, put `user.id` on **spans and logs**, where high cardinality is fine, and query it there. If they need a few key customers, use a bounded label like `tier` or an allowlist of top tenants."],
            ["Your observability bill doubled this quarter. How do you cut it?", "First **measure**: break down spend by signal, team and service, and find the top metrics by series and top log sources by GB. Then: drop unused metrics and high-cardinality labels via relabeling, reduce histogram buckets, add or increase **trace sampling** (tail-sample to keep errors), drop debug and health-check logs, shorten retention or move cold data to object storage, and give teams quotas and **showback** so cost stays visible."],
            ["How do you stop one bad deploy from exploding your metrics?", "Set **guardrails**: `sample_limit` and `label_limit` on scrape jobs so an exploding target fails its scrape instead of filling the TSDB; per-tenant series limits in Mimir/Cortex; CI linting of metric names and labels; and an alert on `prometheus_tsdb_head_series` growth so you see it within minutes."]
          ]
        },
        {
          id: "debugging-scenarios", t: "Debugging scenarios: latency spike & error rate up", level: "adv",
          tldr: "Start from the user-facing symptom, scope it (who, where, since when), check what changed, then drill down from metrics to traces to logs and profiles.",
          points: [
            "**Scope first**: all endpoints or one? All regions, versions, pods, customers or a subset? Since when exactly? Slice the RED metrics by label.",
            "**What changed?** Deploys, config, feature flags, traffic shape, dependency releases, infrastructure events. Deploy annotations on dashboards make this quick.",
            "**Latency spike**: compare p50 vs p99 (all slow = saturation or a slow dependency; only the tail = GC pauses, lock contention, cold caches, retries, noisy neighbours). Open slow exemplar traces to see which span grew.",
            "**Error rate up**: split by status code and route. 5xx from your code vs 502/503/504 from the proxy (upstream down or timing out) vs one dependency failing. Read the error logs filtered by `trace_id` from failing traces.",
            "Check **saturation** (USE) of the suspected component: CPU throttling, connection pool waits, thread pools, DB locks, queue lag, memory and GC.",
            "**Mitigate first** (roll back, scale out, fail over, disable the flag), then confirm recovery on the same graph that showed the symptom, then root-cause."
          ],
          table: {
            title: "Symptom → likely causes → where to look",
            head: ["Symptom", "Likely causes", "Evidence"],
            rows: [
              ["p99 up, p50 flat", "GC pauses, lock contention, retries, one slow pod or AZ", "Traces by pod, GC metrics, profiles"],
              ["p50 and p99 up together", "Saturation, slow dependency, more traffic", "USE dashboards, dependency span durations"],
              ["5xx only on one version", "Bad deploy", "Errors by `version` label; roll back"],
              ["504 / timeouts", "Downstream slow, pool exhaustion", "Client spans, pool wait metrics"],
              ["Errors for one customer", "Data-specific bug, quota, tenant config", "Logs and traces filtered by tenant"],
              ["Gradual slowdown over days", "Memory leak, growing table, missing index", "Memory trend, DB slow query log, profiles"]
            ]
          },
          code: {
            title: "Queries to run while scoping",
            lang: "text",
            src: `# Which route got slower? (compare with 1 hour ago)
histogram_quantile(0.99, sum by (route, le) (rate(http_request_duration_seconds_bucket[5m])))
  / histogram_quantile(0.99, sum by (route, le) (rate(http_request_duration_seconds_bucket[5m] offset 1h)))

# Errors split by version: did the new release cause it?
sum by (version, status) (rate(http_requests_total{status=~"5.."}[5m]))

# Is a dependency the problem? (client-side span metrics from the OTel spanmetrics connector)
histogram_quantile(0.99, sum by (le, span_name) (rate(traces_span_metrics_duration_milliseconds_bucket{service_name="checkout", span_kind="SPAN_KIND_CLIENT"}[5m])))

# Is the pod CPU-throttled?
rate(container_cpu_cfs_throttled_periods_total[5m]) / rate(container_cpu_cfs_periods_total[5m])`
          },
          tips: [
            "Say your process out loud in interviews: symptom → scope → change → drill down → mitigate → verify → root cause → prevent.",
            "Retries amplify incidents: a slow dependency plus aggressive client retries multiplies its load. Look for retry storms in traces.",
            "Span-metric names depend on the connector version and exporter config; check your actual metric names before writing alerts."
          ],
          qa: [
            ["p99 latency of an API doubled after lunch. How do you investigate?", "Confirm on the SLO dashboard and **scope** it: which routes, pods, zones, versions; is p50 also up? Check **what changed** at that time (deploy annotation, config, traffic). Open **exemplar traces** from the slow bucket and compare with fast ones: which span grew? If it's a DB span, check slow query logs and DB saturation; if it's in-process time, check CPU throttling, GC and a **profile**. Mitigate (roll back or scale) if users are hurt, then root-cause."],
            ["Error rate jumped from 0.1% to 5%. What are your first steps?", "Acknowledge and declare an incident if the SLO is burning fast. **Break down** errors by status code, route, version and pod. If errors line up with a deploy, **roll back** first. If they're 502/503/504, look at the upstream or a dependency; trace a failing request to the span with error status and read its logs by `trace_id`. Check dependency health and saturation. Communicate impact while working, then verify the error ratio returns to baseline."],
            ["Metrics look fine but users complain the app is slow. Why might that be?", "Your metrics might measure the **wrong place**: server time excludes network, CDN, DNS, TLS and browser rendering, so check **RUM** and synthetics. Averages may hide a tail affecting specific users. The problem may be limited to one region, device or customer that disappears in aggregates. Or requests time out at the load balancer and never reach the app's metrics. Slice by user attributes and compare client-side and server-side timings."],
            ["How do the three pillars work together in a real investigation?", "**Metrics** alert you and narrow scope (checkout p99 up, only in eu-west, version 4.2). An **exemplar** or trace search gives a slow **trace**, which shows the time is in the payments client span. The span's `trace_id` pulls the matching **logs**, which show connection-pool timeouts. A **profile** or pool metric confirms the cause. Each signal answers a different question."]
          ]
        }
      ]
    }
  ]
});
