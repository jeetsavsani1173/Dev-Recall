/* Dev Recall — Kubernetes interview cheat sheet.
   Sources consulted: kubernetes.io docs (concepts, tasks, reference, blog incl. the Nov 2025
   Ingress NGINX retirement post), gateway-api.sigs.k8s.io, the kubernetes/autoscaler VPA docs,
   helm.sh, kustomize docs, EKS/GKE/AKS docs, and common question lists (roadmap.sh,
   InterviewBit, GeeksforGeeks, popular GitHub interview repos). Written in our own words.
   Manifests and kubectl commands are illustrative and have no `out`. */
DR.register({
  id: "kubernetes",
  module: "devops",
  title: "Kubernetes",
  sub: "Architecture, workloads, networking, scaling, security and troubleshooting",
  lang: "yaml",
  intro: "Kubernetes interviews check that you understand the **declarative model**: you describe desired state, and controllers keep pulling the cluster toward it. Expect questions on architecture, Pods and Deployments, Services and Ingress/Gateway, config, storage, resources and probes, scaling, scheduling, RBAC, and live debugging (`CrashLoopBackOff`, `Pending`). Read the 15-minute revision first, then use **Quiz** mode and answer out loud as if you were on call.",
  quick: [
    "**Control plane**: kube-apiserver (the only component that talks to etcd), etcd (state store), kube-scheduler (picks a node), kube-controller-manager (reconciliation loops), cloud-controller-manager (cloud LBs, nodes, routes).",
    "**Node**: kubelet (runs Pods via the **CRI**, e.g. containerd or CRI-O), kube-proxy (Service rules), container runtime. Docker shim was removed in 1.24, but Docker-built images still run.",
    "Everything is **desired state vs actual state**. Controllers watch the API server and act to close the gap. That loop is called **reconciliation**.",
    "A **Pod** is the smallest unit: one or more containers sharing a network namespace (same IP, `localhost`) and volumes. Pods are disposable; controllers recreate them.",
    "**Deployment → ReplicaSet → Pods**. A rolling update creates a new ReplicaSet. `maxSurge`/`maxUnavailable` default to 25%. `kubectl rollout undo` rolls back.",
    "**StatefulSet** = stable names (`db-0`), ordered start, one PVC per Pod. **DaemonSet** = one Pod per node. **Job** = run to completion. **CronJob** = Job on a schedule.",
    "Service types: **ClusterIP** (default, internal), **NodePort** (30000–32767), **LoadBalancer** (cloud LB), **ExternalName** (DNS CNAME), **headless** (`clusterIP: None`, DNS returns Pod IPs).",
    "Service DNS: `<svc>.<ns>.svc.cluster.local`, served by CoreDNS. Pods find Services by name, not IP.",
    "**Ingress** is frozen; **Gateway API** (GatewayClass, Gateway, HTTPRoute) is its successor. The community **ingress-nginx** controller was retired in March 2026.",
    "ConfigMaps hold config; Secrets hold sensitive data but are only **base64-encoded**, not encrypted. Enable encryption at rest and lock them down with RBAC.",
    "**Requests** are used for scheduling; **limits** cap usage. CPU over limit is **throttled**; memory over limit is **OOMKilled** (exit 137). QoS: Guaranteed, Burstable, BestEffort.",
    "Probes: **liveness** failure restarts the container; **readiness** failure removes the Pod from Service endpoints; **startup** holds off the other two until the app has booted.",
    "Scaling: **HPA** adds Pods, **VPA** resizes requests, **Cluster Autoscaler/Karpenter** add nodes when Pods are Pending.",
    "Scheduling controls: `nodeSelector`, node/pod **affinity** and anti-affinity, **taints** (on nodes) + **tolerations** (on Pods), **topologySpreadConstraints**.",
    "Security: **RBAC** (Role/ClusterRole + bindings), **ServiceAccounts** for Pod identity, **NetworkPolicy** (needs a supporting CNI), **Pod Security Standards** (privileged, baseline, restricted).",
    "Debug order: `kubectl get` → `describe` (Events!) → `logs --previous` → `exec`/`debug` → `get events`. Pending = scheduling problem; CrashLoopBackOff = the app keeps exiting."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "why-k8s", t: "Why Kubernetes & managed offerings", level: "basic",
          tldr: "Kubernetes is a container orchestrator: you declare what should run, and it schedules, heals, scales and connects it across many machines.",
          points: [
            "Containers solve packaging. Running hundreds of them across many machines needs **scheduling, self-healing, service discovery, rolling updates, scaling and config management**. Kubernetes provides all of these behind one API.",
            "It is **declarative**: you store desired state (YAML) in the API, and controllers keep reality matching it. This fits GitOps tools such as Argo CD and Flux well.",
            "It is **portable** and **extensible**: the same API runs on any cloud or on-prem, and CRDs plus operators let you add your own resource types.",
            "Costs: real operational complexity, a steep learning curve, and overhead that is not worth it for one small app. A PaaS, serverless containers or plain VMs can be a better fit.",
            "**Managed Kubernetes** (EKS, GKE, AKS) runs and upgrades the control plane for you. You still own workloads, node upgrades (unless you use a fully managed node mode), add-ons and security.",
            "Upstream supports the **three newest minor versions**, each for about 14 months. Plan for an upgrade roughly every few months; managed providers add their own support windows."
          ],
          table: {
            title: "Managed Kubernetes at a glance",
            head: ["", "EKS (AWS)", "GKE (Google)", "AKS (Azure)"],
            rows: [
              ["Hands-off mode", "EKS Auto Mode", "GKE Autopilot", "AKS Automatic"],
              ["Default Pod networking", "Amazon VPC CNI (Pods get VPC IPs)", "VPC-native (alias IPs)", "Azure CNI (several modes)"],
              ["Pod → cloud identity", "IRSA or EKS Pod Identity", "Workload Identity Federation", "Microsoft Entra Workload ID"],
              ["Node autoscaling", "Cluster Autoscaler or Karpenter", "Cluster Autoscaler / node auto-provisioning", "Cluster Autoscaler or Node Auto Provisioning (Karpenter-based)"]
            ]
          },
          tips: [
            "Don't say 'Kubernetes replaces Docker'. Docker builds images; Kubernetes orchestrates containers, and uses containerd or CRI-O to run them.",
            "In a 'should we use Kubernetes?' question, talk about team size, number of services and ops maturity. Saying 'not yet' is a valid senior answer."
          ],
          qa: [
            ["Why do we need Kubernetes if we already have Docker?", "Docker (and containers in general) solves **packaging and running one container on one host**. Kubernetes solves **orchestration across many hosts**: placing containers on nodes, restarting them when they die, rolling out new versions without downtime, load balancing, scaling, and injecting config and secrets.\nSo they work at different layers. Kubernetes runs images built with Docker through a CRI runtime such as containerd."],
            ["When would you NOT use Kubernetes?", "When the **operational cost is bigger than the benefit**: a single small app, a tiny team without platform skills, or workloads that fit serverless or a PaaS (Cloud Run, App Runner, Fargate, Heroku-style platforms).\nKubernetes pays off with many services, multiple teams, or a need for portability and fine control."],
            ["What does a managed service like EKS, GKE or AKS actually manage?", "The **control plane**: API server, etcd, scheduler and controllers, including their high availability, backups and patching. You usually still manage **node pools** and upgrades (unless you use Autopilot, EKS Auto Mode or AKS Automatic), add-ons such as ingress and CSI drivers, RBAC, network policies and your workloads.\nMention **shared responsibility**: the provider secures the control plane; you secure what you deploy."]
          ]
        },
        {
          id: "architecture", t: "Cluster architecture", level: "basic",
          tldr: "A control plane stores and decides; worker nodes run the Pods. Everything talks through the kube-apiserver.",
          points: [
            "**kube-apiserver**: the REST front door. It authenticates, authorizes, runs admission, validates, and is the **only** component that reads and writes etcd. It scales horizontally.",
            "**etcd**: a consistent key-value store using the **Raft** consensus protocol. Run 3 or 5 members (odd numbers keep quorum). Losing etcd without a backup means losing the cluster state.",
            "**kube-scheduler**: watches for Pods with no `nodeName`, **filters** nodes that can't fit them, **scores** the rest, and binds the Pod to the best node.",
            "**kube-controller-manager**: one binary running many controllers (Deployment, ReplicaSet, Node, Job, EndpointSlice, ServiceAccount...). **cloud-controller-manager** holds the cloud-specific loops: nodes, routes and LoadBalancer Services.",
            "**kubelet** (on every node): watches Pods bound to its node, starts containers through the **CRI**, mounts volumes, runs probes and reports status. **kube-proxy** programs Service rules. The **container runtime** (containerd, CRI-O) pulls images and runs containers.",
            "Plug-in interfaces: **CRI** (runtime), **CNI** (Pod networking, e.g. Calico, Cilium), **CSI** (storage). Add-ons such as CoreDNS and metrics-server run as normal Pods."
          ],
          table: {
            title: "Who does what",
            head: ["Component", "Runs on", "If it is down..."],
            rows: [
              ["kube-apiserver", "Control plane", "No changes or kubectl; running Pods keep running"],
              ["etcd", "Control plane", "API can't read/write state; restore from snapshot if data is lost"],
              ["kube-scheduler", "Control plane", "New Pods stay Pending; existing Pods are fine"],
              ["controller-manager", "Control plane", "No self-healing or rollouts; nothing reacts to changes"],
              ["kubelet", "Every node", "Node goes NotReady; its Pods are evicted after a timeout"],
              ["kube-proxy", "Every node", "Service rules on that node go stale"]
            ]
          },
          tips: [
            "Components never call each other directly to hand off work. They all **watch the API server**. This loose coupling is why the system recovers well.",
            "A dead control plane does not kill running apps. The data plane keeps serving; you just can't change anything."
          ],
          qa: [
            ["Explain the Kubernetes architecture.", "There is a **control plane** and **worker nodes**. The control plane has the **kube-apiserver** (the only entry point, backed by **etcd**), the **scheduler** that picks nodes for new Pods, the **controller-manager** that runs reconciliation loops, and optionally the **cloud-controller-manager** for cloud resources.\nEach node runs the **kubelet**, which makes sure the Pods assigned to it are running through a CRI runtime such as containerd, plus **kube-proxy** for Service networking. Every component coordinates by watching the API server."],
            ["Why does etcd need an odd number of members?", "etcd uses **Raft**, which needs a **majority (quorum)** to commit writes. 3 members tolerate 1 failure and 5 tolerate 2. A 4th member adds no extra fault tolerance (quorum becomes 3) but adds network cost, so odd sizes are the norm."],
            ["How does the scheduler choose a node?", "Two phases. **Filtering** removes nodes that can't run the Pod: not enough allocatable CPU or memory for the **requests**, taints without tolerations, failing nodeSelector or affinity, port conflicts, volume zone limits. **Scoring** ranks the rest (spread, image locality, affinity preferences, balanced usage).\nThe top node wins and the scheduler writes a **binding** to the API server. The kubelet on that node then picks the Pod up."],
            ["What is the difference between the controller-manager and the cloud-controller-manager?", "The **kube-controller-manager** runs cloud-agnostic controllers (Deployments, ReplicaSets, Jobs, nodes lifecycle, EndpointSlices). The **cloud-controller-manager** contains the provider-specific parts: creating a cloud load balancer for a `LoadBalancer` Service, setting up routes, and checking whether a VM behind a node still exists. Splitting them lets cloud providers ship code independently of Kubernetes releases."]
          ],
          hood: {
            impl: "Every component is a client of the API server. They use **watch** streams, so changes are pushed to them, and they write results back as object updates.",
            diagram: `┌──────────────────────── Control plane ─────────────────────────┐
│                                                                │
│  ┌────────────┐   ┌──────────────────┐   ┌──────────────────┐  │
│  │ scheduler  │──►│  kube-apiserver  │◄──│ controller-mgr   │  │
│  └────────────┘   └────────┬─────────┘   │ cloud-ctrl-mgr   │  │
│                            │             └──────────────────┘  │
│                      ┌─────▼─────┐                             │
│                      │   etcd    │  (Raft, 3 or 5 members)     │
│                      └───────────┘                             │
└────────────────────────────┬───────────────────────────────────┘
                             │ watch / update (HTTPS)
          ┌──────────────────┴───────────────────┐
┌─────────▼──────────┐                ┌──────────▼─────────┐
│ Node 1             │                │ Node 2             │
│ kubelet ──CRI──►   │                │ kubelet ──CRI──►   │
│   containerd       │                │   containerd       │
│ kube-proxy, CNI    │                │ kube-proxy, CNI    │
│ [Pod] [Pod]        │                │ [Pod] [Pod] [Pod]  │
└────────────────────┘                └────────────────────┘`,
            points: [
              "Watches use **resourceVersion**, so a client that reconnects resumes from where it left off instead of re-reading everything.",
              "Controllers and the scheduler run with **leader election** (via a Lease object), so you can run several replicas but only one is active.",
              "The kubelet also sends **node heartbeats** as Lease updates. If they stop, the node controller marks the node NotReady and later evicts its Pods."
            ]
          }
        },
        {
          id: "declarative-model", t: "Declarative model, reconciliation & kubectl apply", level: "adv",
          tldr: "You write desired state into the API. Controllers keep comparing it with actual state and act until they match.",
          points: [
            "Every object has `spec` (**desired state**, written by you) and `status` (**observed state**, written by controllers). Controllers try to make status match spec.",
            "A **reconciliation loop** is: watch → compare desired vs actual → take one step → repeat. It is **level-triggered**: it looks at the current state, not just the event, so missed events don't break it.",
            "**Imperative** (`kubectl run`, `kubectl scale`) changes state directly. **Declarative** (`kubectl apply -f`) stores files that are the source of truth, which suits Git and code review.",
            "`kubectl apply` makes a **3-way merge**: your new file, the last applied config (an annotation) and the live object. So fields set by others (like HPA-controlled `replicas`) can survive.",
            "**Server-side apply** (`kubectl apply --server-side`) moves that merge into the API server and tracks **field ownership** in `managedFields`, reporting conflicts when two managers set the same field.",
            "On write, the API server runs: **authentication → authorization (RBAC) → mutating admission → schema validation → validating admission → persist to etcd**."
          ],
          code: {
            title: "Imperative vs declarative",
            lang: "bash",
            src: `# Imperative: quick, but nothing records it
kubectl create deployment web --image=nginx:1.27 --replicas=3
kubectl scale deployment web --replicas=5

# Generate YAML instead, then manage it declaratively
kubectl create deployment web --image=nginx:1.27 --dry-run=client -o yaml > web.yaml
kubectl diff -f web.yaml        # what would change on the server
kubectl apply -f web.yaml       # create or update to match the file
kubectl apply -f k8s/ --server-side --field-manager=ci`
          },
          tips: [
            "Do not mix `kubectl edit` or `kubectl scale` with GitOps. The next sync overwrites your manual change, or worse, the drift goes unnoticed.",
            "If an HPA manages a Deployment, **leave `replicas` out of the manifest**. Otherwise every apply resets the replica count."
          ],
          qa: [
            ["What is a reconciliation loop?", "A controller's core loop: **observe** the current state through API watches, **compare** it with the desired `spec`, and **act** to reduce the difference, then repeat. For example, the ReplicaSet controller counts matching Pods and creates or deletes Pods until the count equals `replicas`.\nIt is **level-triggered**, so it is self-correcting even if events are lost or a step fails half-way."],
            ["Difference between `kubectl create`, `kubectl apply` and `kubectl replace`?", "`create` is **imperative** and fails if the object exists. `replace` swaps the whole object and fails if it does not exist. `apply` is **declarative**: it creates or patches so the object matches your file, using a 3-way merge (or server-side apply), and is safe to run again and again.\nUse `apply` for anything kept in Git."],
            ["What happens when you run `kubectl apply -f deployment.yaml`?", "kubectl sends the object to the **kube-apiserver**, which authenticates you, checks **RBAC**, runs **mutating admission** (defaults, injected sidecars), validates the schema, runs **validating admission** (policies such as Pod Security), then stores it in **etcd**.\nThe **Deployment controller** sees it and creates a **ReplicaSet**; the ReplicaSet controller creates **Pods**; the **scheduler** binds each Pod to a node; that node's **kubelet** pulls the image through the CRI, the CNI gives the Pod an IP, volumes are mounted, and containers start. When the **readiness probe** passes, the Pod is added to the Service's **EndpointSlices** and kube-proxy starts sending traffic to it."],
            ["What is server-side apply and why does it exist?", "With **server-side apply** the API server does the merge and records which **field manager** owns each field in `managedFields`. If two tools try to set the same field, you get a **conflict** instead of a silent overwrite (unless you `--force-conflicts`).\nIt fixes problems of client-side apply: the big `last-applied-configuration` annotation, and unclear ownership between kubectl, controllers and GitOps tools."]
          ],
          hood: {
            impl: "`kubectl apply` is one API write. Everything after it is a chain of independent controllers reacting to object changes.",
            diagram: `kubectl apply
    │
    ▼
kube-apiserver: authn → authz → mutating → validate → validating
    │                                                    │
    └────────────────────────── write ──────────► etcd ◄─┘
                                                   │ watch events
    ┌──────────────────────────────────────────────┤
    ▼                                              │
Deployment ctrl ──creates──► ReplicaSet            │
ReplicaSet ctrl ──creates──► Pod (no nodeName)     │
scheduler ───────binds─────► Pod.spec.nodeName=n1  │
kubelet on n1 ──CRI/CNI/CSI─► containers running   │
readiness OK ──► EndpointSlice updated ──► kube-proxy rules`,
            points: [
              "Each arrow is a separate component that only reads and writes API objects. None of them call each other.",
              "**Owner references** link Pod → ReplicaSet → Deployment, which lets garbage collection delete children when the parent is removed.",
              "Admission webhooks (for example an Istio sidecar injector or Kyverno/OPA Gatekeeper policies) run in the mutating and validating steps."
            ]
          }
        },
        {
          id: "namespaces-labels", t: "Namespaces, labels & selectors", level: "basic",
          tldr: "Namespaces split a cluster into named scopes; labels tag objects so selectors can group them.",
          points: [
            "A **namespace** scopes names, RBAC, ResourceQuotas, LimitRanges and NetworkPolicies. Default ones: `default`, `kube-system`, `kube-public`, `kube-node-lease`.",
            "Some objects are **cluster-scoped**: Nodes, PersistentVolumes, StorageClasses, ClusterRoles, Namespaces and CRDs themselves.",
            "Namespaces are **not a network boundary** by default. Pods in different namespaces can talk unless a NetworkPolicy blocks it.",
            "**Labels** are key/value pairs used for selection (`app=web`, `tier=frontend`). **Annotations** store non-identifying metadata for tools (build info, ingress settings).",
            "Selectors: **equality-based** (`app=web`, `env!=prod`) and **set-based** (`env in (dev,qa)`, `!canary`). Services, ReplicaSets, NetworkPolicies and affinity all use them.",
            "Use the recommended `app.kubernetes.io/*` labels (`name`, `instance`, `version`, `component`, `part-of`, `managed-by`) for consistency."
          ],
          code: [
            {
              title: "Namespace with quota and default limits",
              src: `apiVersion: v1
kind: Namespace
metadata:
  name: team-a
  labels:
    pod-security.kubernetes.io/enforce: baseline
---
apiVersion: v1
kind: ResourceQuota
metadata:
  name: compute
  namespace: team-a
spec:
  hard:
    requests.cpu: "10"
    requests.memory: 20Gi
    limits.memory: 40Gi
    pods: "50"
---
apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
  namespace: team-a
spec:
  limits:
    - type: Container
      defaultRequest:
        cpu: 100m
        memory: 128Mi
      default:
        memory: 256Mi`
            },
            {
              title: "Working with labels",
              lang: "bash",
              src: `kubectl get pods -n team-a -l app=web,env!=prod
kubectl get pods -l 'env in (dev,qa)' --show-labels
kubectl label pod web-7d9c env=qa --overwrite
kubectl config set-context --current --namespace=team-a`
            }
          ],
          tips: [
            "A Deployment's `spec.selector` is **immutable** and must match the Pod template labels. Choose it carefully.",
            "Deleting a namespace deletes **everything inside it**. If it hangs in `Terminating`, look for resources with stuck finalizers."
          ],
          qa: [
            ["Labels vs annotations?", "**Labels** identify and group objects and can be used in **selectors** (Services, ReplicaSets, `kubectl -l`). They have strict size and character rules.\n**Annotations** hold arbitrary metadata that tools read (checksums, descriptions, controller settings). You can't select on them."],
            ["Do namespaces isolate workloads?", "Only partly. They isolate **names, RBAC, quotas and policy scope**. They do **not** isolate network traffic or nodes by default. For real isolation add **NetworkPolicies**, Pod Security, per-namespace RBAC, quotas, and possibly dedicated node pools. For hostile tenants, separate clusters are safer."],
            ["How does a Service know which Pods to send traffic to?", "Through its **label selector**. The EndpointSlice controller keeps a list of **ready** Pods whose labels match the selector, and kube-proxy routes to them. If the labels don't match (a typo is common), the Service has **no endpoints** and requests fail."]
          ]
        }
      ]
    },
    {
      g: "Workloads",
      items: [
        {
          id: "pods", t: "Pods, init containers & sidecars", level: "basic",
          tldr: "A Pod is one or more containers that share an IP and volumes and are always scheduled together.",
          points: [
            "Containers in a Pod share the **network namespace** (same IP, talk on `localhost`, can't reuse a port) and can share **volumes**. Each container has its own filesystem and resource limits.",
            "Pods are **ephemeral**: they are never moved or healed in place. A controller creates a new Pod with a new name and IP. Don't create bare Pods in production.",
            "**Init containers** run one by one, to completion, **before** app containers start. Use them for migrations, waiting on a dependency, or fetching config.",
            "**Native sidecars** (stable since 1.33): an init container with `restartPolicy: Always`. It starts before the app, keeps running, is restarted on failure, stops **after** the app, and doesn't block Job completion.",
            "Multi-container patterns: **sidecar** (log shipper, proxy), **ambassador** (local proxy to an outside service), **adapter** (reformat output, e.g. metrics).",
            "Pod phases: `Pending`, `Running`, `Succeeded`, `Failed`, `Unknown`. Container states: `Waiting`, `Running`, `Terminated`. `CrashLoopBackOff` is a Waiting **reason**, not a phase."
          ],
          code: {
            title: "Init container + native sidecar + app",
            src: `apiVersion: v1
kind: Pod
metadata:
  name: web
  labels:
    app: web
spec:
  initContainers:
    - name: wait-for-db
      image: busybox:1.37
      command: ["sh", "-c", "until nc -z db 5432; do sleep 2; done"]
    - name: log-shipper            # native sidecar
      image: fluent/fluent-bit:3.2
      restartPolicy: Always
      volumeMounts:
        - name: logs
          mountPath: /var/log/app
  containers:
    - name: app
      image: ghcr.io/acme/web:1.4.2
      ports:
        - containerPort: 8080
      volumeMounts:
        - name: logs
          mountPath: /var/log/app
  volumes:
    - name: logs
      emptyDir: {}`
          },
          tips: [
            "Before native sidecars, a sidecar in `containers` could keep a Job running forever, or start after the app. That is the main reason the feature exists.",
            "Graceful shutdown: on delete the kubelet sends **SIGTERM**, waits `terminationGracePeriodSeconds` (default 30), then **SIGKILL**. A `preStop` hook can add a short sleep so load balancers drain first."
          ],
          qa: [
            ["Why does Kubernetes use Pods instead of scheduling containers directly?", "Some containers must be **co-located and share resources**: an app and its proxy, or an app and a log shipper. A Pod groups them so they are scheduled to the same node, share an IP and `localhost`, share volumes, and live and die together. Most Pods still have just one main container."],
            ["Init container vs sidecar container?", "An **init container** runs **to completion before** the app starts, one at a time, and must exit successfully. A **sidecar** runs **alongside** the app for the whole Pod lifetime.\nNative sidecars are declared as init containers with `restartPolicy: Always`. They start in order before the app, but don't need to exit, and are stopped after the main containers."],
            ["What happens when you delete a Pod?", "The Pod gets a `deletionTimestamp` and is shown as **Terminating**. It is **removed from Service endpoints**, any `preStop` hook runs, and the kubelet sends **SIGTERM**. After `terminationGracePeriodSeconds` it sends **SIGKILL**. If the Pod belongs to a ReplicaSet, the controller creates a **replacement** with a new name and IP."]
          ]
        },
        {
          id: "deployments", t: "ReplicaSets, Deployments & rollouts", level: "basic",
          tldr: "A Deployment manages ReplicaSets to roll out new Pod versions gradually and roll back when needed.",
          points: [
            "A **ReplicaSet** keeps N Pods matching a selector running. You rarely create one directly; a **Deployment** creates and manages them.",
            "Changing the **Pod template** (image, env, resources) creates a new ReplicaSet and triggers a rollout. Changing only `replicas` just scales the current one.",
            "**RollingUpdate** (default): `maxSurge` = extra Pods above desired; `maxUnavailable` = how many may be not ready. Both default to **25%**. `Recreate` kills all old Pods first (has downtime).",
            "A rollout only moves forward when new Pods become **Ready**, so readiness probes are what make rolling updates safe.",
            "Old ReplicaSets are kept (scaled to 0) for rollback; `revisionHistoryLimit` defaults to 10. `progressDeadlineSeconds` (default 600) marks a stuck rollout as failed, but **does not auto-rollback**.",
            "Blue-green and canary are not built in. Use two Deployments with label switching, or tools like **Argo Rollouts** or **Flagger**, or Gateway API traffic weights."
          ],
          code: [
            {
              title: "Deployment with a safe rolling update",
              src: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 4
  revisionHistoryLimit: 5
  selector:
    matchLabels:
      app: web
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1          # at most 5 Pods during the rollout
      maxUnavailable: 0    # never drop below 4 ready Pods
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: ghcr.io/acme/web:1.4.2
          ports:
            - containerPort: 8080
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080`
            },
            {
              title: "Rollout commands",
              lang: "bash",
              src: `kubectl set image deployment/web web=ghcr.io/acme/web:1.5.0
kubectl annotate deployment/web kubernetes.io/change-cause="release 1.5.0"
kubectl rollout status deployment/web
kubectl rollout history deployment/web
kubectl rollout undo deployment/web                  # back to previous revision
kubectl rollout undo deployment/web --to-revision=3
kubectl rollout pause deployment/web                 # batch several edits
kubectl rollout resume deployment/web
kubectl rollout restart deployment/web               # re-create Pods, same spec`
            }
          ],
          tips: [
            "Using the `latest` tag breaks rollbacks and makes it unclear what is running. Use immutable tags or digests.",
            "`kubectl rollout restart` works by adding a timestamp annotation to the Pod template, which counts as a template change."
          ],
          qa: [
            ["Deployment vs ReplicaSet?", "A **ReplicaSet** only ensures a number of identical Pods exist. A **Deployment** sits above it and adds **versioned rollouts**: it creates a new ReplicaSet for each template change, scales new up and old down according to the strategy, and keeps history for **rollback**. Always use Deployments for stateless apps."],
            ["Explain `maxSurge` and `maxUnavailable` with an example.", "With `replicas: 4`, `maxSurge: 1` and `maxUnavailable: 0`, Kubernetes may run **up to 5** Pods and must keep **at least 4 ready**. So it adds one new Pod, waits until it is Ready, removes one old Pod, and repeats.\n`maxSurge: 0, maxUnavailable: 1` instead uses no extra capacity but runs with 3 ready Pods during the rollout. Both can't be 0."],
            ["A new release is broken. How do you roll back?", "`kubectl rollout undo deployment/web` (or `--to-revision=N`) scales the previous ReplicaSet back up. With GitOps, **revert the commit** instead, otherwise the controller re-applies the bad version.\nTo limit damage next time: readiness probes, `maxUnavailable: 0`, a canary step, and alerts on error rate."],
            ["How would you do a zero-downtime deployment?", "Rolling update with `maxUnavailable: 0`, a correct **readiness probe**, enough replicas, a **PodDisruptionBudget**, and **graceful shutdown**: handle SIGTERM, finish in-flight requests, and use a short `preStop` sleep so endpoints and load balancers stop sending traffic before the process exits. Database changes must be backward compatible (expand, then contract)."]
          ],
          hood: {
            impl: "The Deployment controller compares the template hash of each ReplicaSet with the current template and scales them step by step within the surge and unavailable budgets.",
            diagram: `replicas=4  maxSurge=1  maxUnavailable=0

step   ReplicaSet v1 (old)     ReplicaSet v2 (new)    total
 0     ● ● ● ●                 -                      4
 1     ● ● ● ●                 ○  (starting)          5
 2     ● ● ●                   ●  (Ready)             4
 3     ● ● ●                   ● ○                    5
 ...
 n     -   (kept at 0 for      ● ● ● ●                4
            rollback)
● ready Pod   ○ not ready yet`,
            points: [
              "Each ReplicaSet name includes the `pod-template-hash` label, which also goes on its Pods so the ReplicaSets don't fight over Pods.",
              "`rollout undo` copies the old ReplicaSet's template back into the Deployment, which starts a normal rolling update in reverse."
            ]
          }
        },
        {
          id: "workload-controllers", t: "StatefulSet, DaemonSet, Job & CronJob", level: "mid",
          tldr: "Pick the controller by workload shape: stable identity, one per node, run to completion, or run on a schedule.",
          points: [
            "**StatefulSet**: Pods get **stable names** (`db-0`, `db-1`), stable DNS through a **headless Service**, and **their own PVC** from `volumeClaimTemplates`. Start and stop are ordered by default (`podManagementPolicy: Parallel` changes that).",
            "Deleting or scaling down a StatefulSet does **not** delete PVCs by default (configurable with `persistentVolumeClaimRetentionPolicy`). Data is safe; cost may linger.",
            "**DaemonSet**: one Pod per (matching) node, added automatically when nodes join. Used for log agents, node exporters, CNI and CSI node plugins.",
            "**Job**: runs Pods until `completions` succeed, with `parallelism` workers. `backoffLimit` (default 6) caps retries; `activeDeadlineSeconds` caps total time; `ttlSecondsAfterFinished` cleans up.",
            "Job Pods need `restartPolicy: Never` or `OnFailure`. **CronJob** creates Jobs on a cron `schedule`, with `concurrencyPolicy` (`Allow`, `Forbid`, `Replace`) and an optional `timeZone`.",
            "A StatefulSet gives identity, not replication. **The database itself** must handle clustering and failover, which is why operators are popular for stateful systems."
          ],
          table: {
            head: ["Controller", "Use for", "Pod identity", "Storage"],
            rows: [
              ["Deployment", "Stateless apps, APIs", "Random names, interchangeable", "Usually none or shared"],
              ["StatefulSet", "Databases, Kafka, ZooKeeper", "Stable name + DNS, ordered", "One PVC per Pod"],
              ["DaemonSet", "Node agents", "One per node", "Often hostPath"],
              ["Job", "Batch, migrations", "Runs to completion", "Optional"],
              ["CronJob", "Backups, reports", "New Job per schedule", "Optional"]
            ]
          },
          code: [
            {
              title: "StatefulSet with headless Service",
              src: `apiVersion: v1
kind: Service
metadata:
  name: db
spec:
  clusterIP: None          # headless: DNS gives each Pod a name
  selector:
    app: db
  ports:
    - port: 5432
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: db
spec:
  serviceName: db
  replicas: 3
  selector:
    matchLabels:
      app: db
  template:
    metadata:
      labels:
        app: db
    spec:
      containers:
        - name: postgres
          image: postgres:17
          ports:
            - containerPort: 5432
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 20Gi`
            },
            {
              title: "CronJob",
              src: `apiVersion: batch/v1
kind: CronJob
metadata:
  name: nightly-report
spec:
  schedule: "0 2 * * *"
  timeZone: "Asia/Kolkata"
  concurrencyPolicy: Forbid
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      backoffLimit: 2
      activeDeadlineSeconds: 3600
      ttlSecondsAfterFinished: 86400
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: report
              image: ghcr.io/acme/report:2.1.0
              args: ["--date=yesterday"]`
            }
          ],
          tips: [
            "CronJobs can occasionally run a Job twice or skip one. Make jobs **idempotent**.",
            "A Pod of a StatefulSet on a dead node is not replaced automatically while the node state is unknown, to avoid two Pods with the same identity writing the same disk."
          ],
          qa: [
            ["Deployment vs StatefulSet?", "A **Deployment** treats Pods as interchangeable: random names, any order, usually shared or no storage. A **StatefulSet** gives each Pod a **stable identity** (`name-0`, `name-1`), stable DNS via a headless Service, **its own persistent volume** that follows it across rescheduling, and **ordered** rollout and scaling. Use it for clustered stateful systems where members must be told apart."],
            ["When would you use a DaemonSet?", "When something must run **on every node** (or every node matching a selector): log collectors (Fluent Bit), monitoring agents (node-exporter), CNI plugins, CSI node drivers, security agents. New nodes automatically get the Pod. Add **tolerations** if it must also run on tainted nodes such as control plane nodes."],
            ["Job `restartPolicy: OnFailure` vs `Never`?", "`OnFailure` restarts the **same container in the same Pod** after a failure. `Never` makes the Job controller create a **new Pod** for each retry, which keeps old Pods and their logs for debugging. Both count toward `backoffLimit`."],
            ["How do you stop overlapping CronJob runs?", "Set `concurrencyPolicy: Forbid` to skip a new run while one is still active, or `Replace` to cancel the old run and start the new one. Also set `activeDeadlineSeconds` so a hung run doesn't block every future one."]
          ]
        }
      ]
    },
    {
      g: "Networking",
      items: [
        {
          id: "services", t: "Services, kube-proxy & DNS", level: "basic",
          tldr: "A Service gives a changing set of Pods one stable virtual IP and DNS name, and load-balances across the ready ones.",
          points: [
            "Kubernetes networking model: every Pod gets **its own IP**, and every Pod can reach every other Pod **without NAT**. The **CNI** plugin (Calico, Cilium, cloud CNIs) implements this.",
            "Pod IPs change, so clients use a **Service**. It selects Pods by label; the EndpointSlice controller tracks the **ready** ones.",
            "**kube-proxy** watches Services and EndpointSlices and programs each node. Modes on Linux: **iptables** (still the default), **nftables** (GA since 1.33, the future default), **ipvs** (deprecated since 1.35). eBPF CNIs like Cilium can replace kube-proxy completely.",
            "**CoreDNS** gives every Service a name: `web.shop.svc.cluster.local`. Inside the same namespace, plain `web` works; across namespaces use `web.shop`.",
            "A **headless** Service (`clusterIP: None`) has no virtual IP; DNS returns the **Pod IPs** directly. StatefulSet Pods also get names like `db-0.db.shop.svc.cluster.local`.",
            "Pods get `ndots:5` in `/etc/resolv.conf`, so external names with few dots first try the cluster search domains. A trailing dot (`api.example.com.`) avoids extra lookups."
          ],
          table: {
            title: "Service types",
            head: ["Type", "Reachable from", "How", "Typical use"],
            rows: [
              ["ClusterIP (default)", "Inside the cluster", "Virtual IP + kube-proxy rules", "Service-to-service calls"],
              ["NodePort", "Outside, via `<nodeIP>:<port>`", "Opens a port (30000–32767) on every node", "Dev, bare metal, behind your own LB"],
              ["LoadBalancer", "Internet / VPC", "Cloud LB → NodePort or Pod IPs", "Expose one service directly"],
              ["ExternalName", "Inside the cluster", "DNS CNAME to an outside name, no proxy", "Alias an external DB or API"],
              ["Headless (`clusterIP: None`)", "Inside the cluster", "DNS returns Pod IPs, no load balancing", "StatefulSets, client-side balancing"]
            ]
          },
          code: [
            {
              title: "ClusterIP and LoadBalancer Services",
              src: `apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  selector:
    app: web
  ports:
    - name: http
      port: 80           # Service port
      targetPort: 8080   # container port (number or name)
---
apiVersion: v1
kind: Service
metadata:
  name: web-public
  namespace: shop
spec:
  type: LoadBalancer
  externalTrafficPolicy: Local   # keep client IP, only nodes with Pods
  selector:
    app: web
  ports:
    - port: 443
      targetPort: 8443`
            },
            {
              title: "Checking Service wiring",
              lang: "bash",
              src: `kubectl get svc web -n shop
kubectl get endpointslices -n shop -l kubernetes.io/service-name=web
kubectl run tmp -n shop --rm -it --image=busybox:1.37 --restart=Never -- \\
  sh -c 'nslookup web && wget -qO- http://web/healthz'`
            }
          ],
          tips: [
            "No endpoints = selector doesn't match the Pod labels, the Pods are not Ready, or `targetPort` is wrong. Check `kubectl get endpointslices` first.",
            "Long-lived connections (gRPC, HTTP/2) are balanced **per connection**, not per request. One client may stick to one Pod; use a headless Service with client-side balancing or a service mesh."
          ],
          qa: [
            ["Difference between ClusterIP, NodePort and LoadBalancer?", "**ClusterIP** is an internal virtual IP reachable only inside the cluster. **NodePort** builds on it and also opens the same port (30000–32767) on every node. **LoadBalancer** builds on that and asks the cloud (via the cloud-controller-manager) for an external load balancer that forwards to the nodes or directly to Pod IPs.\nFor many HTTP services, use one Ingress or Gateway instead of a LoadBalancer each."],
            ["What is a headless Service and when do you use it?", "A Service with `clusterIP: None`. There is **no virtual IP and no kube-proxy balancing**; a DNS lookup returns the **IPs of the ready Pods**, and with a StatefulSet each Pod gets its own DNS name. Use it for StatefulSets (databases need to address a specific member) and for clients that do their own load balancing, such as gRPC."],
            ["How does kube-proxy work? Compare its modes.", "kube-proxy watches Services and EndpointSlices and writes **kernel rules** on each node so traffic to a ClusterIP is DNAT-ed to a Pod IP. It is not in the data path itself.\n**iptables** (default) uses chains with random probability; rule updates get slow with many Services. **IPVS** uses kernel hash tables but is **deprecated since 1.35**. **nftables** (GA in 1.33) scales better than iptables and is the planned default. Cilium-style **eBPF** can replace kube-proxy entirely."],
            ["How does service discovery work in Kubernetes?", "Mainly through **DNS**. CoreDNS watches Services and answers `<service>.<namespace>.svc.cluster.local` with the ClusterIP (or Pod IPs for headless). Pods have the namespace search domains in `resolv.conf`, so the short name works in the same namespace. Kubernetes also injects `<SVC>_SERVICE_HOST` env vars, but only for Services that existed before the Pod started, so DNS is preferred."],
            ["What does `externalTrafficPolicy: Local` do?", "External traffic is only sent to Pods **on the node that received it**. This **keeps the client source IP** and avoids an extra hop. The cost is that nodes without a Pod fail the LB health check and load can be uneven. The default `Cluster` spreads evenly but SNATs, hiding the client IP."]
          ],
          hood: {
            impl: "A ClusterIP exists only as kernel rules on every node. The packet is rewritten (DNAT) on the sender's node before it ever leaves.",
            diagram: `Pod A (10.1.1.5) on node-1  ──►  dst 10.96.0.20:80  (web ClusterIP)
        │
        ▼  node-1 netfilter (rules written by kube-proxy)
┌───────────────────────────────────────────────────────┐
│ KUBE-SERVICES: 10.96.0.20:80 → KUBE-SVC-WEB           │
│ KUBE-SVC-WEB:  1/3 → SEP-1   1/2 → SEP-2   else SEP-3 │
│ SEP-2:         DNAT → 10.1.2.7:8080                   │
└───────────────────────────────────────────────────────┘
        │
        ▼  CNI routes the packet to node-2
Pod web-2 (10.1.2.7:8080)   reply is un-NATed by conntrack`,
            points: [
              "The first packet of a connection picks a backend; **conntrack** keeps the rest of the connection on the same Pod.",
              "Only **ready** endpoints appear in the rules, which is how readiness probes take Pods out of rotation.",
              "Because selection happens per connection, kube-proxy is L4 load balancing. L7 routing (paths, headers, retries) needs Ingress, Gateway or a mesh."
            ]
          }
        },
        {
          id: "ingress-gateway", t: "Ingress vs Gateway API", level: "mid",
          tldr: "Ingress is the original, now frozen, HTTP routing API; Gateway API is its role-oriented, more expressive successor.",
          points: [
            "An **Ingress** routes external HTTP(S) by host and path to Services, and terminates TLS. It does nothing without an **Ingress controller** (Traefik, HAProxy, cloud controllers, F5 NGINX...).",
            "The Ingress API is **frozen**: it stays GA but gets no new features. Extra behaviour lives in **controller-specific annotations**, which are not portable.",
            "**Ingress NGINX (kubernetes/ingress-nginx) was retired in March 2026**: no more releases or security fixes. Existing installs still work, but you should migrate. The F5/NGINX Inc controller is a separate project.",
            "**Gateway API** (`gateway.networking.k8s.io/v1`) splits roles: **GatewayClass** (infra provider), **Gateway** (cluster operator: listeners, TLS), **HTTPRoute/GRPCRoute** (app teams: routing).",
            "Gateway API supports header and method matching, **traffic splitting by weight** (canaries), request mirroring, redirects, and cross-namespace routing guarded by `ReferenceGrant`, all in the spec.",
            "Many controllers implement it: Envoy Gateway, Istio, Cilium, NGINX Gateway Fabric, Traefik, Kong, and the cloud load balancers of GKE, EKS and AKS."
          ],
          table: {
            head: ["", "Ingress", "Gateway API"],
            rows: [
              ["Status", "GA, frozen", "GA (v1), actively developed"],
              ["Resources", "Ingress + IngressClass", "GatewayClass, Gateway, HTTPRoute, GRPCRoute..."],
              ["Protocols", "HTTP/HTTPS", "HTTP, gRPC, plus TCP/UDP/TLS routes"],
              ["Advanced routing", "Via vendor annotations", "Headers, weights, mirroring in the spec"],
              ["Ownership", "One object mixes infra + app", "Infra, cluster ops and app teams own separate objects"]
            ]
          },
          code: [
            {
              title: "Ingress",
              src: `apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: shop
spec:
  ingressClassName: traefik
  tls:
    - hosts: ["shop.example.com"]
      secretName: shop-tls
  rules:
    - host: shop.example.com
      http:
        paths:
          - path: /api
            pathType: Prefix
            backend:
              service:
                name: api
                port:
                  number: 80
          - path: /
            pathType: Prefix
            backend:
              service:
                name: web
                port:
                  number: 80`
            },
            {
              title: "Gateway API with a 90/10 canary",
              src: `apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: public
  namespace: infra
spec:
  gatewayClassName: envoy
  listeners:
    - name: https
      protocol: HTTPS
      port: 443
      hostname: "shop.example.com"
      tls:
        mode: Terminate
        certificateRefs:
          - name: shop-tls
      allowedRoutes:
        namespaces:
          from: All
---
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: api
  namespace: shop
spec:
  parentRefs:
    - name: public
      namespace: infra
  hostnames: ["shop.example.com"]
  rules:
    - matches:
        - path:
            type: PathPrefix
            value: /api
      backendRefs:
        - name: api-v1
          port: 80
          weight: 90
        - name: api-v2
          port: 80
          weight: 10`
            }
          ],
          tips: [
            "`pathType` is required in `networking.k8s.io/v1` Ingress: `Prefix`, `Exact` or `ImplementationSpecific`.",
            "Use **cert-manager** to issue and renew TLS certificates for both Ingress and Gateway."
          ],
          qa: [
            ["Ingress vs a LoadBalancer Service?", "A **LoadBalancer Service** is **L4**: one cloud LB (and usually one IP and cost) per Service, no host or path routing. An **Ingress** (or Gateway) is **L7**: one entry point that routes many hosts and paths to many Services and terminates TLS. Under the hood the Ingress controller itself is usually exposed by one LoadBalancer Service."],
            ["Why is Gateway API replacing Ingress?", "Ingress is minimal, so every feature (rewrites, canaries, timeouts) became a **vendor annotation**, making configs non-portable. It also puts infra and app concerns in one object.\n**Gateway API** is **role-oriented** (GatewayClass/Gateway/Route owned by different teams), **expressive** (header matching, weighted traffic, mirroring, gRPC) and portable through conformance tests. The Ingress API is frozen and all new work happens in Gateway API."],
            ["We still run ingress-nginx. What do you recommend?", "It was **retired in March 2026**, so there are no security patches anymore. It keeps working, but it is a growing risk, especially with features like snippet annotations that were already a security problem.\nInventory Ingresses and their annotations, pick a **Gateway API implementation** (or another maintained Ingress controller if you must stay on Ingress), convert with a tool such as `ingress2gateway`, run both side by side, and shift DNS gradually."]
          ]
        }
      ]
    },
    {
      g: "Config & storage",
      items: [
        {
          id: "config-secrets", t: "ConfigMaps & Secrets", level: "basic",
          tldr: "Keep config out of images: ConfigMaps for plain settings, Secrets for sensitive values (which are only base64-encoded by default).",
          points: [
            "Consume both as **environment variables** (`env`, `envFrom`) or as **mounted files** (volume). Each object is limited to about **1 MiB**.",
            "Env vars are read **once at container start**; changing the ConfigMap needs a Pod restart. Mounted volumes **update eventually** (about a minute), except `subPath` mounts, which never update.",
            "**Secrets are base64-encoded, not encrypted.** Anyone who can `get` them or read etcd sees the values. Protect them with **RBAC**, **encryption at rest** (EncryptionConfiguration, ideally a KMS provider) and audit logs.",
            "Many teams keep the source of truth outside the cluster: **External Secrets Operator** (Vault, AWS/GCP/Azure secret managers), the **Secrets Store CSI driver**, or **Sealed Secrets/SOPS** for encrypted secrets in Git.",
            "Secret types include `Opaque`, `kubernetes.io/tls`, `kubernetes.io/dockerconfigjson` (for `imagePullSecrets`) and `kubernetes.io/basic-auth`.",
            "`immutable: true` blocks changes and reduces API server watch load. Roll out changes with a new name (Kustomize generators add a hash suffix) to trigger a rolling update."
          ],
          code: [
            {
              title: "ConfigMap, Secret and how a Pod uses them",
              src: `apiVersion: v1
kind: ConfigMap
metadata:
  name: web-config
data:
  LOG_LEVEL: info
  app.properties: |
    feature.newCheckout=true
    cache.ttlSeconds=60
---
apiVersion: v1
kind: Secret
metadata:
  name: web-secret
type: Opaque
stringData:                 # plain text here; stored base64-encoded
  DB_PASSWORD: s3cr3t-change-me
---
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  containers:
    - name: web
      image: ghcr.io/acme/web:1.4.2
      envFrom:
        - configMapRef:
            name: web-config
      env:
        - name: DB_PASSWORD
          valueFrom:
            secretKeyRef:
              name: web-secret
              key: DB_PASSWORD
      volumeMounts:
        - name: config
          mountPath: /etc/web
          readOnly: true
  volumes:
    - name: config
      configMap:
        name: web-config
        items:
          - key: app.properties
            path: app.properties`
            },
            {
              title: "base64 is reversible by anyone",
              lang: "bash",
              src: `kubectl create secret generic web-secret --from-literal=DB_PASSWORD='s3cr3t'
kubectl get secret web-secret -o jsonpath='{.data.DB_PASSWORD}' | base64 -d`
            }
          ],
          tips: [
            "Never commit plain Secret manifests to Git. base64 in a repo is the same as plain text.",
            "Prefer mounting secrets as files over env vars: env vars leak into crash dumps, `/proc` and child processes, and can't be rotated without a restart."
          ],
          qa: [
            ["ConfigMap vs Secret?", "Both hold key/value data that Pods consume as env vars or files. **Secrets** are meant for sensitive data: they can be encrypted at rest, are usually locked down more tightly by RBAC, are kept in tmpfs on nodes, and have types like `tls` and `dockerconfigjson`. But by default they are only **base64-encoded**, which is encoding, not encryption."],
            ["Are Kubernetes Secrets secure?", "Not by default. base64 is trivially reversible, and anyone with `get secrets` in the namespace (or who can create a Pod that mounts them) can read them. Make them safe with **encryption at rest using a KMS**, least-privilege **RBAC**, audit logging, and preferably an **external secret manager** synced in by External Secrets Operator or the Secrets Store CSI driver."],
            ["I updated a ConfigMap but the app still uses the old value. Why?", "If it is consumed as **env vars**, they are only set at container start, so you need to **restart** (`kubectl rollout restart`). If mounted as a **volume**, the file updates after a delay, but the app must re-read it, and `subPath` mounts never update.\nCommon fix: put a hash of the config in a Pod template annotation (Helm) or use a Kustomize generator, so a change triggers a rollout."]
          ]
        },
        {
          id: "storage", t: "Volumes, PV, PVC & StorageClass", level: "mid",
          tldr: "A PVC is a request for storage; a PV is the actual volume; a StorageClass lets the cluster create PVs on demand.",
          points: [
            "Container filesystems are **ephemeral**. Volumes add storage: `emptyDir` (lives as long as the Pod), `configMap`/`secret`/`projected`, `hostPath` (node disk, risky), and `persistentVolumeClaim`.",
            "**PersistentVolume (PV)**: a cluster-scoped piece of storage. **PersistentVolumeClaim (PVC)**: a namespaced request (size, access mode, class) that binds to one PV.",
            "**Dynamic provisioning**: a PVC names a **StorageClass**, and its **CSI driver** (EBS, Persistent Disk, Azure Disk, Ceph...) creates the PV automatically.",
            "Access modes: **RWO** (one node read-write), **ROX** (many nodes read-only), **RWX** (many nodes read-write, needs file storage like NFS/EFS), **RWOP** (one Pod). Block disks are usually RWO only.",
            "**Reclaim policy**: `Delete` (default for dynamic PVs, deletes the disk with the PVC) or `Retain` (keeps the disk for manual recovery).",
            "`volumeBindingMode: WaitForFirstConsumer` delays provisioning until a Pod is scheduled, so the disk is created **in the same zone** as the Pod. `allowVolumeExpansion: true` allows growing a PVC."
          ],
          code: {
            title: "StorageClass + PVC",
            src: `apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
provisioner: ebs.csi.aws.com
parameters:
  type: gp3
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: uploads
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: fast-ssd
  resources:
    requests:
      storage: 50Gi`
          },
          table: {
            head: ["Volume type", "Lifetime", "Use for"],
            rows: [
              ["emptyDir", "Pod", "Scratch space, sharing files between containers"],
              ["configMap / secret / projected", "Pod (content from API)", "Config files, certs, ServiceAccount tokens"],
              ["hostPath", "Node", "Node agents only; avoid for apps"],
              ["PVC (CSI)", "Independent of Pods", "Databases, uploads, anything that must survive"]
            ]
          },
          tips: [
            "A PVC stuck in `Pending` usually means no default StorageClass, a wrong class name, or (with WaitForFirstConsumer) no Pod using it yet, which is normal.",
            "An RWO disk can attach to one node at a time. During a rollout, a new Pod on another node gets stuck in `ContainerCreating` with a Multi-Attach error. Use `Recreate` strategy or a StatefulSet."
          ],
          qa: [
            ["Explain PV, PVC and StorageClass.", "A **PV** is a real piece of storage in the cluster (an EBS volume, an NFS share). A **PVC** is a user's **request** for storage of a size, access mode and class; Kubernetes **binds** it to a matching PV. A **StorageClass** describes a type of storage and its **CSI provisioner**, so PVs are created **dynamically** when a PVC asks for them. Pods only reference the PVC, which decouples apps from the storage backend."],
            ["What happens to data when a Pod or PVC is deleted?", "Deleting the **Pod** keeps the PVC and data; a new Pod can mount it again. Deleting the **PVC** releases the PV, and then the **reclaim policy** decides: `Delete` removes the underlying disk, `Retain` keeps it for manual recovery. Use `Retain` for important data, and still take snapshots or backups (for example with Velero)."],
            ["Why use `WaitForFirstConsumer`?", "With `Immediate` binding, the disk may be created in zone A before the scheduler picks a node, and if the Pod then needs zone B it can never start. **WaitForFirstConsumer** waits until the Pod is scheduled and then provisions the disk **in that node's zone**, respecting the Pod's other scheduling rules."]
          ]
        }
      ]
    },
    {
      g: "Resources, health & scheduling",
      items: [
        {
          id: "resources-qos", t: "Requests, limits, QoS & OOMKilled", level: "mid",
          tldr: "Requests reserve capacity for scheduling; limits cap usage. Together they set the Pod's QoS class and who gets evicted first.",
          points: [
            "**Requests** are what the scheduler uses: a node only gets the Pod if the sum of requests fits its **allocatable** capacity. They also set the CPU weight under contention.",
            "**Limits** are enforced by the kernel via **cgroups**. CPU is **compressible**: over the limit the container is **throttled**. Memory is not: over the limit the container is **OOMKilled** (exit code 137).",
            "Units: CPU in cores or millicores (`500m` = half a core); memory in bytes with `Mi`/`Gi` (powers of 2) or `M`/`G` (powers of 10).",
            "**QoS classes**: **Guaranteed** (every container has CPU and memory requests equal to limits), **Burstable** (at least one request or limit set), **BestEffort** (nothing set).",
            "Under **node memory pressure**, the kubelet evicts BestEffort first, then Burstable Pods using the most above their requests, and Guaranteed last.",
            "Since 1.35, **in-place Pod resize** is stable: you can change CPU and memory requests/limits of a running Pod through its `resize` subresource, often without a restart."
          ],
          code: {
            title: "Requests and limits",
            src: `apiVersion: v1
kind: Pod
metadata:
  name: api
spec:
  containers:
    - name: api
      image: ghcr.io/acme/api:3.0.1
      resources:
        requests:
          cpu: 250m
          memory: 512Mi
        limits:
          memory: 512Mi      # memory limit = request: predictable
          # no CPU limit: avoid throttling, rely on requests for fairness`
          },
          table: {
            head: ["QoS class", "Rule", "Eviction order"],
            rows: [
              ["Guaranteed", "Every container: CPU and memory requests = limits", "Last"],
              ["Burstable", "Some requests or limits, not Guaranteed", "Middle (by usage above request)"],
              ["BestEffort", "No requests or limits at all", "First"]
            ]
          },
          tips: [
            "Many teams set **memory limit = memory request** and **no CPU limit**. CPU limits often cause latency spikes from throttling even when the node is idle. Know both views.",
            "For JVM, Node and Go apps, size the runtime's heap from the container limit (for example `-XX:MaxRAMPercentage`), or the process gets OOMKilled before it garbage-collects."
          ],
          qa: [
            ["Difference between requests and limits?", "**Requests** are the guaranteed amount used by the **scheduler** to place the Pod and by the kernel to share CPU fairly. **Limits** are the **maximum** the container may use, enforced by cgroups. A Pod can use more than its request if the node has spare capacity, but never more than its limit."],
            ["What happens when a container exceeds its CPU limit vs memory limit?", "CPU over the limit is **throttled**: it simply gets less CPU time, which shows up as latency. Memory over the limit is **killed** by the kernel's OOM killer, shown as `OOMKilled` with exit code **137**, and the container restarts (and may end in CrashLoopBackOff)."],
            ["What are QoS classes and why do they matter?", "Kubernetes derives a **QoS class** from requests and limits: **Guaranteed**, **Burstable** or **BestEffort**. When a node runs low on memory, the kubelet evicts **BestEffort first, Guaranteed last**. So critical workloads should be Guaranteed or at least have realistic requests. QoS also affects the kernel `oom_score_adj`."],
            ["A Pod keeps getting OOMKilled. How do you fix it?", "Confirm with `kubectl describe pod` (Last State: Terminated, Reason: OOMKilled, exit 137) and check usage with `kubectl top pod` or Prometheus. Then decide: is it a **real need** (raise the memory limit and request), a **runtime misconfiguration** (heap bigger than the container), or a **leak** (profile it)? Also check whether the **node** is evicting Pods for memory pressure, which looks different (Evicted status)."]
          ],
          hood: {
            impl: "The kubelet turns requests and limits into **cgroup** settings through the container runtime.",
            diagram: `resources                    cgroup v2 file         effect
─────────────────────────────────────────────────────────────
requests.cpu: 250m     ──►   cpu.weight             share under contention
limits.cpu:   500m     ──►   cpu.max "50000 100000" throttle above 0.5 core
requests.memory: 512Mi ──►   (scheduling + eviction ranking only)
limits.memory: 512Mi   ──►   memory.max             OOM kill above it`,
            points: [
              "The CPU limit is a quota per 100 ms period. A multi-threaded app can burn its quota early in the period and then wait, which causes throttling even at low average usage.",
              "Memory requests are not enforced by the kernel at all; they only matter for scheduling and eviction ordering."
            ]
          }
        },
        {
          id: "probes", t: "Liveness, readiness & startup probes", level: "basic",
          tldr: "Liveness restarts a stuck container, readiness controls traffic, and startup gives slow apps time to boot.",
          points: [
            "**Liveness**: 'is the process healthy?' Failure → the kubelet **restarts the container**. Use it for deadlocks that the process can't recover from.",
            "**Readiness**: 'can it serve traffic now?' Failure → the Pod is **removed from Service endpoints**, not restarted. It runs for the Pod's whole life.",
            "**Startup**: 'has it finished booting?' Until it passes, liveness and readiness are **disabled**. Use it for slow starters instead of a huge `initialDelaySeconds`.",
            "Mechanisms: `httpGet` (2xx/3xx = success), `tcpSocket`, `exec` (exit 0), and `grpc` (gRPC health protocol).",
            "Defaults: `periodSeconds: 10`, `timeoutSeconds: 1`, `failureThreshold: 3`, `successThreshold: 1`. Max startup time ≈ `failureThreshold × periodSeconds`.",
            "With no readiness probe, a container is treated as ready **as soon as it starts**, so it gets traffic before the app is listening."
          ],
          code: {
            title: "All three probes",
            src: `apiVersion: v1
kind: Pod
metadata:
  name: api
spec:
  containers:
    - name: api
      image: ghcr.io/acme/api:3.0.1
      ports:
        - name: http
          containerPort: 8080
      startupProbe:              # up to 30 x 5s = 150s to boot
        httpGet:
          path: /healthz
          port: http
        periodSeconds: 5
        failureThreshold: 30
      livenessProbe:             # cheap, local check only
        httpGet:
          path: /healthz
          port: http
        periodSeconds: 10
        failureThreshold: 3
      readinessProbe:            # may check critical dependencies
        httpGet:
          path: /ready
          port: http
        periodSeconds: 5
        failureThreshold: 2`
          },
          table: {
            head: ["Probe", "On failure", "Use it to"],
            rows: [
              ["Liveness", "Container restarted", "Recover from deadlocks/hangs"],
              ["Readiness", "Removed from endpoints", "Avoid traffic during warm-up, overload, draining"],
              ["Startup", "Container restarted; blocks other probes until success", "Protect slow-starting apps"]
            ]
          },
          tips: [
            "**Never check databases or other services in a liveness probe.** If the DB blips, every Pod restarts at once and you get a cascading outage.",
            "Keep liveness generous (several failures) and cheap. A too-strict liveness probe is a classic cause of CrashLoopBackOff under load."
          ],
          qa: [
            ["Liveness vs readiness probe?", "**Liveness** answers 'should this container be restarted?' and a failure **kills and restarts** it. **Readiness** answers 'should this Pod receive traffic?' and a failure only **removes it from Service endpoints** until it passes again. A Pod can be alive but not ready, for example while warming a cache."],
            ["Why do we need a startup probe?", "Slow-starting apps (big JVMs, apps loading models) would fail liveness checks during boot and be restarted forever. A **startup probe** disables liveness and readiness until the app has started, so you can allow a long boot time without making liveness slow to detect real hangs later."],
            ["Should a readiness probe check downstream dependencies?", "Carefully. Checking a **hard, Pod-specific** dependency can be fine. But if every Pod checks a shared database, a DB outage marks **all** Pods unready and the Service has zero endpoints, which can be worse than serving errors. Many teams keep readiness to 'can I serve?' and handle dependency failures with timeouts and circuit breakers. Liveness should never check dependencies."]
          ]
        },
        {
          id: "autoscaling", t: "Autoscaling: HPA, VPA, Cluster Autoscaler & Karpenter", level: "adv",
          tldr: "HPA changes the number of Pods, VPA changes Pod sizes, and node autoscalers change the number of nodes.",
          points: [
            "**HPA** (`autoscaling/v2`) scales a Deployment or StatefulSet on CPU/memory (from **metrics-server**), custom or external metrics. Rule: `desired = ceil(current × currentValue / target)`.",
            "Utilization targets are a **percentage of requests**, so HPA needs requests set. Scale-down uses a **stabilization window** (default 300 s) to avoid flapping; tune with `behavior`.",
            "**VPA** (separate add-on) recommends or sets requests. Modes: `Off`, `Initial`, `Recreate` (default), `InPlaceOrRecreate`, `InPlace`; the old `Auto` mode is deprecated. Don't let HPA and VPA both act on the same CPU/memory metric.",
            "**Cluster Autoscaler** watches for **unschedulable (Pending)** Pods and grows node groups; it removes underused nodes when their Pods fit elsewhere.",
            "**Karpenter** provisions **right-sized nodes directly** (no fixed node groups), picks instance types from Pod needs, and **consolidates** to cut cost. It is common on EKS and powers AKS Node Auto Provisioning.",
            "**KEDA** scales on event sources (queue length, Kafka lag) and can scale to zero. Node autoscalers react to **requests**, not real usage."
          ],
          code: {
            title: "HPA on CPU with scale-down damping",
            src: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: web
  minReplicas: 3
  maxReplicas: 30
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70     # % of the CPU request
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300
      policies:
        - type: Percent
          value: 50
          periodSeconds: 60`
          },
          table: {
            head: ["Tool", "Scales", "Signal", "Notes"],
            rows: [
              ["HPA", "Pod count", "CPU/memory/custom metrics", "Built in; needs metrics-server"],
              ["VPA", "Pod requests/limits", "Historical usage", "Add-on; good for right-sizing"],
              ["KEDA", "Pod count (to/from 0)", "Event sources", "Drives an HPA under the hood"],
              ["Cluster Autoscaler", "Nodes in node groups", "Pending Pods", "Works with predefined groups"],
              ["Karpenter", "Nodes, any type", "Pending Pods", "Flexible instance choice, consolidation"]
            ]
          },
          tips: [
            "Pod autoscaling and node autoscaling work together: HPA adds Pods → they go Pending → the node autoscaler adds a node. Total reaction time is often minutes, so keep some headroom.",
            "Add a **PodDisruptionBudget** so consolidation and scale-down don't evict too many replicas at once."
          ],
          qa: [
            ["HPA vs VPA vs Cluster Autoscaler?", "**HPA** scales **out**: more or fewer Pod replicas based on metrics. **VPA** scales **up**: adjusts each Pod's CPU/memory requests from observed usage. The **Cluster Autoscaler** (or Karpenter) scales the **infrastructure**: adds nodes when Pods can't be scheduled and removes idle ones. A typical setup is HPA for traffic, VPA in recommendation mode for right-sizing, and a node autoscaler underneath."],
            ["How does HPA calculate replicas?", "Every 15 seconds by default it reads the metric and computes `desired = ceil(currentReplicas × currentValue / targetValue)`. For example, 4 Pods at 90% CPU with a 60% target gives `ceil(4 × 90 / 60) = 6`. It ignores small differences (10% tolerance by default), respects min/max and the `behavior` policies, and uses the highest result if several metrics are set."],
            ["Karpenter vs Cluster Autoscaler?", "The **Cluster Autoscaler** resizes **predefined node groups** (ASGs, node pools) and assumes nodes in a group are similar. **Karpenter** looks at Pending Pods and **launches nodes directly** with the best-fitting instance type, zone and capacity type (spot/on-demand), and actively **consolidates** by replacing or removing nodes. It is usually faster and cheaper but is a more opinionated component to operate."],
            ["HPA isn't scaling. What do you check?", "`kubectl describe hpa`: are metrics available (`<unknown>` means metrics-server or the adapter is missing)? Do Pods have **CPU requests** (needed for utilization)? Is it already at **maxReplicas**? Is the scale-down stabilization window delaying it? And is something else, like a GitOps tool setting `replicas`, fighting it?"]
          ]
        },
        {
          id: "scheduling", t: "Scheduling: affinity, taints & topology spread", level: "adv",
          tldr: "Affinity pulls Pods toward nodes or other Pods; taints push Pods away unless they tolerate them; spread constraints balance Pods across zones.",
          points: [
            "**nodeSelector**: simplest rule, the node must have all listed labels.",
            "**nodeAffinity**: richer expressions (`In`, `NotIn`, `Exists`...). `requiredDuringSchedulingIgnoredDuringExecution` is a hard rule; `preferred...` is a weighted wish. 'IgnoredDuringExecution' means running Pods are not moved if labels change.",
            "**podAffinity / podAntiAffinity**: place Pods near (same node/zone) or away from Pods with certain labels, using a `topologyKey` like `kubernetes.io/hostname` or `topology.kubernetes.io/zone`.",
            "**Taints** on nodes repel Pods; **tolerations** on Pods allow (but don't force) placement there. Effects: `NoSchedule`, `PreferNoSchedule`, `NoExecute` (also evicts running Pods).",
            "**topologySpreadConstraints** keep the difference between domains within `maxSkew`; `whenUnsatisfiable: DoNotSchedule` (hard) or `ScheduleAnyway` (soft). Usually cheaper than anti-affinity at scale.",
            "**PriorityClass** lets important Pods **preempt** (evict) lower-priority ones when the cluster is full. **PodDisruptionBudgets** limit voluntary evictions such as node drains."
          ],
          code: {
            title: "Dedicated GPU nodes + zone spreading",
            src: `# Node was tainted with: kubectl taint nodes gpu-1 gpu=true:NoSchedule
apiVersion: apps/v1
kind: Deployment
metadata:
  name: inference
spec:
  replicas: 6
  selector:
    matchLabels:
      app: inference
  template:
    metadata:
      labels:
        app: inference
    spec:
      tolerations:                 # allowed onto tainted GPU nodes
        - key: gpu
          operator: Equal
          value: "true"
          effect: NoSchedule
      affinity:
        nodeAffinity:              # ...and required to go there
          requiredDuringSchedulingIgnoredDuringExecution:
            nodeSelectorTerms:
              - matchExpressions:
                  - key: node.kubernetes.io/instance-type
                    operator: In
                    values: ["g5.xlarge", "g5.2xlarge"]
      topologySpreadConstraints:
        - maxSkew: 1
          topologyKey: topology.kubernetes.io/zone
          whenUnsatisfiable: DoNotSchedule
          labelSelector:
            matchLabels:
              app: inference
      containers:
        - name: model
          image: ghcr.io/acme/inference:0.9.0
          resources:
            limits:
              nvidia.com/gpu: 1`
          },
          table: {
            head: ["Mechanism", "Set on", "Effect"],
            rows: [
              ["nodeSelector / nodeAffinity", "Pod", "Attract Pod to matching nodes"],
              ["Taint", "Node", "Repel Pods that don't tolerate it"],
              ["Toleration", "Pod", "Permit (not require) a tainted node"],
              ["podAntiAffinity", "Pod", "Keep away from Pods with given labels"],
              ["topologySpreadConstraints", "Pod", "Balance replicas across zones/nodes"]
            ]
          },
          tips: [
            "A toleration alone does **not** pin a Pod to the tainted node. For dedicated nodes use **taint + toleration + node affinity** together.",
            "Required pod anti-affinity with more replicas than nodes leaves the extra Pods **Pending** forever."
          ],
          qa: [
            ["Taints and tolerations vs node affinity?", "**Node affinity** is set on the Pod and **attracts** it to certain nodes. **Taints** are set on the node and **repel** every Pod that lacks a matching **toleration**. They solve opposite problems: affinity says 'I want to go there', taints say 'only special Pods may come here'. Dedicated node pools usually combine both."],
            ["How do you make sure replicas don't all land in one zone?", "Use **topologySpreadConstraints** with `topologyKey: topology.kubernetes.io/zone` and `maxSkew: 1`, or **podAntiAffinity** on the zone key. Add a **PodDisruptionBudget** so drains keep enough replicas up. Remember that zonal volumes (EBS) also pin a Pod to one zone."],
            ["What does the `NoExecute` taint effect do?", "Besides blocking new Pods, it **evicts running Pods** that don't tolerate it. A toleration can set `tolerationSeconds` to stay for a while. Kubernetes uses this itself: nodes that become not-ready or unreachable get `NoExecute` taints, and Pods by default tolerate them for 300 seconds before eviction."]
          ]
        }
      ]
    },
    {
      g: "Security",
      items: [
        {
          id: "rbac", t: "RBAC & ServiceAccounts", level: "mid",
          tldr: "RBAC grants verbs on resources to users, groups and ServiceAccounts; ServiceAccounts are the identity of Pods.",
          points: [
            "Kubernetes has no user database. **Authentication** comes from certificates, OIDC tokens (SSO), or cloud IAM. **Authorization** is usually **RBAC**.",
            "**Role** (namespaced) and **ClusterRole** (cluster-wide or reusable) list `apiGroups`, `resources` and `verbs` (`get`, `list`, `watch`, `create`, `update`, `patch`, `delete`). Rules only **allow**; there is no deny.",
            "**RoleBinding** grants a Role or ClusterRole **inside one namespace**; **ClusterRoleBinding** grants a ClusterRole **everywhere**.",
            "Every Pod runs as a **ServiceAccount** (`default` if not set). It gets a short-lived, audience-bound **projected token**; long-lived token Secrets are no longer created automatically.",
            "Set `automountServiceAccountToken: false` for Pods that don't call the API. Map ServiceAccounts to cloud IAM with **IRSA/EKS Pod Identity**, **GKE Workload Identity** or **Entra Workload ID** instead of static keys.",
            "Watch for dangerous permissions: `secrets` read, `pods/exec`, creating Pods (can mount any Secret), `escalate`, `bind`, `impersonate`, and wildcards `*`."
          ],
          code: [
            {
              title: "Read-only access to Pods in one namespace",
              src: `apiVersion: v1
kind: ServiceAccount
metadata:
  name: pod-reader
  namespace: shop
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: shop
rules:
  - apiGroups: [""]          # "" = core API group
    resources: ["pods", "pods/log"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: pod-reader
  namespace: shop
subjects:
  - kind: ServiceAccount
    name: pod-reader
    namespace: shop
  - kind: Group
    name: support-team
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io`
            },
            {
              title: "Testing permissions",
              lang: "bash",
              src: `kubectl auth can-i list pods -n shop --as=system:serviceaccount:shop:pod-reader
kubectl auth can-i delete deployments -n shop --as=jane
kubectl auth can-i --list -n shop`
            }
          ],
          tips: [
            "`roleRef` in a binding is **immutable**. To change it, delete and recreate the binding.",
            "Binding a **ClusterRole with a RoleBinding** is a common pattern: define permissions once (e.g. the built-in `view`, `edit`, `admin`) and grant them per namespace."
          ],
          qa: [
            ["Role vs ClusterRole, RoleBinding vs ClusterRoleBinding?", "A **Role** defines permissions inside one namespace; a **ClusterRole** is cluster-scoped and can cover cluster-wide resources (nodes, PVs) or be reused across namespaces. A **RoleBinding** grants a Role or ClusterRole **within its namespace**; a **ClusterRoleBinding** grants a ClusterRole in **all namespaces**. Prefer RoleBindings for least privilege."],
            ["What is a ServiceAccount and how does a Pod use it?", "A **ServiceAccount** is a namespaced identity for workloads. The kubelet mounts a **short-lived projected token** into the Pod, and client libraries use it to call the API server; RBAC bindings decide what it can do. The same token can be exchanged for cloud credentials through workload identity federation, so Pods never need static cloud keys."],
            ["How would you give a CI pipeline deploy access to one namespace?", "Create a **ServiceAccount** (or an OIDC identity for the CI system) in that namespace, bind it with a **RoleBinding** to a Role (or the `edit` ClusterRole) limited to that namespace, and avoid cluster-wide rights. Use short-lived tokens (OIDC federation or `kubectl create token` with a duration) rather than long-lived secrets, and check the result with `kubectl auth can-i --as`."]
          ]
        },
        {
          id: "hardening", t: "NetworkPolicies & Pod Security Standards", level: "adv",
          tldr: "NetworkPolicies firewall Pod traffic; Pod Security Standards stop Pods from running with dangerous privileges.",
          points: [
            "By default all Pods can talk to all Pods. A **NetworkPolicy** selects Pods and lists allowed **ingress** and/or **egress** peers (podSelector, namespaceSelector, ipBlock) and ports.",
            "Policies are **additive allow-lists**. Once any policy selects a Pod for a direction, everything not allowed in that direction is denied. There is no explicit deny rule in this API.",
            "NetworkPolicies need a **CNI that enforces them** (Calico, Cilium, cloud-provided options). Otherwise they are silently ignored.",
            "**Pod Security Standards**: **privileged** (no limits), **baseline** (blocks known escalations: hostNetwork, privileged containers, hostPath...), **restricted** (non-root, drop all capabilities, seccomp, no privilege escalation).",
            "**Pod Security Admission** (built in, replaced PodSecurityPolicy which was removed in 1.25) applies them with namespace labels in `enforce`, `audit` and `warn` modes.",
            "For custom rules (allowed registries, required labels), add a policy engine: **Kyverno**, **OPA Gatekeeper**, or built-in **ValidatingAdmissionPolicy** (CEL)."
          ],
          code: [
            {
              title: "Default deny, then allow web → api and DNS",
              src: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
  namespace: shop
spec:
  podSelector: {}            # every Pod in the namespace
  policyTypes: ["Ingress", "Egress"]
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-from-web
  namespace: shop
spec:
  podSelector:
    matchLabels:
      app: api
  policyTypes: ["Ingress"]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: web
      ports:
        - protocol: TCP
          port: 8080
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-dns
  namespace: shop
spec:
  podSelector: {}
  policyTypes: ["Egress"]
  egress:
    - to:
        - namespaceSelector:
            matchLabels:
              kubernetes.io/metadata.name: kube-system
          podSelector:
            matchLabels:
              k8s-app: kube-dns
      ports:
        - protocol: UDP
          port: 53
        - protocol: TCP
          port: 53`
            },
            {
              title: "Restricted Pod Security + a compliant container",
              src: `apiVersion: v1
kind: Namespace
metadata:
  name: shop
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/warn: restricted
---
apiVersion: v1
kind: Pod
metadata:
  name: api
  namespace: shop
spec:
  securityContext:
    runAsNonRoot: true
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: api
      image: ghcr.io/acme/api:3.0.1
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]`
            }
          ],
          tips: [
            "A default-deny egress policy also blocks **DNS**. Always add a DNS egress rule, or every name lookup times out.",
            "In one `from` entry, `namespaceSelector` and `podSelector` in the **same item** mean AND; as **separate list items** they mean OR. This is a classic mistake."
          ],
          qa: [
            ["How do NetworkPolicies work?", "A NetworkPolicy **selects Pods** with a label selector and lists what traffic is **allowed** to or from them. Without any policy, everything is allowed. As soon as one policy selects a Pod for ingress (or egress), all other traffic in that direction is **denied**. Multiple policies **add up**. They are enforced by the **CNI plugin**, so the plugin must support them."],
            ["What are Pod Security Standards and how are they enforced?", "Three profiles: **privileged**, **baseline** and **restricted**, from least to most locked down. The built-in **Pod Security Admission** controller enforces them per namespace using labels like `pod-security.kubernetes.io/enforce: restricted`, with `audit` and `warn` modes for a soft rollout. It replaced **PodSecurityPolicy**, which was removed in 1.25."],
            ["How would you secure a Kubernetes cluster? Give the main layers.", "**API access**: SSO/OIDC, least-privilege RBAC, private API endpoint, audit logs. **Workloads**: restricted Pod Security, non-root, read-only filesystem, no privileged Pods, resource limits. **Network**: default-deny NetworkPolicies, mTLS via a mesh if needed. **Secrets**: encryption at rest with KMS, external secret manager. **Supply chain**: trusted registries, image scanning and signing (policy via Kyverno/Gatekeeper). **Nodes**: patched, minimal OS, regular upgrades, and runtime detection such as Falco."]
          ]
        }
      ]
    },
    {
      g: "Tooling, extension & operations",
      items: [
        {
          id: "helm-kustomize", t: "Helm & Kustomize", level: "mid",
          tldr: "Helm packages and templates apps as versioned releases; Kustomize patches plain YAML for each environment without templates.",
          points: [
            "**Helm** is a package manager. A **chart** holds templates (Go templates) and default `values.yaml`; installing it creates a **release** with a revision history, so you can `upgrade` and `rollback`.",
            "**Helm 4** was released in November 2025 (first major version in six years). Helm 3 gets its last feature release in September 2026 and security fixes until February 2027. Charts can live in **OCI registries**.",
            "**Kustomize** has a **base** plus **overlays** (dev, prod) that apply patches, name prefixes, labels, image tags and generators. It is built into kubectl as `kubectl apply -k`.",
            "Helm is great for **distributing** software to others (third-party charts, many options). Kustomize is great for **your own** manifests across environments.",
            "They combine well: Argo CD and Flux can render Helm charts and apply Kustomize overlays, and Kustomize can post-process Helm output.",
            "Common Helm commands: `helm upgrade --install`, `helm template` (render locally), `helm diff` (plugin), `helm rollback`, `helm list`."
          ],
          code: [
            {
              title: "Kustomize overlay for prod",
              src: `# overlays/prod/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-prod
resources:
  - ../../base
images:
  - name: ghcr.io/acme/web
    newTag: "1.5.0"
patches:
  - target:
      kind: Deployment
      name: web
    patch: |-
      - op: replace
        path: /spec/replicas
        value: 6
configMapGenerator:
  - name: web-config
    literals:
      - LOG_LEVEL=warn`
            },
            {
              title: "Helm workflow",
              lang: "bash",
              src: `helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \\
  -n monitoring --create-namespace --version "$CHART_VERSION" -f values-prod.yaml --wait
helm history monitoring -n monitoring
helm rollback monitoring 2 -n monitoring
helm template ./charts/web -f values-dev.yaml | kubectl apply --dry-run=server -f -
kubectl apply -k overlays/prod`
            }
          ],
          table: {
            head: ["", "Helm", "Kustomize"],
            rows: [
              ["Approach", "Templating + values", "Patching plain YAML (no templates)"],
              ["Release tracking", "Yes: revisions, rollback", "No (Git is the history)"],
              ["Distribution", "Charts in repos / OCI registries", "Git directories or remote bases"],
              ["Built into kubectl", "No", "Yes (`-k`)"],
              ["Best for", "Third-party and reusable apps", "Your own apps across environments"]
            ]
          },
          tips: [
            "Pin chart **versions** (`--version`) in automation. Floating to the newest chart version breaks deployments unexpectedly.",
            "Heavy logic in Helm templates becomes hard to read and debug. Keep templates simple and run `helm template` plus a schema check in CI."
          ],
          qa: [
            ["Helm vs Kustomize?", "**Helm** uses **templates and values** to generate manifests and tracks each install as a **release** with history and rollback; it is the standard way to package and share apps. **Kustomize** is **template-free**: it takes plain YAML bases and applies **overlays/patches** per environment, and is built into kubectl. Many teams use Helm for third-party software and Kustomize (or Helm values files) for their own services."],
            ["What is a Helm release and how does rollback work?", "A **release** is one installed instance of a chart, with a name and namespace. Every install or upgrade creates a new **revision**, stored as a Secret in that namespace, containing the rendered manifests and values. `helm rollback <release> <rev>` re-applies the manifests of an older revision as a new revision."],
            ["How do you manage environment differences (dev/staging/prod)?", "Keep **one base** and small per-environment differences: Kustomize overlays, or one Helm chart with `values-dev.yaml` / `values-prod.yaml`. Store them in Git and let a **GitOps** tool (Argo CD, Flux) sync each environment. Promote by changing the image tag in the next environment's overlay through a pull request."]
          ]
        },
        {
          id: "operators-crds", t: "CRDs, operators & controllers", level: "adv",
          tldr: "A CRD adds a new resource type to the API; an operator is a controller that manages that resource with built-in operational knowledge.",
          points: [
            "A **CustomResourceDefinition** (`apiextensions.k8s.io/v1`) registers a new kind (e.g. `PostgresCluster`) with an **OpenAPI schema**. After that, kubectl, RBAC and watches work on it like built-in types.",
            "A CRD alone only stores data. A **controller** watches the custom resources and reconciles real objects (StatefulSets, Services, backups) to match.",
            "An **operator** = CRD + controller that encodes what a human operator would do: install, upgrade, fail over, back up, scale. Examples: Prometheus Operator, cert-manager, CloudNativePG, Strimzi (Kafka).",
            "Built with **controller-runtime** via **Kubebuilder** or the **Operator SDK** (Go), or frameworks in other languages (e.g. kopf for Python).",
            "Key patterns: **idempotent** reconcile, `status` subresource and conditions, **finalizers** for cleanup before deletion, **owner references** for garbage collection, and leader election.",
            "Other extension points: **admission webhooks**, **API aggregation** (e.g. metrics-server), and scheduler plugins."
          ],
          code: {
            title: "A minimal CRD and custom resource",
            src: `apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.ops.acme.io       # <plural>.<group>
spec:
  group: ops.acme.io
  scope: Namespaced
  names:
    kind: Backup
    plural: backups
    singular: backup
  versions:
    - name: v1
      served: true
      storage: true
      subresources:
        status: {}
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              required: ["database", "schedule"]
              properties:
                database:
                  type: string
                schedule:
                  type: string
                retentionDays:
                  type: integer
                  minimum: 1
---
apiVersion: ops.acme.io/v1
kind: Backup
metadata:
  name: orders-db
spec:
  database: orders
  schedule: "0 3 * * *"
  retentionDays: 14`
          },
          tips: [
            "Deleting a CRD **deletes every custom resource** of that kind. Treat CRD removal like dropping a database table.",
            "Objects stuck in `Terminating` often have a **finalizer** whose controller is gone. Fix the controller first; removing finalizers by hand can leak external resources."
          ],
          qa: [
            ["What is an operator?", "An **operator** is a custom **controller** plus one or more **CRDs** that automates running a specific application. You declare what you want (`kind: PostgresCluster, replicas: 3, version: 17`) and the operator reconciles it: creates StatefulSets and Services, configures replication, runs backups, handles failover and upgrades. It turns operational runbooks into code using the same reconciliation model as built-in controllers."],
            ["CRD vs ConfigMap for custom configuration?", "A **CRD** gives you a real API type: **schema validation**, its own RBAC, `kubectl get backups`, a `status` field, versioning and watches for a controller. A ConfigMap is untyped key/value data. Use a CRD when something is a first-class object that a controller acts on; use a ConfigMap for simple app settings."],
            ["What is a finalizer?", "A string in `metadata.finalizers` that **blocks deletion**. When you delete the object, the API sets `deletionTimestamp` but keeps the object until every finalizer is removed. Controllers use this to clean up external resources first (cloud disks, DNS records, load balancers) and then remove their finalizer."]
          ]
        },
        {
          id: "troubleshooting", t: "Troubleshooting Pods & clusters", level: "mid",
          tldr: "Read the status, then `describe` for Events, then logs, then get inside. Most failures fall into a few named states.",
          points: [
            "**Pending**: not scheduled. Look at Events: insufficient CPU/memory (requests too big), untolerated taints, affinity that can't be met, unbound PVC, or quota exceeded.",
            "**ImagePullBackOff / ErrImagePull**: wrong image name or tag, private registry without `imagePullSecrets` or node IAM, rate limits, or wrong architecture.",
            "**CrashLoopBackOff**: the container starts and exits again; restarts back off exponentially up to 5 minutes. Check `kubectl logs --previous` and the exit code (1 = app error, 137 = SIGKILL/OOM, 143 = SIGTERM).",
            "**CreateContainerConfigError**: a referenced ConfigMap or Secret (or key) doesn't exist. **ContainerCreating** stuck: volume attach/mount or CNI problems.",
            "**Running but not working**: readiness failing, Service selector or `targetPort` wrong, NetworkPolicy blocking, DNS issues. Test from inside the cluster.",
            "Node problems: `kubectl get nodes`, `describe node` (conditions: MemoryPressure, DiskPressure, PIDPressure, Ready), kubelet logs on the node, and `kubectl debug node/<name>`."
          ],
          code: {
            title: "The debugging toolkit",
            lang: "bash",
            src: `kubectl get pods -n shop -o wide                 # status, restarts, node, IP
kubectl describe pod web-7d9c -n shop            # Events at the bottom!
kubectl logs web-7d9c -n shop -c app --previous  # logs of the crashed run
kubectl logs deploy/web -n shop -f --since=10m
kubectl get events -n shop --sort-by=.lastTimestamp
kubectl exec -it web-7d9c -n shop -- sh
kubectl debug -it web-7d9c -n shop --image=busybox:1.37 --target=app
kubectl top pods -n shop                         # needs metrics-server
kubectl get endpointslices -n shop -l kubernetes.io/service-name=web
kubectl port-forward svc/web 8080:80 -n shop`
          },
          table: {
            title: "Symptom → first suspects",
            head: ["Status / symptom", "Usually means", "Look at"],
            rows: [
              ["Pending", "Can't be scheduled", "`describe pod` Events, node capacity, taints, PVC"],
              ["ImagePullBackOff", "Image can't be pulled", "Image name/tag, pull secret, registry access"],
              ["CrashLoopBackOff", "Process keeps exiting", "`logs --previous`, exit code, liveness probe, config"],
              ["OOMKilled (137)", "Memory limit hit", "Limits vs real usage, heap settings"],
              ["Running, 0/1 Ready", "Readiness probe failing", "Probe path/port, dependencies, startup time"],
              ["Service gives no response", "No endpoints or blocked", "EndpointSlices, selectors, targetPort, NetworkPolicy"]
            ]
          },
          tips: [
            "Distroless images have no shell, so `exec` fails. Use `kubectl debug` with an **ephemeral container** that shares the process namespace (`--target`).",
            "Events are kept for only about an hour by default. Ship them to your logging system if you need history."
          ],
          qa: [
            ["A Pod is in CrashLoopBackOff. Walk me through debugging it.", "1) `kubectl describe pod`: last state, **exit code**, reason (OOMKilled?), probe failures in Events. 2) `kubectl logs <pod> --previous` for the output of the crashed run. 3) Common causes: app error from **missing config or env**, wrong command/args, can't reach a dependency at startup, **OOMKilled**, or a too-strict **liveness probe** killing a slow app. 4) If logs are empty, override the command to `sleep` or use `kubectl debug` to inspect the environment. Fix, then watch the rollout."],
            ["A Pod is stuck in Pending. What do you check?", "`kubectl describe pod` and read the **scheduler Events**: '0/5 nodes are available: insufficient memory' means requests are too high or the cluster is full (is the autoscaler working?); 'had untolerated taint' means a missing toleration; 'didn't match node affinity/selector'; or 'unbound PersistentVolumeClaim' points to storage. Also check namespace **ResourceQuota**, which blocks Pod creation entirely (the error shows on the ReplicaSet events)."],
            ["What causes ImagePullBackOff?", "The kubelet can't pull the image: **typo in name or tag**, tag doesn't exist, **private registry** without `imagePullSecrets` or node/workload IAM permissions, registry **rate limiting** (Docker Hub), network or DNS issues from the node, or an image built for the **wrong CPU architecture** (arm64 vs amd64). `describe pod` shows the exact registry error."],
            ["The Service returns nothing but the Pods are Running. How do you debug?", "Check **EndpointSlices** for the Service: if empty, the **selector** doesn't match Pod labels or the Pods aren't **Ready**. If present, `port-forward` straight to a Pod to test the app, then test the Service from a debug Pod (`wget http://web.shop`) to check **targetPort** and **DNS**. Then look for **NetworkPolicies** and, for external traffic, the Ingress/Gateway and load balancer health checks."]
          ]
        }
      ]
    }
  ]
});
