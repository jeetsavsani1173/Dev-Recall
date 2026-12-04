/* PrepStack — catalog: the single source of truth for modules and topics.
   A topic becomes clickable when `ready: true`; its page lives at <module>/<id>.html
   and its content at data/<module>/<id>.js. */
window.DR_CATALOG = {
  site: {
    name: 'PrepStack',
    tagline: 'Revise any tech topic in minutes before your interview',
    repo: 'https://github.com/jeetsavsani1173/PrepStack',
    url: 'https://jeetsavsani1173.github.io/PrepStack/',
    author: 'Jeet Savsani'
  },
  modules: [
    {
      id: 'frontend', name: 'Frontend', icon: '🎨', color: '#2563eb',
      blurb: 'The browser side: HTML, CSS, JavaScript, TypeScript, the big frameworks, performance and security.',
      topics: [
        { id: 'html-accessibility', name: 'HTML & Accessibility', mono: 'HTML', bg: '#fde7dc', ink: '#c2410c', ready: true, desc: 'Semantic tags, forms, SEO basics, ARIA, keyboard & screen-reader support.' },
        { id: 'css-responsive', name: 'CSS & Responsive Design', mono: 'CSS', bg: '#dfeafe', ink: '#1d4ed8', ready: true, desc: 'Box model, specificity, Flexbox vs Grid, positioning, units, media queries, Tailwind.' },
        { id: 'javascript', name: 'JavaScript', mono: 'JS', bg: '#fdf6c3', ink: '#7a5d00', ready: true, desc: 'Closures, this, prototypes, event loop, promises, async/await, polyfills and output puzzles.' },
        { id: 'typescript', name: 'TypeScript', mono: 'TS', bg: '#dbe8fb', ink: '#2f74c0', ready: true, desc: 'Types vs interfaces, generics, narrowing, utility, mapped & conditional types.' },
        { id: 'react', name: 'React', mono: 'Re', bg: '#dcf6fd', ink: '#0e7490', ready: true, desc: 'Hooks, rendering & reconciliation, state, performance, patterns and React 19.' },
        { id: 'nextjs', name: 'Next.js', mono: 'Nx', bg: '#e7e8ec', ink: '#111827', ready: true, desc: 'App Router, Server Components, SSR/SSG/ISR, caching, Server Actions, middleware.' },
        { id: 'angular', name: 'Angular', mono: 'Ng', bg: '#fde2e4', ink: '#c3002f', ready: true, desc: 'Components, DI, RxJS, change detection, signals, routing and forms.' },
        { id: 'vue', name: 'Vue.js', mono: 'Vue', bg: '#dcf5ea', ink: '#2c8a5d', ready: true, desc: 'Reactivity, Composition API, directives, computed vs watch, Pinia, Nuxt basics.' },
        { id: 'state-management', name: 'State Management', mono: 'St', bg: '#efe5fd', ink: '#6d28d9', ready: true, desc: 'Redux Toolkit, Zustand, Context, TanStack Query — server vs client state.' },
        { id: 'browser-performance', name: 'Browser & Web Performance', mono: 'Perf', bg: '#e0f2f1', ink: '#0f766e', ready: true, desc: 'Critical rendering path, reflow/repaint, Core Web Vitals, caching, lazy loading.' },
        { id: 'web-security', name: 'Web Security', mono: 'Sec', bg: '#ffe4e6', ink: '#be123c', ready: true, desc: 'XSS, CSRF, CORS, CSP, clickjacking, cookies flags and secure auth storage.' },
        { id: 'testing-tooling', name: 'Frontend Testing & Tooling', mono: 'Test', bg: '#f1f5d8', ink: '#4d7c0f', ready: true, desc: 'Jest/Vitest, Testing Library, Playwright, bundlers (Vite, Webpack), Babel, npm.' }
      ]
    },
    {
      id: 'backend', name: 'Backend', icon: '⚙️', color: '#047857',
      blurb: 'Server-side stacks — Java & Spring, Python, Node.js, Go, .NET — plus APIs, auth and messaging.',
      topics: [
        { id: 'backend-fundamentals', name: 'Backend & HTTP Fundamentals', mono: 'HTTP', bg: '#e0f2fe', ink: '#0369a1', ready: true, desc: 'HTTP methods, status codes, headers, idempotency, statelessness, caching.' },
        { id: 'api-design', name: 'API Design: REST, GraphQL, gRPC', mono: 'API', bg: '#ede9fe', ink: '#6d28d9', ready: true, desc: 'REST best practices, versioning, pagination, GraphQL, gRPC, WebSockets.' },
        { id: 'auth', name: 'Authentication & Authorization', mono: 'Auth', bg: '#fef3c7', ink: '#a16207', ready: true, desc: 'Sessions vs JWT, OAuth 2.0, OIDC, SSO, RBAC/ABAC, password storage.' },
        { id: 'java', name: 'Core Java', mono: 'Java', bg: '#fdebd8', ink: '#c2410c', ready: true, desc: 'OOP, JVM & memory, String, collections internals, Java 8–21 features, exceptions.' },
        { id: 'java-concurrency', name: 'Java Multithreading', mono: 'Thr', bg: '#fde7dc', ink: '#9a3412', ready: true, desc: 'Threads, executors, synchronized, volatile, locks, CompletableFuture, virtual threads.' },
        { id: 'spring-boot', name: 'Spring Boot', mono: 'Sp', bg: '#e1f5d9', ink: '#3f8f1f', ready: true, desc: 'IoC/DI, beans, auto-configuration, REST, validation, Security, testing, Actuator.' },
        { id: 'jpa-hibernate', name: 'Spring Data JPA & Hibernate', mono: 'JPA', bg: '#e6f0dc', ink: '#56751f', ready: true, desc: 'Entities, relationships, N+1, lazy vs eager, @Transactional, caching levels.' },
        { id: 'python', name: 'Python', mono: 'Py', bg: '#dfeafe', ink: '#2b5b84', ready: true, desc: 'Data model, mutability, decorators, generators, OOP & MRO, GIL, asyncio.' },
        { id: 'fastapi', name: 'FastAPI', mono: 'Fa', bg: '#d9f5ef', ink: '#047a6b', ready: true, desc: 'Path/query/body params, Pydantic, dependency injection, async, OpenAPI, auth.' },
        { id: 'flask', name: 'Flask', mono: 'Fl', bg: '#e7e8ec', ink: '#1f2937', ready: true, desc: 'Routes, blueprints, app & request context, extensions, WSGI deployment.' },
        { id: 'django', name: 'Django & DRF', mono: 'Dj', bg: '#dcefe5', ink: '#0c4b33', ready: true, desc: 'MTV, ORM & querysets, migrations, middleware, signals, Django REST Framework.' },
        { id: 'nodejs', name: 'Node.js', mono: 'Node', bg: '#e1f5d9', ink: '#3c873a', ready: true, desc: 'V8 + libuv, event loop phases, streams, buffers, modules, cluster & workers.' },
        { id: 'express', name: 'Express.js', mono: 'Ex', bg: '#e7e8ec', ink: '#111827', ready: true, desc: 'Middleware chain, routing, error handling, security, validation, testing.' },
        { id: 'nestjs', name: 'NestJS', mono: 'Ns', bg: '#fde2e4', ink: '#d0234e', ready: true, desc: 'Modules, providers & DI, controllers, pipes, guards, interceptors.' },
        { id: 'go', name: 'Go', mono: 'Go', bg: '#d9f3fb', ink: '#00798c', ready: true, desc: 'Types, slices & maps, interfaces, goroutines, channels, select, context, errors.' },
        { id: 'dotnet', name: 'C# & ASP.NET Core', mono: 'C#', bg: '#ece4fb', ink: '#5b2c9f', ready: true, desc: 'CLR, value vs reference types, LINQ, async/await, DI, middleware, EF Core.' },
        { id: 'messaging', name: 'Kafka & Message Queues', mono: 'MQ', bg: '#e7e8ec', ink: '#231f20', ready: true, desc: 'Queues vs streams, Kafka partitions & consumer groups, RabbitMQ, delivery guarantees.' }
      ]
    },
    {
      id: 'databases', name: 'Databases', icon: '🗄️', color: '#c2410c',
      blurb: 'SQL to NoSQL: query writing, design, indexing, transactions, and scaling the data layer.',
      topics: [
        { id: 'sql', name: 'SQL Queries', mono: 'SQL', bg: '#fdebd8', ink: '#c2410c', ready: true, desc: 'Joins, GROUP BY/HAVING, subqueries, CTEs, window functions, classic questions.' },
        { id: 'db-design', name: 'Database Design & Normalization', mono: 'ER', bg: '#fef3c7', ink: '#a16207', ready: true, desc: 'Keys, ER modelling, 1NF→BCNF, denormalization, schema trade-offs.' },
        { id: 'indexing', name: 'Indexing & Query Optimization', mono: 'Idx', bg: '#e0f2fe', ink: '#0369a1', ready: true, desc: 'B-tree vs hash, composite & covering indexes, EXPLAIN, slow-query fixes.' },
        { id: 'transactions', name: 'Transactions & Isolation', mono: 'Tx', bg: '#ede9fe', ink: '#6d28d9', ready: true, desc: 'ACID, isolation levels & anomalies, locking, MVCC, deadlocks.' },
        { id: 'postgresql', name: 'PostgreSQL', mono: 'PG', bg: '#dfe8f5', ink: '#336791', ready: true, desc: 'MVCC & VACUUM, JSONB, index types, CTEs, partitioning, extensions.' },
        { id: 'mysql', name: 'MySQL', mono: 'My', bg: '#dceff5', ink: '#00618a', ready: true, desc: 'InnoDB internals, clustered index, replication, storage engines, tuning.' },
        { id: 'mongodb', name: 'MongoDB', mono: 'Mo', bg: '#dcf5e3', ink: '#13703a', ready: true, desc: 'Document model, embed vs reference, aggregation pipeline, indexes, sharding.' },
        { id: 'redis', name: 'Redis & Caching', mono: 'Rd', bg: '#fde2e0', ink: '#c0281c', ready: true, desc: 'Data structures, TTL & eviction, persistence, caching patterns, locks.' },
        { id: 'cassandra-dynamodb', name: 'Cassandra & DynamoDB', mono: 'KV', bg: '#e0f0fb', ink: '#1b6aa5', ready: true, desc: 'Wide-column & key-value design, partition keys, consistency tuning.' },
        { id: 'elasticsearch', name: 'Elasticsearch', mono: 'ES', bg: '#fdf3d0', ink: '#8a6200', ready: true, desc: 'Inverted index, analyzers, mappings, relevance scoring, shards & replicas.' },
        { id: 'scaling-databases', name: 'Scaling Databases', mono: 'Scl', bg: '#e5e7eb', ink: '#374151', ready: true, desc: 'Replication, read replicas, partitioning, sharding, CAP & PACELC.' }
      ]
    },
    {
      id: 'ai', name: 'AI', icon: '🤖', color: '#9333ea',
      blurb: 'From ML basics to LLMs: transformers, prompting, RAG, agents, MCP, fine-tuning and LLMOps.',
      topics: [
        { id: 'python-data', name: 'Python for Data (NumPy, Pandas)', mono: 'NP', bg: '#dfeafe', ink: '#1e4f8a', ready: true, desc: 'Arrays & broadcasting, vectorisation, DataFrames, groupby, joins, cleaning.' },
        { id: 'ml-fundamentals', name: 'ML Fundamentals', mono: 'ML', bg: '#f5ebff', ink: '#7e22ce', ready: true, desc: 'Supervised vs unsupervised, bias-variance, metrics, core algorithms.' },
        { id: 'deep-learning', name: 'Deep Learning', mono: 'DL', bg: '#ede9fe', ink: '#5b21b6', ready: true, desc: 'Neural nets, backprop, activations, optimisers, CNNs, RNNs, regularisation.' },
        { id: 'nlp-transformers', name: 'NLP & Transformers', mono: 'NLP', bg: '#fce7f3', ink: '#a21caf', ready: true, desc: 'Tokenisation, embeddings, attention, encoder vs decoder, BERT vs GPT.' },
        { id: 'llm-fundamentals', name: 'LLM Fundamentals', mono: 'LLM', bg: '#f3e8ff', ink: '#7e22ce', ready: true, desc: 'Tokens, context window, sampling, pre-training, RLHF, hallucinations, cost.' },
        { id: 'prompt-engineering', name: 'Prompt Engineering', mono: 'Pr', bg: '#fef3c7', ink: '#a16207', ready: true, desc: 'Zero/few-shot, chain-of-thought, structured output, prompt injection.' },
        { id: 'rag', name: 'RAG & Vector Databases', mono: 'RAG', bg: '#dcf5ea', ink: '#047857', ready: true, desc: 'Chunking, embeddings, similarity search, HNSW, hybrid search, re-ranking.' },
        { id: 'ai-agents', name: 'AI Agents & Tool Calling', mono: 'Ag', bg: '#e0f2fe', ink: '#0369a1', ready: true, desc: 'Agent loop, function calling, ReAct, planning, memory, multi-agent.' },
        { id: 'mcp', name: 'Model Context Protocol', mono: 'MCP', bg: '#e7e8ec', ink: '#111827', ready: true, desc: 'Hosts, clients & servers, tools/resources/prompts, transports, security.' },
        { id: 'langchain', name: 'LangChain & LangGraph', mono: 'LC', bg: '#dcf5ef', ink: '#1c6e5a', ready: true, desc: 'Chains, LCEL, retrievers, memory, graphs, state & checkpoints.' },
        { id: 'fine-tuning', name: 'Fine-tuning LLMs', mono: 'FT', bg: '#fde2e4', ink: '#be123c', ready: true, desc: 'When to fine-tune, LoRA/QLoRA, PEFT, SFT, RLHF vs DPO, datasets.' },
        { id: 'llmops', name: 'LLMOps & Evaluation', mono: 'Ops', bg: '#e5e7eb', ink: '#374151', ready: true, desc: 'Evals, guardrails, observability, latency & cost, caching, safety.' }
      ]
    },
    {
      id: 'devops', name: 'DevOps & Cloud', icon: '☁️', color: '#0e7490',
      blurb: 'Ship and run software: Git, Linux, containers, Kubernetes, CI/CD, AWS and observability.',
      topics: [
        { id: 'git', name: 'Git', mono: 'Git', bg: '#fde4dc', ink: '#c2361b', ready: true, desc: 'Commits & refs, branching, merge vs rebase, reset vs revert, workflows.' },
        { id: 'linux', name: 'Linux & Shell', mono: '$_', bg: '#e7e8ec', ink: '#111827', ready: true, desc: 'Filesystem, permissions, processes, pipes, grep/sed/awk, networking commands.' },
        { id: 'docker', name: 'Docker', mono: 'Dk', bg: '#dbeefe', ink: '#1d63ed', ready: true, desc: 'Images vs containers, layers, Dockerfile best practices, volumes, networks, Compose.' },
        { id: 'kubernetes', name: 'Kubernetes', mono: 'K8s', bg: '#dfe7fb', ink: '#326ce5', ready: true, desc: 'Pods, Deployments, Services, Ingress, ConfigMaps, scaling, probes.' },
        { id: 'ci-cd', name: 'CI/CD', mono: 'CI', bg: '#e0f2f1', ink: '#0f766e', ready: true, desc: 'Pipelines, GitHub Actions, Jenkins, deployment strategies, rollbacks.' },
        { id: 'aws', name: 'AWS Core Services', mono: 'AWS', bg: '#fdf0d8', ink: '#b45309', ready: true, desc: 'EC2, S3, VPC, IAM, RDS, Lambda, SQS/SNS, CloudFront, well-architected.' },
        { id: 'observability', name: 'Observability', mono: 'Obs', bg: '#ede9fe', ink: '#6d28d9', ready: true, desc: 'Logs, metrics, traces, SLIs/SLOs, Prometheus, Grafana, OpenTelemetry.' }
      ]
    },
    {
      id: 'cs', name: 'CS Fundamentals', icon: '🧠', color: '#be185d',
      blurb: 'The theory interviewers love to probe: OOP, operating systems and computer networks.',
      topics: [
        { id: 'oop', name: 'OOP & SOLID', mono: 'OOP', bg: '#fde8f1', ink: '#be185d', ready: true, desc: 'Four pillars, composition vs inheritance, SOLID, common design patterns.' },
        { id: 'operating-systems', name: 'Operating Systems', mono: 'OS', bg: '#e0f2fe', ink: '#0369a1', ready: true, desc: 'Processes vs threads, scheduling, sync, deadlocks, memory, paging.' },
        { id: 'computer-networks', name: 'Computer Networks', mono: 'Net', bg: '#dcf5ea', ink: '#047857', ready: true, desc: 'OSI/TCP-IP, TCP vs UDP, DNS, HTTP/HTTPS & TLS, what happens on a URL.' }
      ]
    }
  ]
};
