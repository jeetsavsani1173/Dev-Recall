/* Dev Recall — Docker interview cheat sheet.
   Sources consulted: docs.docker.com (Engine, Dockerfile reference, Build/BuildKit, Compose
   specification, networking, storage, security, restart policies, logging), the OCI specs
   (opencontainers.org), containerd and runc docs, podman.io, Linux man pages (namespaces,
   cgroups, overlayfs), and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output (none here: Docker commands, Dockerfiles and YAML are illustrative). */
DR.register({
  id: "docker",
  module: "devops",
  title: "Docker",
  sub: "Images, layers, Dockerfiles, volumes, networks, Compose and production hardening",
  lang: "bash",
  intro: "Docker questions show up in almost every backend, DevOps and full-stack interview. Interviewers check that you know **what a container really is** (a Linux process with namespaces and cgroups, not a small VM), how images and layers work, how to write a small, cache-friendly and secure Dockerfile, and how containers talk to storage and to each other. Senior rounds add PID 1 and signals, BuildKit, multi-platform builds and security hardening. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "A **container** is a normal Linux process isolated with **namespaces** (what it can see) and limited with **cgroups** (what it can use). It shares the host kernel. A **VM** runs a full guest kernel on a hypervisor.",
    "An **image** is a read-only stack of layers plus config. A **container** is a running (or stopped) instance of an image with a thin writable layer on top.",
    "Each `RUN`, `COPY` and `ADD` makes a layer. Layers are cached; a change **invalidates that step and every step after it**. Copy dependency manifests and install deps before copying source.",
    "Stack: `docker` CLI → REST API → **dockerd** → **containerd** → **runc** (creates the process). Images and runtimes follow the **OCI** specs, so other tools (Podman, Kubernetes) can use them.",
    "`CMD` gives default arguments and is easy to override. `ENTRYPOINT` fixes the executable. Use the **exec form** (`[\"node\",\"app.js\"]`) so your app is PID 1 and gets `SIGTERM`.",
    "`ARG` exists only at build time. `ENV` is baked into the image and visible at runtime. Neither is safe for secrets; use BuildKit `--mount=type=secret`.",
    "Prefer `COPY`. `ADD` also extracts local tar files and fetches URLs, which is surprising and less transparent.",
    "**Multi-stage builds**: compile in a big builder stage, then `COPY --from=build` only the artifact into a slim, distroless or `scratch` runtime stage.",
    "Tags (`:1.4`, `:latest`) are **mutable** pointers. A **digest** (`@sha256:...`) is the content hash and never changes. Pin digests for reproducible deploys.",
    "Storage: **named volumes** (managed by Docker, best for data), **bind mounts** (host path, best for dev), **tmpfs** (memory only, never on disk).",
    "Networks: default `bridge`, user-defined bridge (has **DNS by container name**), `host` (no isolation), `none`, `overlay` (multi-host, Swarm). `-p 8080:80` maps host 8080 to container 80; `EXPOSE` only documents.",
    "`docker stop` sends `SIGTERM`, waits 10 s, then `SIGKILL`. `docker kill` sends `SIGKILL` at once. Exit code **137** = killed (often OOM), **143** = SIGTERM.",
    "PID 1 gets no default signal handlers and must reap zombies. Use exec form, `exec` in shell scripts, or `docker run --init` / **tini**.",
    "Restart policies: `no` (default), `on-failure[:N]`, `always`, `unless-stopped`.",
    "Compose: `depends_on` only orders startup unless you use `condition: service_healthy` with a `healthcheck`. Services on the same Compose network reach each other by **service name**.",
    "Hardening: run as **non-root** `USER`, `--read-only`, `--cap-drop ALL`, `no-new-privileges`, scan images (Docker Scout, Trivy), never mount `/var/run/docker.sock` into untrusted containers."
  ],
  groups: [
    {
      g: "Container fundamentals",
      items: [
        {
          id: "containers-vs-vms", t: "Containers vs virtual machines", level: "basic",
          tldr: "Containers share the host kernel and isolate processes; VMs virtualise hardware and run their own kernel.",
          points: [
            "A **container** packages an app with its libraries and runs it as an isolated process on the host kernel. It starts in milliseconds and uses MBs.",
            "A **virtual machine** runs a full guest OS on a **hypervisor** (KVM, Hyper-V, ESXi). It boots in seconds to minutes and uses GBs.",
            "Containers give **weaker isolation**: a kernel bug can affect every container on the host. VMs have a much smaller shared attack surface.",
            "Linux containers need a Linux kernel. **Docker Desktop** on macOS and Windows runs a small Linux VM behind the scenes.",
            "In practice they are combined: cloud VMs run container hosts, and sandboxes like gVisor or Kata Containers add VM-like isolation to containers."
          ],
          table: {
            title: "Containers vs VMs",
            head: ["Aspect", "Container", "Virtual machine"],
            rows: [
              ["Isolation unit", "Process (namespaces + cgroups)", "Whole machine (hypervisor)"],
              ["Kernel", "Shared with host", "Own guest kernel"],
              ["Startup", "Milliseconds", "Seconds to minutes"],
              ["Size", "MBs (app + libs)", "GBs (full OS)"],
              ["Density", "Hundreds per host", "Tens per host"],
              ["Security boundary", "Weaker (shared kernel)", "Stronger (hardware virtualisation)"],
              ["Other OS kernels", "No (Linux containers need Linux)", "Yes (Windows guest on Linux host)"]
            ]
          },
          tips: [
            "Do not say “a container is a lightweight VM” and stop there. Say it is an **isolated process** and explain namespaces and cgroups.",
            "Containers solve “works on my machine” by shipping the **userland** (libs, runtime), not the kernel. Kernel features still depend on the host."
          ],
          qa: [
            ["What is the difference between a container and a virtual machine?", "A **container** is an isolated process that shares the host's kernel. Isolation comes from Linux namespaces and resource limits from cgroups. A **VM** virtualises hardware through a hypervisor and runs its own full kernel.\nSo containers are smaller and start much faster, while VMs give stronger isolation and can run a different OS."],
            ["Can you run a Windows container on a Linux host?", "No. Containers share the **host kernel**, so a Windows container needs a Windows kernel. Docker Desktop runs Linux containers on Mac or Windows by starting a hidden **Linux VM**."],
            ["When would you still choose a VM over a container?", "When you need a **strong security boundary** (multi-tenant untrusted code), a different kernel or OS, kernel modules, or a legacy app that expects a full machine. Many teams run containers inside VMs to get both."]
          ]
        },
        {
          id: "how-containers-work", t: "How containers work: namespaces, cgroups, overlayfs", level: "adv",
          tldr: "Namespaces limit what a process can see, cgroups limit what it can use, and a union filesystem gives it a layered root filesystem.",
          points: [
            "**Namespaces** give a process its own view of a resource: `pid` (process tree, app is PID 1), `net` (interfaces, ports), `mnt` (mounts), `uts` (hostname), `ipc`, `user` (UID mapping) and `cgroup`.",
            "**cgroups** (control groups) cap and account for CPU, memory, PIDs and block I/O. `--memory` and `--cpus` become cgroup settings. Modern distros use **cgroup v2**.",
            "A **union filesystem** (Docker's default storage driver is `overlay2`) stacks the read-only image layers and adds one writable layer per container.",
            "**Copy-on-write**: reading a file comes from the lower layer. The first write copies the file up into the writable layer. Deleting adds a **whiteout** file that hides the lower copy.",
            "Extra guard rails: **capabilities** split root's power into pieces, **seccomp** filters syscalls, and AppArmor or SELinux add mandatory access control."
          ],
          table: {
            title: "Linux namespaces used by containers",
            head: ["Namespace", "Isolates", "Effect inside the container"],
            rows: [
              ["pid", "Process IDs", "App sees itself as PID 1; cannot see host processes"],
              ["net", "Network stack", "Own interfaces, IPs, routes, ports"],
              ["mnt", "Mount points", "Own root filesystem"],
              ["uts", "Hostname", "Own hostname (container ID by default)"],
              ["ipc", "Shared memory, queues", "No IPC with host processes"],
              ["user", "UIDs/GIDs", "Root inside can map to unprivileged user outside"],
              ["cgroup", "cgroup view", "Sees only its own cgroup tree"]
            ]
          },
          code: {
            title: "See the pieces from the host",
            src: `docker run -d --name web --memory 256m --cpus 0.5 nginx:alpine

# The container is just a host process
docker inspect -f '{{.State.Pid}}' web          # e.g. 41237
ps -o pid,cmd -p "$(docker inspect -f '{{.State.Pid}}' web)"

# Its namespaces (Linux host)
sudo ls -l /proc/$(docker inspect -f '{{.State.Pid}}' web)/ns

# Its cgroup limit (cgroup v2): 268435456 bytes
docker exec web cat /sys/fs/cgroup/memory.max

# Its overlay layers
docker inspect -f '{{json .GraphDriver.Data}}' web`
          },
          tips: [
            "Containers are not a security boundary as strong as VMs. Root in a container without user namespaces is **real root** on the host if it escapes.",
            "Writes to the container layer are slow (copy-up) and lost when the container is removed. Put heavy write paths (databases, logs) on **volumes**."
          ],
          qa: [
            ["What are namespaces and cgroups?", "**Namespaces** isolate what a process can *see*: its own PID tree, network stack, mounts, hostname, IPC and user IDs. **cgroups** limit and measure what it can *use*: CPU, memory, PIDs and I/O.\nTogether, plus a layered root filesystem, they make a container. Docker just automates setting them up."],
            ["What is copy-on-write in Docker's storage?", "Image layers are read-only and shared by every container from that image. With **copy-on-write**, a container reads files straight from the lower layers. When it first modifies a file, overlayfs copies it up into the container's writable layer and changes that copy. Deletes create whiteout entries.\nThat is why 100 containers from one image cost almost no extra disk."],
            ["Why does `ps` inside a container show the app as PID 1?", "Because the container runs in its own **PID namespace**. The first process in that namespace gets PID 1. On the host the same process has a normal PID, which you can see with `docker inspect -f '{{.State.Pid}}'`."],
            ["How would you build a container without Docker?", "Roughly: unpack a root filesystem, then use `unshare` (or `clone` with namespace flags) to create new pid, mount, uts, net and user namespaces, `pivot_root` into the rootfs, put the process into a cgroup with limits, drop capabilities and apply seccomp, then exec the app. That is what **runc** does from an OCI bundle."]
          ],
          hood: {
            impl: "The `overlay2` driver mounts image layers as `lowerdir`, the container's layer as `upperdir`, and shows the union at `merged`, which becomes the container's `/`.",
            diagram: `            container sees /  (merged view)
┌──────────────────────────────────────────────┐
│ upperdir  (container layer, read-write)      │  writes, copy-ups,
│   /app/log.txt   .wh.config.old (whiteout)   │  whiteouts
├──────────────────────────────────────────────┤
│ lowerdir 3  COPY . /app          (read-only) │
├──────────────────────────────────────────────┤
│ lowerdir 2  RUN npm ci           (read-only) │  shared by every
├──────────────────────────────────────────────┤  container of
│ lowerdir 1  FROM node:22-slim    (read-only) │  this image
└──────────────────────────────────────────────┘
Read : first layer from the top that has the file wins
Write: copy file up into upperdir, then modify
Delete: create whiteout in upperdir to hide lower file`,
            points: [
              "Layers live under `/var/lib/docker/overlay2` and are referenced by content digest, so identical layers are stored once.",
              "`docker diff <container>` lists what changed in the upper layer (A added, C changed, D deleted)."
            ]
          }
        },
        {
          id: "architecture", t: "Docker architecture & OCI", level: "basic",
          tldr: "The CLI talks to the dockerd daemon, which uses containerd to manage containers and runc to create them; images come from registries.",
          points: [
            "**Docker CLI** (`docker`) is a client. It sends REST calls to the daemon over a Unix socket (`/var/run/docker.sock`) or TCP.",
            "**dockerd** (Docker Engine) handles the API, image builds (via BuildKit), networks, volumes and talks to containerd.",
            "**containerd** is a CNCF runtime that manages the container lifecycle, image pull and storage. Kubernetes can use it directly through CRI.",
            "**runc** is the low-level OCI runtime. It sets up namespaces and cgroups, starts the process and exits. A small **containerd-shim** stays as the parent, so containers survive a daemon restart.",
            "A **registry** (Docker Hub, GHCR, ECR, GCR/Artifact Registry, Harbor) stores and serves images through the OCI distribution API.",
            "**OCI** (Open Container Initiative) defines three specs: **image** format, **runtime** (how to run a bundle) and **distribution** (registry API). That is why images built by Docker run on Podman, containerd and Kubernetes."
          ],
          table: {
            title: "Who does what",
            head: ["Component", "Role", "Example command or detail"],
            rows: [
              ["docker CLI", "Client that sends API calls", "`docker run`, `docker build`"],
              ["dockerd", "Daemon: API, networks, volumes, builds", "Listens on `/var/run/docker.sock`"],
              ["BuildKit", "Build engine (default since Engine 23.0)", "`docker build`, `docker buildx`"],
              ["containerd", "Lifecycle, image store, snapshots", "Also used directly by Kubernetes"],
              ["containerd-shim", "Parent of each container process", "Keeps stdio and exit code if daemons restart"],
              ["runc", "OCI runtime that creates the process", "Exits once the container starts"],
              ["Registry", "Stores and serves images", "Docker Hub, GHCR, ECR, Harbor"]
            ]
          },
          tips: [
            "Access to `/var/run/docker.sock` is **root-equivalent** on the host. Treat membership of the `docker` group the same way.",
            "Kubernetes removed dockershim in v1.24, but Docker-built images still run there because they are **OCI images**."
          ],
          qa: [
            ["Explain Docker's architecture.", "It is **client-server**. The `docker` CLI sends REST requests to **dockerd**. dockerd manages images, networks and volumes and hands container work to **containerd**. containerd uses **runc** to create the actual namespaced, cgrouped process, and a shim stays as its parent. Images are pulled from and pushed to a **registry**."],
            ["What is OCI and why does it matter?", "The **Open Container Initiative** publishes open standards for the image format, the runtime and the registry distribution API. Because Docker follows them, the same image works with Podman, containerd, CRI-O and every Kubernetes cluster. You are not locked to one vendor's tooling."],
            ["Kubernetes dropped Docker support. Do Docker images still work?", "Yes. Kubernetes removed **dockershim**, the adapter for talking to dockerd as a runtime. It now talks to containerd or CRI-O through CRI. Images built with Docker are standard **OCI images**, so they run unchanged."]
          ],
          hood: {
            impl: "`docker run` is a chain of API calls: the CLI asks dockerd, dockerd asks containerd over gRPC, containerd starts a shim, and the shim calls runc.",
            diagram: `┌────────────┐  REST over       ┌───────────────┐
│ docker CLI │─────────────────►│    dockerd    │── pull/push ──► Registry
└────────────┘  docker.sock     │  API, nets,   │
                                │ vols, BuildKit│
                                └───────┬───────┘
                                        │ gRPC
                                ┌───────▼───────┐
                                │  containerd   │  images, snapshots,
                                └───────┬───────┘  lifecycle
                                        │ spawns
                                ┌───────▼───────┐
                                │containerd-shim│  one per container
                                └───────┬───────┘
                                        │ calls (then runc exits)
                                ┌───────▼───────┐
                                │     runc      │  namespaces, cgroups
                                └───────┬───────┘
                                        ▼
                                 your app process`,
            points: [
              "Because the shim, not dockerd, is the parent, `live-restore` lets containers keep running while dockerd upgrades.",
              "Other OCI runtimes can replace runc: `crun` (faster, in C), `runsc` (gVisor sandbox), Kata (lightweight VMs)."
            ]
          }
        },
        {
          id: "images-vs-containers", t: "Images vs containers", level: "basic",
          tldr: "An image is a read-only template; a container is a runnable instance of it with its own writable layer and state.",
          points: [
            "An **image** is an ordered list of read-only layers plus a config (default command, env, user, exposed ports, labels). It is identified by a content digest.",
            "A **container** = image layers + a thin **writable layer** + runtime config (name, ports, mounts, env) + a process.",
            "One image can back many containers. Each container's changes stay in its own layer and vanish when the container is removed with `docker rm`.",
            "Container states: **created → running → paused → stopped (exited) → removed**.",
            "`docker commit` turns a container into an image, but it is not reproducible. Always build from a **Dockerfile**."
          ],
          table: {
            head: ["", "Image", "Container"],
            rows: [
              ["What it is", "Read-only template", "Running or stopped instance"],
              ["Mutable?", "No (immutable layers)", "Yes (writable top layer)"],
              ["Created by", "`docker build`, `docker pull`", "`docker create`, `docker run`"],
              ["Listed by", "`docker images`", "`docker ps -a`"],
              ["Removed by", "`docker rmi`", "`docker rm`"],
              ["Analogy", "Class / program on disk", "Object / running process"]
            ]
          },
          code: {
            src: `docker pull nginx:1.27-alpine        # get the image
docker images nginx                   # list local images
docker run -d --name a nginx:1.27-alpine
docker run -d --name b nginx:1.27-alpine   # two containers, one image
docker ps -a                          # list containers (incl. stopped)
docker history nginx:1.27-alpine      # the layers that make up the image
docker rm -f a b && docker rmi nginx:1.27-alpine`
          },
          tips: [
            "You cannot remove an image that a container (even a stopped one) still uses unless you force it. Remove the containers first.",
            "`docker system df` shows space used by images, containers, volumes and build cache; `docker system prune` cleans unused ones."
          ],
          qa: [
            ["What is the difference between an image and a container?", "An **image** is a read-only, layered template with a default config. A **container** is a running instance of that image: the same layers plus a writable layer, its own network and process. Like a class and an object, one image can create many containers."],
            ["If you change a file inside a running container, does the image change?", "No. The change goes into the container's **writable layer** only. The image stays the same, and the change is lost when the container is removed. Rebuild the image or use a volume to keep data."],
            ["Why should you avoid `docker commit`?", "It snapshots whatever state the container is in, with no record of **how** it got there. Builds are not reproducible or reviewable. A **Dockerfile** is versioned, cacheable and repeatable."]
          ]
        }
      ]
    },
    {
      g: "Images & Dockerfiles",
      items: [
        {
          id: "dockerfile-instructions", t: "Dockerfile instructions", level: "basic",
          tldr: "A Dockerfile is a list of steps; know what each instruction does, which create layers, and the classic pairs COPY/ADD and ENV/ARG.",
          points: [
            "`FROM` picks the base image and starts a stage. `RUN` runs a command at **build** time. `COPY` copies files from the build context. `WORKDIR` sets (and creates) the working directory.",
            "`CMD` and `ENTRYPOINT` define what runs at **container start**. `USER` sets the user for later steps and runtime. `EXPOSE` documents a port; it does not publish it.",
            "**COPY vs ADD**: `COPY` only copies local files. `ADD` can also fetch a URL and auto-extracts **local** tar archives. Prefer `COPY` unless you need those features.",
            "**ENV vs ARG**: `ARG` is a build-time variable (`--build-arg`) gone at runtime. `ENV` persists into the image and every container. An `ARG` declared before `FROM` is only usable in `FROM` lines.",
            "`HEALTHCHECK` tells Docker how to test the app; status shows as `healthy`/`unhealthy`. `VOLUME` marks a path as a mount point and creates an anonymous volume if none is given.",
            "`LABEL` adds metadata, `STOPSIGNAL` changes the stop signal, `SHELL` changes the default shell for shell-form commands."
          ],
          table: {
            title: "The classic pairs",
            head: ["Pair", "First", "Second", "Rule of thumb"],
            rows: [
              ["COPY vs ADD", "Plain local copy", "Also URLs and tar auto-extract", "Use COPY"],
              ["ARG vs ENV", "Build time only", "Build time and runtime", "ARG for versions, ENV for app config"],
              ["CMD vs ENTRYPOINT", "Default command/args, easy to override", "Fixed executable", "ENTRYPOINT + CMD for CLI-style images"],
              ["RUN vs CMD", "Runs during build, makes a layer", "Runs when container starts", "Install in RUN, start app in CMD"],
              ["EXPOSE vs -p", "Documentation only", "Actually publishes a host port", "Always publish with -p"]
            ]
          },
          code: {
            title: "A well-commented Node.js Dockerfile",
            lang: "text",
            src: `# syntax=docker/dockerfile:1
FROM node:22-slim

ARG APP_VERSION=dev                 # build-time only
ENV NODE_ENV=production \\
    PORT=3000                        # baked into the image

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev               # cached until the lockfile changes
COPY --chown=node:node . .

LABEL org.opencontainers.image.version=$APP_VERSION
EXPOSE 3000
USER node
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \\
  CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]`
          },
          tips: [
            "`ARG` values show up in `docker history`. **Never pass secrets as build args**.",
            "`WORKDIR` is better than `RUN cd /app`, because each `RUN` starts a new shell and the `cd` does not persist.",
            "If you declare `VOLUME /data` and later `RUN` steps write to `/data`, those writes can be discarded. Put `VOLUME` late, or declare volumes at runtime instead."
          ],
          qa: [
            ["What is the difference between `COPY` and `ADD`?", "Both copy files into the image. **ADD** also downloads remote URLs and auto-extracts local tar archives. **COPY** does only the plain copy, so it is predictable. Best practice is COPY, and ADD only when you need tar extraction; for downloads, `RUN curl` with checksum verification is clearer."],
            ["What is the difference between `ARG` and `ENV`?", "**ARG** is a build-time variable set with `--build-arg`. It is not present in the running container. **ENV** is set in the image and is visible both to later build steps and to containers at runtime. A common pattern is `ARG VERSION` then `ENV APP_VERSION=$VERSION` if you need it at runtime."],
            ["Does `EXPOSE` publish a port?", "No. **EXPOSE** is metadata that documents which port the app listens on. To make it reachable from the host you must publish it with `-p host:container`, or `-P` to publish all exposed ports to random host ports."],
            ["What does `HEALTHCHECK` do?", "It defines a command Docker runs periodically inside the container. Exit 0 means **healthy**, 1 means unhealthy. After `--retries` failures the status becomes `unhealthy`. Docker itself does not restart unhealthy containers, but Compose `depends_on: condition: service_healthy` and Swarm use it. Kubernetes ignores it and uses its own probes."]
          ]
        },
        {
          id: "layers-caching", t: "Layers, build cache & instruction order", level: "mid",
          tldr: "Order the Dockerfile from least to most frequently changing so the cache is reused and builds stay fast.",
          points: [
            "`RUN`, `COPY` and `ADD` add filesystem layers. Other instructions (`ENV`, `CMD`, `LABEL`, ...) only change image metadata.",
            "The cache key for a step is the parent layer plus the instruction. For `COPY`/`ADD` it also includes a **checksum of the copied files**.",
            "Once a step misses the cache, **every following step is rebuilt**. So put rarely changing steps (base image, OS packages, dependency install) first and `COPY . .` near the end.",
            "`RUN` cache is based on the command text only. `RUN apt-get update` may reuse a stale cached layer; combine it with `apt-get install` in the **same** `RUN`.",
            "Files deleted in a later layer still take space in the earlier layer. Clean up in the **same** `RUN` that created the files.",
            "Use `--no-cache` to rebuild everything, `--pull` to refresh the base image, and BuildKit cache mounts to keep package caches between builds."
          ],
          code: [
            {
              title: "Bad order: any code change reinstalls all dependencies",
              lang: "text",
              src: `FROM python:3.13-slim
WORKDIR /app
COPY . .                                   # changes on every commit
RUN pip install -r requirements.txt        # so this always re-runs`
            },
            {
              title: "Good order: deps are cached until requirements.txt changes",
              lang: "text",
              src: `FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "-m", "app"]`
            }
          ],
          tips: [
            "A missing or weak `.dockerignore` breaks caching: changes to `.git`, `node_modules` or logs alter the `COPY . .` checksum.",
            "In CI the local cache is usually empty. Use `--cache-from`/`--cache-to` (registry or GitHub Actions cache) to share it."
          ],
          qa: [
            ["How does Docker's build cache work?", "Each instruction is checked against the cache using the **parent layer and the instruction**, and for COPY/ADD a checksum of the files. On a hit the existing layer is reused. On the first miss, that step and **all later steps** run again. That is why instruction order matters so much."],
            ["How would you speed up a slow Docker build?", "Order instructions from stable to changing: copy only the **dependency manifest**, install deps, then copy source. Add a tight `.dockerignore`. Use BuildKit **cache mounts** for package managers, multi-stage builds so stages build in parallel, smaller base images, and a shared remote cache in CI."],
            ["Why should `apt-get update` and `apt-get install` be in the same `RUN`?", "If they are separate, the `update` layer gets cached. Later, when you add a package to the install line, Docker reuses the old cached index and may fail or install stale versions. Combining them also lets you `rm -rf /var/lib/apt/lists/*` in the **same layer** to keep the image small."]
          ],
          hood: {
            impl: "Each layer is a tar of filesystem changes addressed by its digest. The cache maps (parent layer, instruction, file checksums) to an existing layer.",
            diagram: `Change only src/app.py, then rebuild:

 FROM python:3.13-slim          ──► CACHED
 WORKDIR /app                   ──► CACHED
 COPY requirements.txt .        ──► CACHED   (checksum same)
 RUN pip install -r ...         ──► CACHED   (parent same)
 COPY . .                       ──► MISS     (checksum changed)
 CMD ["python","-m","app"]      ──► rebuilt  (everything after a miss)

Swap the order (COPY . . before pip install) and the miss
happens one step earlier, so pip install re-runs every build.`,
            points: [
              "BuildKit builds a dependency graph, so independent stages run in parallel and unused stages are skipped.",
              "Layers with identical content share a digest, so pushes and pulls skip layers the registry or host already has."
            ]
          }
        },
        {
          id: "cmd-entrypoint", t: "CMD vs ENTRYPOINT, shell vs exec form", level: "mid",
          tldr: "ENTRYPOINT is the fixed executable, CMD is the default (overridable) command or arguments, and exec form keeps your app as PID 1.",
          points: [
            "**Exec form** `[\"node\", \"app.js\"]` runs the binary directly. No shell, no variable expansion, and the app is PID 1 so it receives signals.",
            "**Shell form** `node app.js` runs `/bin/sh -c \"node app.js\"`. The shell is PID 1 and usually does **not forward `SIGTERM`**, so `docker stop` waits 10 s and kills.",
            "Only CMD: `docker run img other-cmd` replaces the whole command.",
            "ENTRYPOINT + CMD: CMD becomes **default arguments** to ENTRYPOINT. `docker run img --flag` replaces only the arguments. `--entrypoint` overrides the executable.",
            "Only the **last** CMD and the last ENTRYPOINT in a Dockerfile take effect.",
            "Entrypoint scripts should end with `exec \"$@\"` so the final app replaces the shell and becomes PID 1."
          ],
          table: {
            title: "What actually runs",
            head: ["Dockerfile", "`docker run img`", "`docker run img -v`"],
            rows: [
              ["`CMD [\"curl\",\"-s\",\"x.io\"]`", "`curl -s x.io`", "`-v` (error: not a command)"],
              ["`ENTRYPOINT [\"curl\"]`", "`curl`", "`curl -v`"],
              ["`ENTRYPOINT [\"curl\"]` + `CMD [\"-s\",\"x.io\"]`", "`curl -s x.io`", "`curl -v`"],
              ["`ENTRYPOINT curl` (shell form)", "`/bin/sh -c curl`", "`/bin/sh -c curl` (CMD and args ignored)"]
            ]
          },
          code: {
            title: "Entrypoint script that does setup, then hands over PID 1",
            src: `#!/bin/sh
# docker-entrypoint.sh
set -e
if [ "$1" = "server" ] && [ -n "$RUN_MIGRATIONS" ]; then
  ./bin/migrate up
fi
exec "$@"        # replace the shell; the app becomes PID 1

# Dockerfile:
# COPY docker-entrypoint.sh /usr/local/bin/
# ENTRYPOINT ["docker-entrypoint.sh"]
# CMD ["server"]`
          },
          tips: [
            "Exec form does not expand `$VAR`. Use `[\"sh\", \"-c\", \"exec node app.js --port $PORT\"]` when you need expansion.",
            "Shell-form ENTRYPOINT ignores CMD and run arguments completely, a frequent source of “my args are ignored” bugs."
          ],
          qa: [
            ["What is the difference between `CMD` and `ENTRYPOINT`?", "**ENTRYPOINT** sets the executable that always runs. **CMD** sets defaults: either the whole command or, when ENTRYPOINT exists, the default arguments. Arguments to `docker run` replace CMD, while ENTRYPOINT is replaced only with `--entrypoint`.\nUse CMD alone for normal apps, and ENTRYPOINT + CMD for images that behave like a CLI tool."],
            ["What is the difference between shell form and exec form?", "**Exec form** is a JSON array and runs the program directly as PID 1. **Shell form** wraps the command in `/bin/sh -c`, so the shell is PID 1. That gives you variable expansion, but the shell usually does not forward SIGTERM, so the app cannot shut down gracefully and gets SIGKILLed after the timeout."],
            ["Why does `docker stop` take 10 seconds for my container?", "The app is not handling **SIGTERM**. Usually it runs under a shell (shell-form CMD or a script without `exec`), so the signal never reaches it, or the app is PID 1 with no handler. Docker waits the grace period, then sends SIGKILL. Fix with exec form, `exec` in scripts, a SIGTERM handler, or `--init`."]
          ]
        },
        {
          id: "multi-stage", t: "Multi-stage builds", level: "mid",
          tldr: "Use one stage to build and another minimal stage to run, copying only the final artifact across.",
          points: [
            "Each `FROM` starts a new **stage**. Name stages with `AS build` and copy from them with `COPY --from=build`.",
            "The final image contains only the **last stage** (or the one picked with `--target`). Compilers, dev dependencies and source code stay behind.",
            "Benefits: much smaller images, smaller attack surface, and no build secrets or tools leaking into production.",
            "`docker build --target test .` builds an intermediate stage, which is handy for running tests or a dev image from the same Dockerfile.",
            "With BuildKit, stages that do not depend on each other build **in parallel**, and stages not needed by the target are skipped.",
            "`COPY --from` can also copy from any image, for example `COPY --from=busybox:1.36 /bin/busybox /busybox`."
          ],
          code: [
            {
              title: "Go: 1 GB builder → ~10 MB distroless image",
              lang: "text",
              src: `# syntax=docker/dockerfile:1
FROM golang:1.23 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
USER nonroot:nonroot
ENTRYPOINT ["/api"]`
            },
            {
              title: "Java: build with Maven, run on a JRE",
              lang: "text",
              src: `FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q dependency:go-offline
COPY src ./src
RUN mvn -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /src/target/*.jar app.jar
USER 1000
ENTRYPOINT ["java", "-jar", "app.jar"]`
            }
          ],
          tips: [
            "Static Go or Rust binaries can even use `FROM scratch`, but then you must add CA certificates and timezone data yourself if the app needs them.",
            "Multi-stage does not hide secrets used in the builder from people who can see your build cache or logs. Use secret mounts for those."
          ],
          qa: [
            ["What is a multi-stage build and why use it?", "A Dockerfile with **several FROM stages**. You compile or bundle in a stage that has all the tools, then `COPY --from=build` only the artifact into a small runtime stage. The final image is smaller, has fewer CVEs and contains no compilers or source code."],
            ["How do you run tests as part of a Docker build without shipping them?", "Add a `test` stage that `FROM build` and runs the tests, then build it with `--target test` in CI. The production stage does not depend on it, so it never includes test tools. With BuildKit, unused stages are skipped when building the default target."],
            ["Your multi-stage image fails at runtime with “no such file or directory” for a binary that clearly exists. Why?", "Usually the binary is **dynamically linked** against glibc but the runtime image is Alpine (musl) or scratch, so the loader is missing. Build statically (`CGO_ENABLED=0` for Go) or use a runtime base with the same libc, such as a Debian slim or distroless base image."]
          ]
        },
        {
          id: "image-size", t: ".dockerignore & reducing image size", level: "mid",
          tldr: "Send less context, pick a minimal base, clean up in the same layer and ship only runtime files.",
          points: [
            "`.dockerignore` excludes files from the **build context**: `.git`, `node_modules`, build output, logs, `.env` and secrets. It speeds up builds, keeps caches stable and stops secrets leaking into images.",
            "Pick a smaller base: `-slim` (Debian minus extras), **Alpine** (musl, ~5 MB), **distroless** (no shell or package manager), or `scratch` (empty).",
            "Combine install and cleanup in one `RUN`: `apt-get install --no-install-recommends ... && rm -rf /var/lib/apt/lists/*`.",
            "Install only production dependencies (`npm ci --omit=dev`, `pip --no-cache-dir`) and use **multi-stage** builds.",
            "Inspect size with `docker history`, `docker image ls`, or the `dive` tool to see which layer is large."
          ],
          table: {
            title: "Base image options",
            head: ["Base", "Size (approx)", "Pros", "Cons"],
            rows: [
              ["`ubuntu` / `debian`", "~30–80 MB", "Familiar, full tooling", "Large, more CVEs"],
              ["`*-slim`", "~25–75 MB", "glibc, fewer extras", "Still has shell and apt"],
              ["`alpine`", "~5 MB", "Tiny, has `apk` and shell", "musl libc can break native deps; DNS quirks"],
              ["distroless", "~2–20 MB", "No shell or package manager; small attack surface", "Hard to debug; use `:debug` variant"],
              ["`scratch`", "0 MB", "Smallest possible", "Static binaries only; add certs yourself"]
            ]
          },
          code: [
            {
              title: ".dockerignore",
              lang: "text",
              src: `.git
node_modules
dist
coverage
*.log
.env
.env.*
Dockerfile*
docker-compose*.yml
**/.DS_Store`
            },
            {
              title: "Clean up in the same RUN",
              lang: "text",
              src: `FROM debian:12-slim
RUN apt-get update \\
 && apt-get install -y --no-install-recommends ca-certificates curl \\
 && rm -rf /var/lib/apt/lists/*`
            }
          ],
          tips: [
            "Deleting files in a later `RUN` does **not** shrink the image; the bytes remain in the earlier layer.",
            "Alpine is not always better: Python wheels and some Node native modules need glibc, so builds get slower or break. `-slim` is often the safer default."
          ],
          qa: [
            ["How do you reduce Docker image size?", "Use a **minimal base** (slim, Alpine, distroless), **multi-stage builds** so only the artifact ships, install only production deps, combine install and cleanup in one `RUN`, avoid recommended packages, and add a `.dockerignore`. Then check with `docker history` or `dive` to find the biggest layer."],
            ["What is the build context and what does `.dockerignore` do?", "The **build context** is the set of files sent to the builder (usually the `.` directory). `COPY` can only see files in it. `.dockerignore` excludes paths from it, which makes builds faster, keeps the cache from busting on unrelated changes, and stops `.git` or `.env` files ending up in the image."],
            ["Alpine or distroless: which would you pick?", "**Distroless** for production when the app is self-contained, because there is no shell or package manager to exploit. **Alpine** when you need a shell or packages and your dependencies work with musl. For glibc-dependent stacks (many Python and Node native modules), a `-slim` Debian base avoids musl problems."]
          ]
        },
        {
          id: "buildkit", t: "BuildKit, buildx & multi-platform builds", level: "adv",
          tldr: "BuildKit is the modern build engine: parallel stages, cache and secret mounts, remote cache, and multi-arch images via buildx.",
          points: [
            "**BuildKit** is the default builder since Docker Engine 23.0. It builds a dependency graph, runs stages in parallel and skips unused ones.",
            "Start Dockerfiles with `# syntax=docker/dockerfile:1` to get the latest stable Dockerfile features.",
            "**Cache mounts** `RUN --mount=type=cache,target=/root/.cache/pip` keep package caches across builds without putting them in a layer.",
            "**Secret mounts** `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci` expose a secret only for that step; it never lands in a layer or history. SSH agent forwarding uses `--mount=type=ssh`.",
            "**buildx** is the CLI plugin for BuildKit. It manages builders (`docker buildx create`) and builds **multi-platform** images with `--platform linux/amd64,linux/arm64`.",
            "A multi-platform image is an **image index** (manifest list) pointing to one image per architecture. The client pulls the one that matches its platform.",
            "Cross-platform builds use QEMU emulation (slow) or cross-compilation with the automatic `BUILDPLATFORM`/`TARGETOS`/`TARGETARCH` build args (fast)."
          ],
          code: [
            {
              title: "Cache and secret mounts",
              lang: "text",
              src: `# syntax=docker/dockerfile:1
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm \\
    --mount=type=secret,id=npmrc,target=/root/.npmrc \\
    npm ci --omit=dev
COPY . .
CMD ["node", "server.js"]

# build: docker build --secret id=npmrc,src=$HOME/.npmrc -t app .`
            },
            {
              title: "Multi-platform build with cross-compilation",
              lang: "text",
              src: `# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM golang:1.23 AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -o /out/app .

FROM gcr.io/distroless/static-debian12
COPY --from=build /out/app /app
ENTRYPOINT ["/app"]

# docker buildx create --use --name multi
# docker buildx build --platform linux/amd64,linux/arm64 \\
#   -t ghcr.io/acme/app:1.4.0 --push .
# docker buildx imagetools inspect ghcr.io/acme/app:1.4.0`
            }
          ],
          tips: [
            "Multi-platform output usually needs `--push` (or the containerd image store), because the classic local image store holds one platform per tag.",
            "Apple Silicon builds `arm64` images by default. If production is `amd64`, pass `--platform linux/amd64` or you get `exec format error`."
          ],
          qa: [
            ["What is BuildKit and what does it improve?", "**BuildKit** is Docker's modern build backend (default since Engine 23.0). It runs independent stages in parallel, skips unused stages, has better caching including remote cache export, and adds `RUN --mount` for cache, secret and SSH mounts. Output is also cleaner and builds are faster."],
            ["How do you use a secret (like an npm token) during a build without leaking it?", "Use a BuildKit **secret mount**: `docker build --secret id=npmrc,src=~/.npmrc` and `RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci`. The file exists only during that RUN step and is never written to a layer. Build args and ENV would show up in `docker history`."],
            ["How do you build an image for both amd64 and arm64?", "Use **buildx**: `docker buildx build --platform linux/amd64,linux/arm64 -t repo/app:tag --push .`. BuildKit builds each platform (via QEMU or, better, cross-compiling using `TARGETARCH`) and pushes an **image index** that points to both. Each host then pulls the right variant automatically."],
            ["What causes `exec format error` when a container starts?", "The binary was built for a **different CPU architecture** than the host, for example an arm64 image built on an M-series Mac running on an amd64 server. It can also be a script without a shebang. Rebuild with the right `--platform` or publish a multi-platform image."]
          ]
        },
        {
          id: "tags-registries", t: "Tags, registries & digests", level: "basic",
          tldr: "An image reference is registry/namespace/repo:tag@digest; tags are mutable labels, digests are immutable content hashes.",
          points: [
            "Full reference: `registry.example.com:5000/team/app:1.4.2@sha256:...`. With no registry it means Docker Hub (`docker.io`); with no tag it means `:latest`.",
            "`latest` is **just a default tag name**, not “newest”. It moves only when someone pushes it.",
            "A **digest** (`sha256:...`) is the hash of the image manifest. Same digest = byte-identical image. Pin by digest for reproducible builds and deploys.",
            "Tagging strategy: immutable version tags (`1.4.2`), plus the git SHA, plus floating tags (`1.4`, `1`) for convenience.",
            "Workflow: `docker login`, `docker tag local repo/app:1.4.2`, `docker push`. Pull with `docker pull`.",
            "Registries: Docker Hub (has pull rate limits for anonymous and free users), GHCR, Amazon ECR, Google Artifact Registry, Azure ACR, self-hosted Harbor or `registry:2`."
          ],
          code: {
            src: `docker build -t app:dev .
docker tag app:dev ghcr.io/acme/app:1.4.2
docker tag app:dev ghcr.io/acme/app:sha-3f9c2e1
echo "$GHCR_TOKEN" | docker login ghcr.io -u acme --password-stdin
docker push ghcr.io/acme/app:1.4.2
docker push ghcr.io/acme/app:sha-3f9c2e1

# Find and use the immutable digest
docker buildx imagetools inspect ghcr.io/acme/app:1.4.2
docker pull ghcr.io/acme/app@sha256:<digest>

# In a Dockerfile, pin the base image
# FROM node:22-slim@sha256:<digest>`
          },
          tips: [
            "Do not deploy `:latest` to production. You cannot tell what is running, and rollbacks are guesswork.",
            "Many registries can enforce **tag immutability**, so a released tag can never be overwritten."
          ],
          qa: [
            ["What is the difference between a tag and a digest?", "A **tag** is a human-friendly, mutable pointer: `app:1.4` can point to a different image tomorrow. A **digest** is the SHA-256 of the image manifest, so it uniquely and permanently identifies the exact content. Use digests when you need guaranteed reproducibility."],
            ["Why is using `:latest` in production a bad idea?", "`latest` is just the default tag and moves whenever someone pushes. Two nodes can pull different images under the same name, you cannot see which version is running, rollbacks are unclear, and caches may keep an old one. Use **versioned or SHA tags**, ideally pinned by digest."],
            ["How would you design an image tagging strategy for CI/CD?", "Tag every build with the **git commit SHA** (immutable and traceable). On release, add a semantic version tag like `1.4.2` and move floating tags like `1.4` and `1`. Enable tag immutability in the registry, and deploy by SHA tag or digest so promotion between environments uses the exact same image."]
          ]
        }
      ]
    },
    {
      g: "Running containers",
      items: [
        {
          id: "lifecycle", t: "Container lifecycle & core commands", level: "basic",
          tldr: "Know docker run's main flags and how to exec, inspect, read logs, stop and clean up.",
          points: [
            "`docker run` = create + start. Key flags: `-d` (detached), `-it` (interactive TTY), `--name`, `-p host:container`, `-v`/`--mount`, `-e KEY=val`/`--env-file`, `--rm` (delete on exit), `--network`, `--restart`.",
            "`docker exec -it <c> sh` runs a new process in a **running** container. `docker attach` connects to the main process's stdio.",
            "`docker logs -f --tail 100 <c>` shows stdout/stderr. `docker inspect <c>` returns full JSON (IP, mounts, env, state, exit code).",
            "`docker stop` sends **SIGTERM**, waits (default 10 s, change with `-t`), then **SIGKILL**. `docker kill` sends SIGKILL right away (or `-s` another signal).",
            "`docker ps -a`, `docker start/restart`, `docker rm`, `docker cp`, `docker stats`, `docker top`, and `docker system prune` cover daily use."
          ],
          table: {
            title: "Exit codes worth remembering",
            head: ["Code", "Meaning", "Typical cause"],
            rows: [
              ["0", "Clean exit", "Process finished normally"],
              ["1", "App error", "Unhandled exception, bad config"],
              ["125", "Docker run failed", "Bad flag, daemon error"],
              ["126", "Cannot execute", "Permission denied, not executable"],
              ["127", "Command not found", "Wrong CMD path or missing binary"],
              ["137", "SIGKILL (128+9)", "OOM-killed or `docker kill` / stop timeout"],
              ["143", "SIGTERM (128+15)", "Graceful stop that exited on SIGTERM"]
            ]
          },
          code: {
            src: `docker run -d --name api -p 8080:3000 \\
  -e NODE_ENV=production --env-file .env \\
  -v api-data:/app/data --restart unless-stopped \\
  ghcr.io/acme/api:1.4.2

docker run --rm -it alpine:3.20 sh          # throwaway shell
docker exec -it api sh                      # shell in a running container
docker logs -f --tail 100 api
docker inspect -f '{{.State.Status}} {{.State.ExitCode}} {{.State.OOMKilled}}' api
docker stop -t 30 api                       # SIGTERM, wait 30 s, then SIGKILL
docker rm api`
          },
          tips: [
            "`-p 8080:3000` binds on all interfaces (`0.0.0.0`). Use `-p 127.0.0.1:8080:3000` to keep it local.",
            "`docker exec` only works while the container is running. For a crashed container, read `docker logs` and `docker inspect`, or start the image with a shell via `--entrypoint sh`."
          ],
          qa: [
            ["What is the difference between `docker stop` and `docker kill`?", "**docker stop** sends SIGTERM (or the image's STOPSIGNAL), waits for the grace period (10 s by default), then sends SIGKILL. The app can finish requests and close connections. **docker kill** sends SIGKILL immediately by default, so there is no cleanup."],
            ["What is the difference between `docker exec` and `docker attach`?", "**exec** starts a *new* process (like a shell) inside a running container, and exiting it does not stop the container. **attach** connects your terminal to the *main* process's stdin/stdout, so Ctrl-C may stop the container. Use exec for debugging."],
            ["A container exits right after `docker run -d`. How do you investigate?", "Check `docker ps -a` for the **exit code**, then `docker logs <c>`, then `docker inspect` for `State.Error` and `OOMKilled`. Common causes: the main process finished (a container lives only as long as PID 1), wrong CMD, missing env vars, or a crash. Reproduce interactively with `docker run -it --entrypoint sh image`."],
            ["What does `--rm` do?", "It **removes the container automatically** when it exits, including its anonymous volumes. Good for one-off tasks and tests, so stopped containers do not pile up."]
          ]
        },
        {
          id: "restart-resources", t: "Restart policies & resource limits", level: "mid",
          tldr: "Restart policies decide when Docker restarts a container; cgroup limits cap memory, CPU and PIDs so one container cannot starve the host.",
          points: [
            "Restart policies: `no` (default), `on-failure[:max-retries]` (non-zero exit only), `always`, `unless-stopped`.",
            "`always` restarts even after a manual stop once the **daemon restarts**. `unless-stopped` stays stopped if you stopped it yourself.",
            "Docker uses an increasing back-off delay between restarts, and a policy only applies after a container has run successfully for at least 10 seconds.",
            "`--memory 512m` sets a hard limit; above it the kernel **OOM-kills** the process (exit 137, `OOMKilled: true`). `--memory-swap` controls swap.",
            "`--cpus 1.5` caps CPU time (CFS quota). `--cpu-shares` is a relative weight used only under contention. `--pids-limit` stops fork bombs.",
            "Change limits on a running container with `docker update`. Watch usage with `docker stats`."
          ],
          table: {
            title: "Restart policies",
            head: ["Policy", "Restarts on crash?", "After manual stop + daemon restart?", "Use for"],
            rows: [
              ["`no`", "No", "No", "One-off jobs, dev"],
              ["`on-failure[:N]`", "Only if exit code ≠ 0", "No", "Batch jobs that may fail transiently"],
              ["`always`", "Yes", "Yes", "Services that must always run"],
              ["`unless-stopped`", "Yes", "No", "Services you sometimes stop on purpose"]
            ]
          },
          code: {
            src: `docker run -d --name worker \\
  --restart on-failure:5 \\
  --memory 512m --memory-swap 512m \\
  --cpus 1.5 --pids-limit 200 \\
  acme/worker:2.0

docker stats --no-stream worker
docker update --restart unless-stopped --memory 1g --memory-swap 1g worker
docker inspect -f '{{.RestartCount}} {{.State.OOMKilled}}' worker`
          },
          tips: [
            "Runtimes that are not cgroup-aware size themselves from host RAM/CPUs. Modern JVMs (10+) respect container limits; tune with `-XX:MaxRAMPercentage`. Node may need `--max-old-space-size`.",
            "Restart policies do not react to `unhealthy` status. Orchestrators (Kubernetes, Swarm) handle health-based restarts."
          ],
          qa: [
            ["What is the difference between `always` and `unless-stopped`?", "Both restart a crashed container and start it when the daemon starts. The difference is after a **manual stop**: with `always`, the container comes back when the Docker daemon restarts; with **unless-stopped**, it stays stopped until you start it yourself."],
            ["A container keeps exiting with code 137. What is happening?", "137 is 128 + 9, so the process got **SIGKILL**. Most often the kernel OOM-killed it for exceeding `--memory`; check `docker inspect` for `OOMKilled: true` and `docker stats`. It can also come from `docker kill` or a stop timeout. Fix the leak, raise the limit, or tune the runtime heap."],
            ["What happens if you do not set any resource limits?", "The container can use **all host memory and CPU**. A leak or busy loop in one container can starve others or trigger the host OOM killer, which might kill something important. Always set memory limits in production; the orchestrator also needs them for scheduling."]
          ]
        },
        {
          id: "storage", t: "Volumes, bind mounts & tmpfs", level: "basic",
          tldr: "Container layers are ephemeral; persist data in named volumes, share host files with bind mounts, and keep sensitive scratch data in tmpfs.",
          points: [
            "**Named volume** (`-v pgdata:/var/lib/postgresql/data`): created and managed by Docker under `/var/lib/docker/volumes`. Portable, backup-friendly, best for databases.",
            "**Bind mount** (`-v $(pwd):/app`): mounts an exact host path. Great for live-reload in development, but depends on host layout and permissions.",
            "**tmpfs** (`--tmpfs /tmp`): stored in memory only, gone when the container stops. Good for secrets and scratch files, and with `--read-only` root filesystems.",
            "`--mount type=...,source=...,target=...` is the explicit syntax. Unlike `-v`, it **errors** if a bind source path does not exist instead of creating a directory.",
            "An empty named volume is **pre-populated** with the image's files at that path the first time. A bind mount **hides** whatever the image had there.",
            "Volumes outlive containers. `docker rm -v` or `docker volume prune` removes them; `docker compose down -v` removes the project's volumes."
          ],
          table: {
            head: ["Type", "Lives in", "Managed by", "Best for"],
            rows: [
              ["Named volume", "Docker area on host", "Docker (`docker volume`)", "Databases, persistent app data"],
              ["Anonymous volume", "Docker area, random name", "Docker", "Throwaway data (`VOLUME`, `--rm` removes it)"],
              ["Bind mount", "Any host path you choose", "You", "Dev source code, config files"],
              ["tmpfs", "Host memory", "Kernel", "Secrets, caches, scratch space"]
            ]
          },
          code: {
            src: `docker volume create pgdata
docker run -d --name db -e POSTGRES_PASSWORD=secret \\
  --mount type=volume,source=pgdata,target=/var/lib/postgresql/data \\
  postgres:17

# Dev: live code via a bind mount (read-only)
docker run --rm -it -v "$(pwd)":/app:ro -w /app node:22-slim node index.js

# Scratch space in memory
docker run --rm --read-only --tmpfs /tmp:rw,size=64m alpine:3.20 sh -c 'echo hi > /tmp/x'

# Back up a volume to a tarball
docker run --rm -v pgdata:/data:ro -v "$(pwd)":/backup alpine:3.20 \\
  tar czf /backup/pgdata.tgz -C /data .`
          },
          tips: [
            "Bind-mounting over `/app` hides `node_modules` installed in the image. Add an extra anonymous volume for `/app/node_modules` in dev setups.",
            "On Docker Desktop (Mac/Windows), bind mounts cross the VM boundary and can be slow for huge trees; named volumes are faster."
          ],
          qa: [
            ["What is the difference between a volume and a bind mount?", "A **volume** is storage that Docker creates and manages in its own area; you refer to it by name, and it works the same on any host. A **bind mount** maps a specific host path into the container, so it depends on the host's directory layout and permissions. Use volumes for data, bind mounts for development and host config files."],
            ["How do you persist data for a database container?", "Mount a **named volume** at the database's data directory, for example `-v pgdata:/var/lib/postgresql/data`. The data survives container removal and upgrades. Back it up by mounting the volume into a helper container and archiving it, or with the database's own dump tools."],
            ["When would you use tmpfs?", "For data that must **never touch disk** or does not need to survive: secrets, session files, caches, or writable paths in a `--read-only` container. It is fast because it lives in RAM, but it uses memory and is lost when the container stops."]
          ]
        },
        {
          id: "networking", t: "Networking & port publishing", level: "mid",
          tldr: "Containers get their own network namespace; drivers decide how they connect, and user-defined bridges give built-in DNS by container name.",
          points: [
            "**bridge** (default): containers join the `docker0` bridge and get private IPs. NAT is used for outbound traffic; `-p` adds port forwarding for inbound.",
            "**User-defined bridge** (`docker network create appnet`): adds **automatic DNS** so containers reach each other by name, plus better isolation. The default bridge has no name resolution.",
            "**host**: shares the host's network stack. No NAT, no port mapping, best performance, no isolation. `-p` is ignored.",
            "**none**: only loopback. **overlay**: spans multiple Docker hosts (Swarm). **macvlan/ipvlan**: give a container its own address on the physical LAN.",
            "`-p 8080:80` maps host port 8080 to container port 80; `-p 127.0.0.1:8080:80` binds only to localhost; `-P` maps all `EXPOSE`d ports to random host ports.",
            "Container-to-container traffic on the same network uses the **container port** directly (`http://db:5432`), not the published host port."
          ],
          table: {
            title: "Network drivers",
            head: ["Driver", "Isolation", "Name DNS", "Typical use"],
            rows: [
              ["bridge (default)", "Yes", "No", "Quick single containers"],
              ["user-defined bridge", "Yes", "Yes (127.0.0.11)", "Multi-container apps on one host"],
              ["host", "None", "n/a", "Max network performance, many ports"],
              ["none", "Full (no network)", "n/a", "Batch jobs that must be offline"],
              ["overlay", "Yes", "Yes", "Swarm services across hosts"],
              ["macvlan / ipvlan", "Yes", "No", "Container needs a real LAN IP"]
            ]
          },
          code: {
            src: `docker network create appnet
docker run -d --name db  --network appnet -e POSTGRES_PASSWORD=secret postgres:17
docker run -d --name api --network appnet -p 8080:3000 \\
  -e DATABASE_URL=postgres://postgres:secret@db:5432/postgres acme/api:1.4.2

docker exec api getent hosts db           # resolved by Docker's embedded DNS
docker network inspect appnet
docker network connect othernet api       # a container can join several networks
docker port api                           # 3000/tcp -> 0.0.0.0:8080`
          },
          tips: [
            "Inside a container, `localhost` is the container itself, not the host. On Docker Desktop use `host.docker.internal` to reach the host.",
            "Published ports are opened with iptables rules that can bypass host firewalls like `ufw`. Bind to `127.0.0.1` when the port should stay private.",
            "An app listening on `127.0.0.1` inside the container cannot be reached through `-p`; it must listen on `0.0.0.0`."
          ],
          qa: [
            ["How do two containers talk to each other?", "Put them on the same **user-defined network** (or the same Compose project). Docker's embedded DNS resolves the container or service name, so the API connects to `db:5432`. Use the container's internal port; publishing with `-p` is only needed for access from outside Docker."],
            ["Why can't containers on the default bridge resolve each other by name?", "The default `bridge` network predates Docker's embedded DNS and only supports IPs (or the deprecated `--link`). **User-defined bridges** run the embedded DNS server at 127.0.0.11, so names work there. That is one reason to always create your own network."],
            ["What is the difference between bridge and host networking?", "With **bridge**, the container has its own network namespace, private IP and NAT, and you publish ports with `-p`. With **host**, it shares the host's network stack directly: no isolation, no port mapping, slightly better performance. Port conflicts with the host become possible."],
            ["I published `-p 8080:3000` but get “connection refused”. What do you check?", "Check the app listens on **0.0.0.0:3000**, not 127.0.0.1, inside the container. Verify with `docker port`, `docker logs`, and `docker exec <c> wget -qO- localhost:3000`. Also confirm the container is running, the ports are in the right order (host:container), and no firewall blocks the host port."]
          ],
          hood: {
            impl: "Each container gets a network namespace and a veth pair; one end is `eth0` inside, the other is plugged into a Linux bridge. iptables NAT rules handle `-p` and outbound traffic.",
            diagram: `            Host network namespace
┌────────────────────────────────────────────────────┐
│ eth0 (host NIC) 203.0.113.10                       │
│    ▲   iptables: DNAT :8080 ─► 172.18.0.3:3000     │
│    │             MASQUERADE outbound traffic       │
│ ┌──┴─────────────────────────────────────┐         │
│ │ br-appnet  (Linux bridge 172.18.0.1)   │         │
│ └──────┬─────────────────────┬───────────┘         │
│      vethA                 vethB                   │
└────────┼─────────────────────┼─────────────────────┘
   ┌─────┴──────────┐   ┌──────┴─────────┐
   │ eth0 .0.2      │   │ eth0 .0.3      │
   │ container: db  │   │ container: api │
   │ DNS 127.0.0.11 │   │ DNS 127.0.0.11 │
   └────────────────┘   └────────────────┘
api ─► "db" ─► embedded DNS ─► 172.18.0.2:5432`,
            points: [
              "The embedded DNS server answers container and service names and forwards other queries to the host's resolvers.",
              "`docker-proxy` (userland proxy) may also listen on published ports to handle cases like hairpin traffic from localhost."
            ]
          }
        }
      ]
    },
    {
      g: "Docker Compose",
      items: [
        {
          id: "compose", t: "Docker Compose", level: "mid",
          tldr: "Compose describes a multi-container app in one YAML file and runs it with `docker compose up`.",
          points: [
            "A `compose.yaml` defines **services** (containers), **networks** and **volumes**. Compose v2 is the `docker compose` plugin; the top-level `version:` key is obsolete.",
            "Every project gets a default network, so services reach each other by **service name**.",
            "`depends_on` controls **start order only**. To wait until a dependency is ready, add a `healthcheck` to it and use `condition: service_healthy` (or `service_completed_successfully` for one-off jobs like migrations).",
            "**`.env` vs `env_file`**: the `.env` file next to the Compose file is used for `${VAR}` interpolation in the YAML. `env_file:` and `environment:` set variables **inside the container**.",
            "**Profiles** mark optional services (`profiles: [debug]`); they start only with `--profile debug`. Override files (`compose.override.yaml`) are merged automatically for dev tweaks.",
            "Daily commands: `up -d --build`, `down` (`-v` also removes volumes), `ps`, `logs -f svc`, `exec svc sh`, `config` (prints the merged, resolved file), `watch` (sync code changes in dev)."
          ],
          code: {
            title: "compose.yaml: API + Postgres + optional admin UI",
            lang: "yaml",
            src: `services:
  api:
    build: .
    image: acme/api:dev
    ports:
      - "8080:3000"
    env_file: .env.api
    environment:
      DATABASE_URL: postgres://app:\${DB_PASSWORD}@db:5432/app
    depends_on:
      db:
        condition: service_healthy
      migrate:
        condition: service_completed_successfully
    restart: unless-stopped

  migrate:
    image: acme/api:dev
    command: ["npm", "run", "migrate"]
    environment:
      DATABASE_URL: postgres://app:\${DB_PASSWORD}@db:5432/app
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: \${DB_PASSWORD}
      POSTGRES_DB: app
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d app"]
      interval: 5s
      timeout: 3s
      retries: 10

  adminer:
    image: adminer
    ports:
      - "8081:8080"
    profiles: [debug]

volumes:
  pgdata:`
          },
          tips: [
            "Containers can still start before a dependency is truly ready without a healthcheck. Apps should also **retry connections**; services restart independently in production.",
            "Do not commit `.env` with real secrets. Compose also supports a top-level `secrets:` element that mounts files at `/run/secrets/<name>`."
          ],
          qa: [
            ["What is Docker Compose used for?", "**Compose** defines a multi-container application (services, networks, volumes, env, ports) in one YAML file and manages it as a unit with `docker compose up/down`. It is ideal for local development, CI integration tests and simple single-host deployments."],
            ["Does `depends_on` wait for the database to be ready?", "Not by default. Short-form **depends_on** only waits for the container to *start*. Add a `healthcheck` to the database and use `condition: service_healthy` so Compose waits until it reports healthy. The app should still retry connections, because readiness can change at runtime."],
            ["What is the difference between `.env` and `env_file` in Compose?", "The **.env** file in the project directory feeds **variable interpolation** in the Compose file itself (`${DB_PASSWORD}`). **env_file** (and `environment`) inject variables into the container's environment. They are separate mechanisms that are often confused."],
            ["How do you run some services only in certain situations?", "Use **profiles**. Services with `profiles: [debug]` are ignored by a plain `docker compose up` and start only with `--profile debug` (or `COMPOSE_PROFILES=debug`). Good for admin UIs, mock servers and tooling."],
            ["Compose vs Kubernetes: when do you use which?", "**Compose** runs containers on **one host** with a simple file: great for dev, tests and small deployments. **Kubernetes** orchestrates across many nodes with self-healing, rolling updates, autoscaling, service discovery and declarative desired state. Use Compose until you need multi-node scheduling and high availability."]
          ]
        }
      ]
    },
    {
      g: "Production & operations",
      items: [
        {
          id: "security", t: "Container security", level: "adv",
          tldr: "Reduce what an attacker gets: non-root user, minimal image, dropped capabilities, read-only filesystem, scanned images and real secrets handling.",
          points: [
            "Run as **non-root**: create a user and set `USER app` (or a numeric UID). Root in a container is root on the host if it escapes and user namespaces are not used.",
            "**Drop capabilities**: `--cap-drop ALL --cap-add NET_BIND_SERVICE`. Avoid `--privileged`; it disables almost all isolation.",
            "**Read-only root filesystem**: `--read-only` plus `--tmpfs /tmp` for writable scratch. Add `--security-opt no-new-privileges` to block setuid escalation.",
            "**Secrets**: never in `ENV`, `ARG` or image layers. Use BuildKit secret mounts at build time and Compose/Swarm secrets, Kubernetes secrets or a vault at runtime.",
            "**Scan images** for CVEs (Docker Scout, Trivy, Grype), use minimal or distroless bases, pin by digest, rebuild often for patches, and sign images (Cosign, Notation).",
            "**Rootless mode** runs dockerd itself without root. **User namespace remapping** (`userns-remap`) maps container root to an unprivileged host UID. Seccomp and AppArmor/SELinux profiles are on by default."
          ],
          table: {
            title: "Dangerous flags and safer alternatives",
            head: ["Risky", "Why", "Safer"],
            rows: [
              ["`--privileged`", "All capabilities, all devices, no seccomp", "Add only the needed `--cap-add` / `--device`"],
              ["`-v /var/run/docker.sock:...`", "Full control of the host's Docker = root", "Rootless builders, a socket proxy with limited API"],
              ["Running as root", "Escape gives host root", "`USER 10001`, rootless mode, userns-remap"],
              ["`--network host`", "No network isolation", "User-defined bridge + `-p`"],
              ["Secrets in `ENV`/`ARG`", "Visible in `inspect` and `history`", "Secret mounts, `/run/secrets`, vault"]
            ]
          },
          code: [
            {
              title: "Non-root Dockerfile",
              lang: "text",
              src: `FROM python:3.13-slim
RUN groupadd --system app && useradd --system --gid app --no-create-home app
WORKDIR /app
COPY --chown=app:app requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=app:app . .
USER app
CMD ["gunicorn", "-b", "0.0.0.0:8000", "app:app"]`
            },
            {
              title: "Hardened run and image scan",
              src: `docker run -d --name api \\
  --read-only --tmpfs /tmp \\
  --cap-drop ALL --cap-add NET_BIND_SERVICE \\
  --security-opt no-new-privileges \\
  --user 10001:10001 --pids-limit 200 --memory 512m \\
  acme/api:1.4.2

docker scout cves acme/api:1.4.2           # Docker Scout
trivy image --severity HIGH,CRITICAL acme/api:1.4.2`
            }
          ],
          tips: [
            "Non-root users cannot bind ports below 1024 by default. Listen on 8080 and publish `-p 80:8080`, or add `NET_BIND_SERVICE`.",
            "Files copied without `--chown` belong to root. The app user can read but not write them, which is usually what you want for code."
          ],
          qa: [
            ["How do you secure a Docker container?", "Layer the defences: a **minimal, scanned base image** pinned by digest; a **non-root USER**; drop all capabilities and add back only what is needed; `--read-only` root fs with tmpfs for scratch; `no-new-privileges`; resource limits; no `--privileged` and no Docker socket mounts; secrets from a secret store, not ENV. On the host, keep the kernel patched and consider rootless mode or user namespaces."],
            ["Why is running as root inside a container dangerous if it is isolated?", "Without user namespaces, **UID 0 in the container is UID 0 on the host**. Isolation relies on the shared kernel, so any kernel bug, misconfiguration (privileged mode, sensitive bind mounts, Docker socket) or runtime CVE can turn an app compromise into host root. A non-root user limits the damage."],
            ["Why is mounting `/var/run/docker.sock` risky?", "Anyone who can talk to the Docker socket can start a **privileged container that mounts the host's root filesystem**. That is effectively root on the host. CI agents and dashboards that need it should use a restricted socket proxy, rootless Docker, or daemonless builders like BuildKit rootless or Kaniko."],
            ["What is rootless Docker?", "**Rootless mode** runs the Docker daemon and containers as a normal user inside a user namespace. Even a full escape only gains that user's privileges. Limits: some networking and storage features differ, and binding ports below 1024 needs extra setup."]
          ]
        },
        {
          id: "pid1-signals", t: "PID 1, signals & graceful shutdown", level: "adv",
          tldr: "The container's main process is PID 1: it must handle SIGTERM itself and reap zombie children, or you need an init like tini.",
          points: [
            "The Linux kernel gives **PID 1 no default signal handlers**. If your app does not install a SIGTERM handler, SIGTERM is ignored and Docker falls back to SIGKILL after the timeout.",
            "PID 1 must also **reap zombies**: orphaned child processes get re-parented to it, and if it never calls `wait()` they pile up as zombies.",
            "**Shell form** or a wrapper script without `exec` makes `sh` PID 1. The shell typically does not forward signals to your app.",
            "**tini** (or `docker run --init`, which injects Docker's bundled tini) is a tiny init that forwards signals to the child and reaps zombies.",
            "Graceful shutdown: on SIGTERM stop accepting new work, finish in-flight requests, close DB connections, then exit 0 within the grace period (`docker stop -t`, Compose `stop_grace_period`, Kubernetes `terminationGracePeriodSeconds`).",
            "`STOPSIGNAL` changes the signal used by `docker stop` (for example `SIGQUIT` for nginx's graceful shutdown)."
          ],
          code: [
            {
              title: "Use tini as PID 1",
              lang: "text",
              src: `FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends tini \\
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
USER node
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.js"]

# or, without changing the image:
# docker run --init acme/app`
            },
            {
              title: "App-side graceful shutdown (Node.js)",
              lang: "js",
              src: `const server = require('http').createServer(handler).listen(3000);

process.on('SIGTERM', () => {
  console.log('SIGTERM received, draining');
  server.close(async () => {        // stop accepting, wait for in-flight
    await db.end();                  // close pools, flush queues
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 25_000).unref();  // safety net
});`
            }
          ],
          tips: [
            "`npm start` as CMD adds an extra npm process that may not forward signals well. Prefer `CMD [\"node\", \"server.js\"]`.",
            "Keep your app's shutdown timeout **shorter** than the container's grace period, or it will be SIGKILLed mid-cleanup."
          ],
          qa: [
            ["Why is PID 1 special in a container?", "PID 1 is the init process of the PID namespace. The kernel does not apply default signal actions to it, so **SIGTERM does nothing unless it has a handler**, and it inherits orphaned processes that it must reap. Normal apps are not written to be init, so they may ignore stop signals and leak zombies."],
            ["What is tini and when do you need it?", "**tini** is a minimal init process. It runs as PID 1, starts your app as its child, forwards signals to it and reaps zombie processes. Use it (or `docker run --init` / Compose `init: true`) when your app spawns child processes or does not handle signals well as PID 1."],
            ["How do you make a containerised service shut down gracefully?", "Run the app with **exec form** (or `exec` in the entrypoint script) so it receives SIGTERM. Handle SIGTERM: stop taking new requests, finish in-flight work, close connections, exit. Make sure this finishes within the grace period, and raise `stop_grace_period` or `-t` if needed. In Kubernetes, also fail readiness first so traffic is drained."]
          ],
          hood: {
            impl: "`docker stop` asks containerd to signal the container's PID 1; whether the app ever sees it depends on what PID 1 is.",
            diagram: `docker stop ──SIGTERM──► PID 1 inside the container

Shell form:  CMD node server.js
  PID 1 /bin/sh -c "node server.js"   ✗ does not forward SIGTERM
    └─ PID 7 node                     never told to stop
  ...10 s later ──SIGKILL──► everything dies (exit 137)

Exec form + tini: ENTRYPOINT ["tini","--"] CMD ["node","server.js"]
  PID 1 tini                          ✓ forwards SIGTERM, reaps zombies
    └─ PID 7 node                     ✓ runs its SIGTERM handler
  exits 0 within the grace period`,
            points: [
              "Inside a PID namespace the kernel only delivers signals to PID 1 if it has installed a handler for them; SIGKILL from outside is the exception.",
              "When PID 1 exits, the kernel kills every other process in that namespace, which is why the container stops.",
              "Some shells exec a single simple command directly (so the app may end up as PID 1 anyway), but you cannot rely on it: `&&` chains, pipes or traps keep the shell in front. Use exec form explicitly."
            ]
          }
        },
        {
          id: "logging-debugging", t: "Logging drivers & debugging containers", level: "adv",
          tldr: "Log to stdout/stderr and let a logging driver ship it; debug with logs, inspect, exec, events, stats and sidecar debug containers.",
          points: [
            "Apps should write logs to **stdout/stderr**, not files. Docker captures them and passes them to the configured **logging driver**.",
            "Default driver is `json-file`, which **does not rotate by default**. Set `max-size` and `max-file` (per container or in `daemon.json`), or use the `local` driver, which rotates and compresses.",
            "Other drivers: `journald`, `syslog`, `fluentd`, `gelf`, `awslogs`, `gcplogs`, `splunk`, `none`. Newer engines keep a local cache so `docker logs` still works with remote drivers.",
            "Debug toolkit: `docker logs`, `docker inspect`, `docker exec`, `docker events` (daemon event stream), `docker stats`, `docker top`, `docker diff`, `docker cp`.",
            "For minimal images with no shell, attach a **debug container** that shares the target's namespaces: `--network container:<name>` and `--pid container:<name>` with a toolbox image like `nicolaka/netshoot` or busybox."
          ],
          table: {
            title: "Symptom → first check",
            head: ["Symptom", "First check", "Likely cause"],
            rows: [
              ["Exits immediately", "`docker ps -a`, `docker logs`", "Main process ended, wrong CMD, missing env"],
              ["Exit 137", "`inspect` → `OOMKilled`", "Memory limit hit or killed"],
              ["Restart loop", "`inspect` → `RestartCount`, logs", "Crash on start, failing dependency"],
              ["Cannot reach service", "`docker port`, listen address", "App bound to 127.0.0.1, wrong port order"],
              ["Disk full on host", "`docker system df`", "Unrotated json-file logs, old images, build cache"],
              ["Works locally, not in prod", "`--platform`, env, volumes", "Arch mismatch, config differences"]
            ]
          },
          code: [
            {
              title: "Log rotation in /etc/docker/daemon.json",
              lang: "json",
              src: `{
  "log-driver": "local",
  "log-opts": { "max-size": "10m", "max-file": "3" }
}`
            },
            {
              title: "Debugging a distroless container",
              src: `docker logs --since 10m --timestamps api
docker inspect -f '{{json .State}}' api
docker events --filter container=api --since 30m

# No shell in the image? Borrow namespaces from a toolbox container
docker run --rm -it --network container:api --pid container:api \\
  nicolaka/netshoot
#   ss -lntp        (what is listening)
#   ps aux          (processes of the api container)
#   curl -v localhost:3000/health

# Inspect the filesystem of a stopped container
docker cp api:/app/config.yaml ./config.yaml
docker diff api`
            }
          ],
          tips: [
            "Unrotated `json-file` logs are a classic cause of full disks on Docker hosts. Configure rotation from day one.",
            "Image `ENTRYPOINT` can block a debug shell; override it with `docker run --rm -it --entrypoint sh image`."
          ],
          qa: [
            ["How does logging work in Docker?", "The container's **stdout and stderr** are captured by the daemon and sent to a **logging driver**. The default `json-file` driver writes JSON lines on the host that `docker logs` reads. Other drivers send logs to journald, syslog, Fluentd, CloudWatch and so on. Apps should log to stdout, and you must configure rotation."],
            ["How do you debug a container that has no shell (distroless)?", "Run a **debug container that joins its namespaces**: `docker run -it --network container:app --pid container:app nicolaka/netshoot`. You then see its processes and network with full tools. Also use `docker logs`, `inspect`, `cp` and `diff`, or use the distroless `:debug` tag in non-production. Kubernetes has the same idea with `kubectl debug` ephemeral containers."],
            ["The Docker host's disk filled up. What do you look at?", "Run `docker system df` to split usage between images, containers, volumes and build cache. Common culprits: **unrotated json-file logs** under `/var/lib/docker/containers`, dangling images, old build cache and orphaned volumes. Fix with log rotation and scheduled `docker system prune` / `builder prune`, being careful with volumes."]
          ]
        },
        {
          id: "podman-best-practices", t: "Docker vs Podman & best-practices checklist", level: "mid",
          tldr: "Podman is a daemonless, rootless-first, Docker-compatible engine; the checklist sums up how to build and run images well with either.",
          points: [
            "**Podman** has no central daemon: each container is a child of `conmon` launched by the CLI. It is **rootless by default** and uses the same OCI images and registries.",
            "Its CLI mirrors Docker's (`alias docker=podman` mostly works). It adds **pods** (shared network namespace like Kubernetes), `podman kube generate/play`, and systemd integration via **Quadlet** files.",
            "Builds use **Buildah** under the hood; Podman reads `Containerfile` or `Dockerfile`. `podman compose` or `podman-compose` handles Compose files.",
            "Docker's strengths: Docker Desktop, BuildKit/buildx, Compose and the largest ecosystem. Podman's: no root daemon, systemd-native, Red Hat default.",
            "Checklist: small pinned base, multi-stage, `.dockerignore`, deps before source, one process per container, non-root, exec-form CMD, healthcheck, logs to stdout, config via env, no secrets in image, resource limits, scanned and versioned images."
          ],
          table: {
            title: "Docker vs Podman",
            head: ["Aspect", "Docker", "Podman"],
            rows: [
              ["Architecture", "Client + long-running dockerd", "Daemonless (fork/exec + conmon)"],
              ["Root", "Root daemon by default; rootless mode optional", "Rootless by default"],
              ["Images", "OCI / Docker images", "Same OCI images and registries"],
              ["Build", "BuildKit / buildx", "Buildah"],
              ["Multi-container", "Docker Compose", "Pods, podman compose, Quadlet"],
              ["Service management", "Restart policies, dockerd", "systemd units via Quadlet"],
              ["Kubernetes YAML", "No native support", "`podman kube generate` / `play`"]
            ]
          },
          tips: [
            "“One process per container” means one **concern**. Helper child processes are fine; running app, cron and DB in one container is not.",
            "Configuration should come from the environment or mounted files so the **same image** moves from dev to staging to prod (12-factor)."
          ],
          qa: [
            ["What is the difference between Docker and Podman?", "**Podman** is daemonless: the CLI starts containers directly (with conmon as a monitor), so there is no root-owned daemon to attack, and it runs rootless by default. Docker uses a client-server model with dockerd. Both use OCI images and a similar CLI, and Podman adds pods and systemd integration via Quadlet."],
            ["What are your Docker best practices for a production image?", "Use a **small, pinned base** and **multi-stage builds**; a tight `.dockerignore`; order layers so dependencies cache; one concern per container; a **non-root** USER; exec-form CMD with proper signal handling; a HEALTHCHECK; logs to stdout; config through env; no secrets in layers; immutable version tags; regular rebuilds and **vulnerability scanning**; and resource limits at runtime."],
            ["Why “one process per container”?", "Each container should do **one job** so it can be scaled, updated, restarted and monitored on its own, and so logs and signals map to one app. Running several services under a supervisor hides failures from Docker and the orchestrator. Sidecars or Compose services are the better way to combine them."]
          ]
        }
      ]
    }
  ]
});
