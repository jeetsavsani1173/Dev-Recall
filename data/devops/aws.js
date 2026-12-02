/* Dev Recall — AWS Core Services interview cheat sheet.
   Sources consulted: AWS documentation (IAM policy evaluation logic, EC2, VPC, S3, Lambda quotas,
   API Gateway quotas, SQS quotas, Route 53 routing policies, KMS, Well-Architected Framework,
   "Disaster Recovery of Workloads on AWS" whitepaper), roadmap.sh, GeeksforGeeks and InterviewBit
   AWS question lists. Written in our own words. Every snippet with `out`
   is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "aws",
  module: "devops",
  title: "AWS Core Services",
  sub: "IAM, EC2, VPC, S3, databases, serverless, messaging, HA/DR and design",
  lang: "json",
  intro: "AWS interviews test whether you can **pick the right service and explain the trade-off**: IAM and how a request is allowed or denied, EC2 vs Lambda vs containers, VPC networking, S3 storage classes, RDS vs Aurora vs DynamoDB, SQS vs SNS vs EventBridge vs Kinesis, and how you would make a system highly available and cheap. Senior rounds end with a design question. Read the 15-minute revision first, then use **Quiz** mode and answer out loud, naming services and the reason for each choice.",
  quick: [
    "**Shared responsibility**: AWS secures *the cloud* (hardware, facilities, hypervisor, managed-service internals). You secure what you put *in* it (data, IAM, OS patches on EC2, security groups, encryption choices).",
    "Region = separate geographic area with multiple **AZs** (one or more isolated data centres each, low-latency links). Spread across ≥2 AZs for HA; use multiple Regions for DR or latency.",
    "IAM evaluation: **explicit Deny always wins**, then an Allow is needed (no Allow = implicit deny). SCPs and permissions boundaries only **limit**; they never grant.",
    "Prefer **roles** (temporary STS credentials) over IAM users with access keys. Humans sign in through **IAM Identity Center**; workloads use instance profiles, task roles or Lambda execution roles.",
    "Security group = **stateful**, allow-only, attached to an ENI. NACL = **stateless**, allow + deny, numbered rules, attached to a subnet; remember ephemeral return ports.",
    "Public subnet = its route table sends `0.0.0.0/0` to an **Internet Gateway**. Private subnets reach out via a **NAT gateway** (one per AZ for HA). AWS reserves **5 IPs** per subnet.",
    "Peering is 1:1 and **non-transitive**. **Transit Gateway** is a hub for many VPCs and on-prem. **Gateway endpoints** (S3, DynamoDB) are free; **interface endpoints** (PrivateLink) cost per hour/GB.",
    "EC2 pricing: On-Demand (flexible) · **Savings Plans / Reserved** (1 or 3 years, up to ~72% off) · **Spot** (up to ~90% off, 2-minute interruption notice) · Dedicated Hosts (licensing/compliance).",
    "**EBS** = network block storage that persists, lives in one AZ, and is backed up with snapshots. **Instance store** = local disk, fastest, lost on stop/terminate.",
    "**ALB** = layer 7 (paths, hosts, headers, Lambda targets). **NLB** = layer 4 (TCP/UDP/TLS, static IPs, extreme throughput). **GWLB** = layer 3 for firewall appliances (GENEVE).",
    "S3: 11 nines durability, **strong read-after-write consistency**, SSE-S3 by default, Block Public Access on by default. Lifecycle moves objects Standard → IA → Glacier tiers.",
    "**RDS** = managed MySQL/PostgreSQL/etc. **Aurora** = AWS-built engine with 6 copies of storage across 3 AZs and fast failover. **DynamoDB** = serverless key-value with single-digit ms latency at any scale.",
    "Lambda: 128 MB–10,240 MB memory (CPU scales with memory), sync payload 6 MB, default **1,000 concurrent executions** per Region. Cold starts: fix with provisioned concurrency or SnapStart.",
    "**SQS** = queue (one consumer group pulls). **SNS** = push fan-out. **EventBridge** = event bus with content-based routing. **Kinesis** = ordered, replayable stream with shards.",
    "Well-Architected has **6 pillars**: Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization, Sustainability.",
    "DR from cheapest/slowest to dearest/fastest: **backup & restore → pilot light → warm standby → multi-site active/active**. RPO = data you can lose, RTO = downtime you can accept."
  ],
  groups: [
    {
      g: "Cloud & identity foundations",
      items: [
        {
          id: "cloud-models", t: "Cloud models, shared responsibility & global infrastructure", level: "basic",
          tldr: "IaaS, PaaS and SaaS differ in how much AWS manages; Regions, AZs and edge locations decide where things run.",
          points: [
            "**IaaS** gives you raw building blocks (EC2, EBS, VPC). **PaaS** runs your code without managing servers (Elastic Beanstalk, Lambda, RDS in a sense). **SaaS** is a finished product (WorkMail, QuickSight).",
            "**Shared responsibility**: the more managed the service, the more AWS owns. On EC2 you patch the OS; on RDS AWS patches the engine; on Lambda you own only code, config and IAM.",
            "A **Region** is an independent geographic area (for example `eu-west-1`). Data does not leave a Region unless you move it. Pick a Region by compliance, latency, service availability and price.",
            "An **Availability Zone** is one or more data centres with independent power and networking, connected to other AZs in the Region by low-latency links. HA designs span at least 2 AZs.",
            "**Edge locations** (points of presence) run CloudFront, Route 53, and Global Accelerator close to users. **Local Zones** and **Wavelength** push compute nearer to cities and 5G networks.",
            "Most services are **regional** (EC2, VPC, RDS, Lambda). A few are **global** (IAM, Route 53, CloudFront, Organizations)."
          ],
          table: {
            title: "Who manages what",
            head: ["Layer", "On-prem", "IaaS (EC2)", "PaaS (Beanstalk/RDS)", "SaaS"],
            rows: [
              ["Data & access", "You", "You", "You", "You"],
              ["Application code", "You", "You", "You", "Provider"],
              ["Runtime / middleware", "You", "You", "Provider", "Provider"],
              ["Guest OS & patches", "You", "You", "Provider", "Provider"],
              ["Virtualisation, hardware, facility", "You", "Provider", "Provider", "Provider"]
            ]
          },
          tips: [
            "Customer data, IAM and encryption settings are **always your responsibility**, even on fully managed services.",
            "An AZ name like `us-east-1a` is mapped per account. Use **AZ IDs** (`use1-az1`) when you coordinate AZs across accounts."
          ],
          qa: [
            ["Explain the shared responsibility model.", "AWS is responsible for **security of the cloud**: physical data centres, hardware, network, the hypervisor and the internals of managed services. The customer is responsible for **security in the cloud**: their data, IAM users and policies, network rules, OS patching on EC2 and encryption choices.\nThe split moves with the service. On EC2 I patch the OS; on RDS AWS patches the database engine; on Lambda I only own code and permissions."],
            ["Difference between a Region and an Availability Zone?", "A **Region** is a geographic area such as Frankfurt, made of several isolated **AZs**. An AZ is one or more data centres with their own power and network.\nAZs give **high availability** inside a Region (survive a data-centre failure). Multiple Regions give **disaster recovery**, data residency and lower latency for global users."],
            ["IaaS vs PaaS vs SaaS with AWS examples?", "**IaaS**: EC2, EBS, VPC; you manage the OS upwards. **PaaS**: Elastic Beanstalk or Lambda; you give code, AWS runs the platform. **SaaS**: a complete application such as Amazon WorkMail or Chime.\nMoving right trades control for less operational work."]
          ]
        },
        {
          id: "iam-basics", t: "IAM: users, groups, roles, policies & MFA", level: "basic",
          tldr: "IAM decides who (principal) can do what (action) on which resource, under which conditions.",
          points: [
            "**Root user**: full access, cannot be limited by IAM policies. Enable MFA, delete its access keys and use it only for the few root-only tasks.",
            "**IAM user**: a long-term identity with a password and/or access keys. Avoid for humans in multi-account setups and avoid long-lived keys for apps.",
            "**Group**: a set of users that share policies. Groups cannot be nested and cannot be a principal in a policy.",
            "**Role**: an identity with no long-term credentials. Someone or something *assumes* it and receives temporary credentials from STS. Used by EC2, Lambda, ECS tasks, other accounts and federated users.",
            "**Policy**: a JSON document with `Effect`, `Action`, `Resource`, optional `Condition` (and `Principal` in resource policies). Types: AWS managed, customer managed, inline.",
            "**Least privilege**: start with nothing and add only what is needed. Use IAM Access Analyzer to generate policies from CloudTrail activity and to find unused access.",
            "**MFA**: require it for console users and for sensitive actions with the `aws:MultiFactorAuthPresent` condition key."
          ],
          code: {
            title: "Least-privilege identity policy with a condition",
            src: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadWriteOwnPrefix",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::acme-uploads/\${aws:username}/*"
    },
    {
      "Sid": "ListOnlyOwnPrefix",
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::acme-uploads",
      "Condition": { "StringLike": { "s3:prefix": ["\${aws:username}/*"] } }
    },
    {
      "Sid": "DenyDeleteWithoutMFA",
      "Effect": "Deny",
      "Action": "s3:DeleteObject",
      "Resource": "*",
      "Condition": { "BoolIfExists": { "aws:MultiFactorAuthPresent": "false" } }
    }
  ]
}`
          },
          tips: [
            "`Version` must be `2012-10-17` or policy variables like `\${aws:username}` are treated as literal text.",
            "Object actions need `bucket/*` ARNs; `ListBucket` needs the bucket ARN itself. Mixing these up is the most common S3 permission bug.",
            "Never embed access keys in code or AMIs. Use a role and let the SDK pick up temporary credentials automatically."
          ],
          qa: [
            ["Difference between an IAM user, group and role?", "A **user** is a long-term identity for one person or app, with a password or access keys. A **group** is just a way to attach policies to many users; it is not an identity you can sign in as.\nA **role** has no permanent credentials. A trusted principal assumes it and gets **temporary credentials** from STS. Roles are the default for AWS services, cross-account access and federated humans."],
            ["What is the principle of least privilege and how do you apply it on AWS?", "Grant only the permissions needed for the task, on the narrowest resources, for the shortest time.\nIn practice: start from deny, use **specific actions and ARNs**, add conditions (source VPC, tags, MFA), use **roles** with short sessions, review with **IAM Access Analyzer** and last-accessed data, and put guardrails like SCPs above everything."],
            ["What should you do with the root user?", "Enable **MFA** (ideally a hardware key), remove any access keys, store credentials safely, and use it only for root-only tasks such as changing the account's support plan or closing the account. Day-to-day work uses Identity Center or roles."]
          ]
        },
        {
          id: "sts-roles", t: "STS, AssumeRole, cross-account & IAM Identity Center", level: "mid",
          tldr: "A role has a trust policy (who may assume it) and permission policies (what it may do); STS hands out temporary credentials.",
          points: [
            "A role has two parts: the **trust policy** (a resource policy naming who can call `sts:AssumeRole`) and **permission policies** (what the session can do).",
            "`AssumeRole` returns an access key, secret key and **session token** that expire. Default session is 1 hour; a role's maximum can be set up to 12 hours. Role chaining is capped at 1 hour.",
            "**Cross-account access**: account B creates a role trusting account A; a principal in A needs `sts:AssumeRole` on that role ARN. Add an `sts:ExternalId` condition for third parties (confused-deputy protection).",
            "Federation: `AssumeRoleWithSAML` (corporate IdP) and `AssumeRoleWithWebIdentity` (OIDC, for example GitHub Actions or EKS service accounts via IRSA).",
            "**IAM Identity Center** (successor to AWS SSO) is the recommended way for people to access many accounts. You assign users/groups to accounts with **permission sets**, which become roles in each account.",
            "Workloads get roles automatically: **instance profile** for EC2, **execution role** for Lambda, **task role** for ECS, **EKS Pod Identity** or IRSA for pods."
          ],
          code: [
            {
              title: "Trust policy: let account 111122223333 assume this role",
              src: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
    "Action": "sts:AssumeRole",
    "Condition": {
      "StringEquals": { "sts:ExternalId": "partner-7f3a" },
      "Bool": { "aws:MultiFactorAuthPresent": "true" }
    }
  }]
}`
            },
            {
              title: "Assume the role from the CLI",
              lang: "bash",
              src: `aws sts assume-role \\
  --role-arn arn:aws:iam::444455556666:role/ReadOnlyAudit \\
  --role-session-name audit-jeet \\
  --external-id partner-7f3a \\
  --duration-seconds 3600

# Easier: a named profile in ~/.aws/config
# [profile audit]
# role_arn = arn:aws:iam::444455556666:role/ReadOnlyAudit
# source_profile = default
aws s3 ls --profile audit
aws sts get-caller-identity --profile audit`
            }
          ],
          tips: [
            "`arn:aws:iam::ACCOUNT:root` in a trust policy means *the account*, which then delegates to its own IAM policies. It does not mean only the root user.",
            "For CI/CD, prefer **OIDC federation** (for example GitHub Actions to `AssumeRoleWithWebIdentity`) over storing access keys as secrets."
          ],
          qa: [
            ["How does cross-account access work with roles?", "In the target account I create a role whose **trust policy** names the source account (or a specific role). In the source account, the caller needs an identity policy allowing `sts:AssumeRole` on that role ARN.\nThe caller calls **AssumeRole**, gets temporary credentials, and acts with the role's permissions. **Both sides must allow it.** For third-party vendors I add an **ExternalId** condition."],
            ["What is STS and why are temporary credentials better?", "**AWS Security Token Service** issues short-lived credentials (key, secret, session token). They **expire automatically**, so a leak has a limited blast radius, and there are no long-term keys to rotate. CloudTrail also records the session name, so you know who did what."],
            ["What is IAM Identity Center and when would you use it over IAM users?", "**IAM Identity Center** gives a single sign-on portal for all accounts in an AWS Organization. It connects to an IdP (Entra ID, Okta, or its own directory), and **permission sets** are provisioned as roles in each account.\nUse it for all human access in multi-account setups: no per-account IAM users, central MFA, and easy joiner/leaver handling."]
          ]
        },
        {
          id: "policy-eval", t: "Identity vs resource policies & policy evaluation logic", level: "adv",
          tldr: "Explicit deny beats everything; otherwise every applicable guardrail must allow and at least one grant must allow.",
          points: [
            "**Identity-based policies** attach to users, groups or roles. **Resource-based policies** attach to a resource (S3 bucket policy, SQS queue policy, KMS key policy, Lambda resource policy, role trust policy) and name a `Principal`.",
            "Every request starts as **implicit deny**. Any matching **explicit Deny** anywhere ends evaluation with deny.",
            "**Guardrails** only cap permissions: Organizations **SCPs** (cap principals) and **RCPs** (cap resources), **permissions boundaries** and **session policies**. Each must allow the action if present.",
            "**Same account**: an allow in *either* the identity policy *or* the resource policy is enough (with some exceptions such as KMS key policies and role trust policies).",
            "**Cross account**: the identity policy in the caller's account *and* the resource policy in the owner's account must **both** allow.",
            "Conditions narrow statements: `aws:SourceIp`, `aws:SourceVpce`, `aws:PrincipalOrgID`, `aws:RequestedRegion`, `aws:PrincipalTag`/`aws:ResourceTag` (ABAC)."
          ],
          table: {
            title: "Policy types at a glance",
            head: ["Type", "Attached to", "Grants?", "Typical use"],
            rows: [
              ["Identity-based", "User, group, role", "Yes", "What a principal may do"],
              ["Resource-based", "Bucket, queue, key, function, role trust", "Yes", "Who may use this resource, incl. other accounts"],
              ["Permissions boundary", "User or role", "No, caps only", "Let devs create roles safely"],
              ["SCP", "Org root, OU, account", "No, caps only", "Org-wide guardrails, e.g. deny other Regions"],
              ["RCP", "Org root, OU, account", "No, caps only", "Cap what any principal can do to your resources"],
              ["Session policy", "Passed with AssumeRole", "No, caps only", "Further narrow one session"]
            ]
          },
          code: {
            title: "Simplified evaluation: explicit deny, allow, implicit deny",
            lang: "py",
            src: `from fnmatch import fnmatchcase

def matches(stmt, action, resource):
    acts = stmt["Action"] if isinstance(stmt["Action"], list) else [stmt["Action"]]
    return (any(fnmatchcase(action, a) for a in acts)
            and fnmatchcase(resource, stmt["Resource"]))

def evaluate(policies, action, resource):
    allowed = False
    for policy in policies:
        for stmt in policy:
            if matches(stmt, action, resource):
                if stmt["Effect"] == "Deny":
                    return "DENY (explicit)"
                allowed = True
    return "ALLOW" if allowed else "DENY (implicit)"

identity = [
    {"Effect": "Allow", "Action": "s3:*", "Resource": "arn:aws:s3:::reports/*"},
]
guardrail = [
    {"Effect": "Deny", "Action": "s3:Delete*", "Resource": "*"},
]

for action, res in [("s3:GetObject", "arn:aws:s3:::reports/q1.csv"),
                    ("s3:DeleteObject", "arn:aws:s3:::reports/q1.csv"),
                    ("s3:GetObject", "arn:aws:s3:::payroll/jan.csv")]:
    print(f"{action:<16} {res.split(':::')[1]:<15} -> {evaluate([identity, guardrail], action, res)}")`,
            out: `s3:GetObject     reports/q1.csv  -> ALLOW
s3:DeleteObject  reports/q1.csv  -> DENY (explicit)
s3:GetObject     payroll/jan.csv -> DENY (implicit)`
          },
          tips: [
            "An SCP that allows `s3:*` does **not** give anyone S3 access. It only stops the SCP from blocking it.",
            "SCPs do not affect the management account, and they do not apply to service-linked roles.",
            "When debugging, read the error: newer AccessDenied messages say *which policy type* denied (for example \"with an explicit deny in a service control policy\")."
          ],
          qa: [
            ["Walk me through how AWS decides whether a request is allowed.", "1) Start with **implicit deny**. 2) If any applicable policy has a matching **explicit Deny**, the answer is deny. 3) **SCPs/RCPs**, the **permissions boundary** and any **session policy** must each allow the action if they apply. 4) Then an **identity-based or resource-based** policy must allow it (both, if cross-account). 5) Otherwise it stays implicitly denied.\nSo: deny wins, guardrails cap, grants open."],
            ["Difference between identity-based and resource-based policies?", "**Identity-based** policies attach to a principal and say what it can do; there is no `Principal` element. **Resource-based** policies attach to a resource and say **who** can access it, so they have a `Principal`.\nResource policies are what make **cross-account** access possible without assuming a role, for example an S3 bucket policy granting another account read access."],
            ["What is a permissions boundary and when do you use it?", "A **managed policy that sets the maximum permissions** a user or role can have. Effective permissions are the intersection of the boundary and the identity policies.\nClassic use: let developers create IAM roles for their Lambdas, but require that every role they create has a boundary, so they cannot escalate beyond it."],
            ["Your SCP allows everything, the role has `s3:GetObject`, yet access is denied. What do you check?", "Check for an **explicit Deny** anywhere: bucket policy (for example a `aws:SourceVpce` condition), SCP, RCP, permissions boundary, session policy. Then check **KMS**: if the object is SSE-KMS encrypted, the role also needs `kms:Decrypt` and the key policy must allow it. Also check the ARN shape (`bucket/*`), VPC endpoint policies, and whether the bucket is in another account (then both sides must allow)."]
          ],
          hood: {
            impl: "The authorization engine collects every policy that applies to the request context (principal, action, resource, conditions) and evaluates them in a fixed order.",
            diagram: `            request context
                  │
        ┌─────────▼─────────┐  yes
        │ any explicit Deny?├──────────► DENY
        └─────────┬─────────┘
                  │ no
        ┌─────────▼─────────┐  no
        │ SCP / RCP allow?  ├──────────► DENY (implicit)
        └─────────┬─────────┘
                  │ yes
        ┌─────────▼─────────┐  no
        │ boundary / session├──────────► DENY (implicit)
        │ policy allow?     │
        └─────────┬─────────┘
                  │ yes
        ┌─────────▼─────────┐  no
        │ identity OR       ├──────────► DENY (implicit)
        │ resource allow?   │
        └─────────┬─────────┘
                  │ yes  (cross-account: identity AND resource)
                  ▼
                ALLOW`,
            points: [
              "A missing guardrail (no boundary attached, no session policy) is skipped, not treated as deny.",
              "A resource policy that names a role session ARN or a user can grant access even without an identity policy in the same account.",
              "KMS key policies are special: unless the key policy allows the account to delegate to IAM, identity policies alone cannot grant key use."
            ]
          }
        },
        {
          id: "kms-secrets", t: "KMS, Secrets Manager & Parameter Store", level: "mid",
          tldr: "KMS manages encryption keys and does envelope encryption; Secrets Manager stores and rotates secrets; Parameter Store is cheap config.",
          points: [
            "**KMS keys** never leave KMS unencrypted (HSM-backed). Types: **AWS managed** (`aws/s3`, no control over policy), **customer managed** (your key policy, rotation, cross-account use) and **AWS owned**.",
            "`Encrypt` works directly only on up to 4 KB. For real data, KMS uses **envelope encryption**: `GenerateDataKey` returns a plaintext data key and the same key encrypted; you encrypt data locally and store the encrypted data key next to it.",
            "Every key has a **key policy**. Access needs the key policy (and usually IAM) to allow it. **Grants** give temporary, programmatic permissions (used by EBS, RDS).",
            "Automatic rotation for customer managed symmetric keys keeps old key material, so old ciphertext still decrypts. Every KMS call is logged in **CloudTrail**.",
            "**Secrets Manager**: built-in **rotation** (Lambda-based, native for RDS/Aurora/Redshift), versioning, cross-Region replication. Charged per secret per month plus API calls.",
            "**SSM Parameter Store**: hierarchical config (`/app/prod/db_url`), `SecureString` encrypted with KMS. Standard tier is free; no built-in rotation."
          ],
          table: {
            title: "Secrets Manager vs Parameter Store",
            head: ["", "Secrets Manager", "Parameter Store"],
            rows: [
              ["Purpose", "Credentials, API keys", "Config values and some secrets"],
              ["Rotation", "Built-in, scheduled", "None (build your own)"],
              ["Cost", "Per secret per month + API calls", "Standard free; Advanced paid"],
              ["Size", "Up to 64 KB", "4 KB standard, 8 KB advanced"],
              ["Cross-Region replication", "Yes", "No"],
              ["Typical pick", "DB passwords that must rotate", "Feature flags, URLs, non-rotating secrets"]
            ]
          },
          code: {
            title: "Read secrets and parameters from the CLI",
            lang: "bash",
            src: `# Secrets Manager: fetch the current version of a secret
aws secretsmanager get-secret-value \\
  --secret-id prod/orders/db \\
  --query SecretString --output text

# Turn on rotation every 30 days with a rotation Lambda
aws secretsmanager rotate-secret \\
  --secret-id prod/orders/db \\
  --rotation-lambda-arn arn:aws:lambda:eu-west-1:111122223333:function:rotate-db \\
  --rotation-rules AutomaticallyAfterDays=30

# Parameter Store: SecureString is decrypted with KMS on read
aws ssm put-parameter --name /orders/prod/api_url \\
  --type String --value https://api.example.com
aws ssm get-parameters-by-path --path /orders/prod \\
  --recursive --with-decryption`
          },
          tips: [
            "Deleting a KMS key is scheduled (7–30 days) because data encrypted with it becomes unrecoverable. Disable it first to test impact.",
            "Cache secrets in the app (AWS provides caching clients and a Lambda extension) to avoid per-request API cost and throttling."
          ],
          qa: [
            ["What is envelope encryption?", "You encrypt data with a **data key**, then encrypt the data key with a **KMS key**. KMS's `GenerateDataKey` returns both the plaintext and the encrypted data key; you encrypt locally, throw away the plaintext key, and store the encrypted key with the data.\nBenefits: large data never goes to KMS, it is fast, and you only need KMS again to unwrap the small data key."],
            ["Secrets Manager or Parameter Store for a database password?", "**Secrets Manager**, because it has **built-in rotation** that also updates the database, plus versioning and replication. Parameter Store `SecureString` is fine for config and secrets that do not rotate, and it is cheaper."],
            ["AWS managed key vs customer managed key?", "An **AWS managed key** (`aws/s3`, `aws/rds`) is created for you, rotates automatically, and you cannot edit its policy or share it cross-account. A **customer managed key** gives you control of the key policy, grants, rotation period and cross-account use, and you can disable or schedule its deletion. Use customer managed keys when you need cross-account access or a strict audit trail."]
          ],
          hood: {
            impl: "KMS never returns the KMS key itself; it only returns data keys, wrapped or unwrapped, so bulk crypto happens in your process.",
            diagram: `ENCRYPT                                   DECRYPT
┌──────────┐ GenerateDataKey ┌─────────┐   ┌──────────┐  Decrypt(edk)
│   App    ├────────────────►│   KMS   │   │   App    ├──────────► KMS
└────┬─────┘◄────────────────┤ KMS key │   └────┬─────┘◄────────── dk
     │   dk (plain) + edk    └─────────┘        │
     │ AES-GCM(data, dk)                        │ AES-GCM⁻¹(blob, dk)
     ▼                                          ▼
┌──────────────────────────┐            plaintext data
│ stored: ciphertext + edk │
└──────────────────────────┘
dk = data key (in memory only)   edk = data key encrypted by KMS key`,
            points: [
              "S3 SSE-KMS uses this per object; **S3 Bucket Keys** cache a bucket-level data key to cut KMS requests and cost.",
              "Encryption context (key-value pairs) is bound to the ciphertext and logged in CloudTrail; decrypt fails if it does not match."
            ]
          }
        }
      ]
    },
    {
      g: "Compute",
      items: [
        {
          id: "ec2", t: "EC2: instance types, AMIs, storage, user data & placement", level: "basic",
          tldr: "EC2 is a virtual server: choose a family, an AMI, storage and network rules, and bootstrap it with user data.",
          points: [
            "Instance name `m7g.large` = family `m`, generation `7`, attribute `g` (Graviton/ARM), size `large`. Graviton usually gives better price-performance if your software runs on ARM.",
            "Families: **T/M** general purpose (T is burstable with CPU credits), **C** compute, **R/X** memory, **I/D** storage-optimised, **P/G/Inf/Trn** accelerated (GPU, inference, training).",
            "An **AMI** is a template: root volume snapshot, launch permissions and block device mapping. AMIs are regional; copy them to other Regions. Build golden AMIs with EC2 Image Builder or Packer.",
            "**EBS** volumes are network-attached, persist independently, live in **one AZ**, and are backed up with incremental **snapshots** (stored in S3, copyable across Regions). `gp3` is the default SSD; `io2` for high IOPS.",
            "**Instance store** is physically attached disk: very fast, but data is lost on stop, hibernate or terminate (it survives reboot). Use for caches, buffers, scratch.",
            "**User data** runs a script on first boot (as root, via cloud-init). **Instance metadata** at `169.254.169.254` gives role credentials and instance info; enforce **IMDSv2** (session tokens).",
            "**Placement groups**: **cluster** (same rack area, lowest latency, HPC), **spread** (separate hardware, max 7 running instances per AZ per group), **partition** (groups of racks for Kafka, HDFS, Cassandra)."
          ],
          table: {
            title: "EBS vs instance store vs EFS",
            head: ["", "EBS", "Instance store", "EFS"],
            rows: [
              ["Type", "Block, network-attached", "Block, local NVMe/SSD", "NFS file system"],
              ["Survives stop?", "Yes", "No", "Yes"],
              ["Scope", "One AZ (one instance; io1/io2 Multi-Attach)", "One host", "Regional, many instances"],
              ["Backup", "Snapshots", "None built in", "AWS Backup, replication"],
              ["Use for", "Boot volumes, databases", "Cache, temp data", "Shared files across instances"]
            ]
          },
          code: {
            title: "Launch an instance with user data and IMDSv2 enforced",
            lang: "bash",
            src: `cat > bootstrap.sh <<'EOF'
#!/bin/bash
dnf install -y nginx
systemctl enable --now nginx
TOKEN=$(curl -sX PUT http://169.254.169.254/latest/api/token \\
  -H "X-aws-ec2-metadata-token-ttl-seconds: 300")
AZ=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" \\
  http://169.254.169.254/latest/meta-data/placement/availability-zone)
echo "Hello from $AZ" > /usr/share/nginx/html/index.html
EOF

aws ec2 run-instances \\
  --image-id resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \\
  --instance-type t3.micro \\
  --subnet-id subnet-0abc1234 \\
  --security-group-ids sg-0web1234 \\
  --iam-instance-profile Name=web-role \\
  --metadata-options HttpTokens=required \\
  --user-data file://bootstrap.sh`
          },
          tips: [
            "Stopping and starting moves the instance to new hardware and changes its public IPv4 unless you use an **Elastic IP**. Rebooting does neither.",
            "T-family instances can be throttled when CPU credits run out; use `unlimited` mode or a non-burstable family for steady load.",
            "Use **SSM Session Manager** instead of opening port 22: no SSH keys, no bastion, and sessions are logged."
          ],
          qa: [
            ["Difference between EBS and instance store?", "**EBS** is network-attached block storage that **persists** independently of the instance, can be snapshotted, resized and detached, but is locked to one AZ. **Instance store** is local disk on the host: higher IOPS and free with the instance, but **ephemeral**; data is lost on stop or termination.\nUse EBS for anything you cannot lose; use instance store for caches and scratch."],
            ["What is user data and what is instance metadata?", "**User data** is a script or cloud-init config passed at launch that runs on first boot, typically to install and start software. **Instance metadata** (IMDS) is a local HTTP endpoint the instance calls to learn its ID, AZ, and the temporary **role credentials**. Require **IMDSv2** so SSRF bugs cannot easily steal those credentials."],
            ["When would you use each placement group type?", "**Cluster** for tightly coupled HPC or low-latency trading in one AZ. **Spread** for a few critical instances that must not share hardware (like 3 primary nodes). **Partition** for large distributed systems that understand rack topology, such as Kafka or Cassandra, so a rack failure hits only one partition."]
          ]
        },
        {
          id: "ec2-pricing", t: "Purchasing options & cost optimisation", level: "basic",
          tldr: "Cover the steady baseline with commitments, burst on On-Demand, and run interruptible work on Spot.",
          points: [
            "**On-Demand**: pay per second (Linux) with no commitment. Good for spiky or unknown workloads and short tests.",
            "**Savings Plans**: commit to a \$/hour of spend for 1 or 3 years. **Compute Savings Plans** (up to ~66% off) apply across instance family, Region, Fargate and Lambda; **EC2 Instance Savings Plans** (up to ~72%) are tied to a family in a Region.",
            "**Reserved Instances**: commit to an instance configuration for 1 or 3 years. **Standard** (up to ~72%) or **Convertible** (up to ~66%, can change family). Zonal RIs also reserve capacity. AWS now recommends Savings Plans for most cases.",
            "**Spot**: spare capacity at up to ~90% off, reclaimed with a **2-minute notice**. Use for stateless, fault-tolerant work: batch, CI, big data, containers. Diversify instance types and use the capacity-optimised allocation strategy.",
            "**Dedicated Hosts** give you a whole physical server (bring-your-own per-socket/core licences, compliance). **Dedicated Instances** run on single-tenant hardware without host control. **On-Demand Capacity Reservations** reserve capacity in an AZ without a discount.",
            "Other levers: right-sizing (Compute Optimizer), Graviton, auto scaling to zero at night, S3 lifecycle and Intelligent-Tiering, deleting idle EBS volumes and old snapshots, VPC endpoints instead of NAT for S3 traffic, and Cost Explorer, Budgets and cost allocation tags."
          ],
          table: {
            title: "EC2 purchasing options",
            head: ["Option", "Discount vs On-Demand", "Commitment", "Best for"],
            rows: [
              ["On-Demand", "0%", "None", "Spiky, short-lived, unknown"],
              ["Compute Savings Plan", "Up to ~66%", "\$/hour, 1 or 3 yr", "Steady spend across EC2, Fargate, Lambda"],
              ["EC2 Instance Savings Plan", "Up to ~72%", "\$/hour for a family in a Region", "Stable, known family"],
              ["Standard Reserved Instance", "Up to ~72%", "Instance config, 1 or 3 yr", "Steady, unchanging; zonal = capacity too"],
              ["Spot", "Up to ~90%", "None, can be reclaimed", "Batch, CI, stateless workers"],
              ["Dedicated Host", "Varies", "On-Demand or reserved", "Licensing, compliance"]
            ]
          },
          code: {
            title: "Rough yearly cost per instance (illustrative rates)",
            lang: "py",
            src: `# Illustrative hourly prices only; real prices vary by region and type.
on_demand = 0.10
options = {"On-Demand": 0.0, "Savings Plan 1yr": 0.28,
           "Reserved 3yr": 0.60, "Spot": 0.70}
hours = 24 * 365

for name, discount in options.items():
    yearly = on_demand * (1 - discount) * hours
    print(f"{name:<17} {yearly:>8,.2f} USD/yr")

# Mixed fleet: 4 steady instances on a Savings Plan, 6 burst on Spot
steady = 4 * on_demand * (1 - 0.28) * hours
burst = 6 * on_demand * (1 - 0.70) * hours * 0.25   # burst runs 25% of the time
print(f"Mixed fleet       {steady + burst:>8,.2f} USD/yr")`,
            out: `On-Demand           876.00 USD/yr
Savings Plan 1yr    630.72 USD/yr
Reserved 3yr        350.40 USD/yr
Spot                262.80 USD/yr
Mixed fleet       2,917.08 USD/yr`
          },
          tips: [
            "Commit only to the **baseline** you are sure about; over-committing wastes money just like over-provisioning.",
            "Data transfer is a hidden cost: inter-AZ traffic, NAT gateway processing and internet egress often surprise teams."
          ],
          qa: [
            ["Explain the EC2 purchasing options and when to use each.", "**On-Demand** for unpredictable or short workloads. **Savings Plans/Reserved Instances** for the steady baseline you will run for 1–3 years. **Spot** for interruptible, stateless work at up to ~90% off. **Dedicated Hosts** for licence or compliance needs.\nA typical production fleet mixes them: Savings Plan for the baseline, On-Demand for peaks, Spot for workers."],
            ["Savings Plans vs Reserved Instances?", "Both trade a 1/3-year commitment for a discount. **Reserved Instances** commit to an instance configuration. **Savings Plans** commit to a dollar-per-hour spend and apply automatically; **Compute Savings Plans** even cover any family, Region, Fargate and Lambda.\nSavings Plans are more flexible, so they are usually the default. Zonal RIs are still useful when you also need a **capacity reservation**."],
            ["How do you handle Spot interruptions?", "Design for it: **stateless** workers, checkpoint long jobs, use **Auto Scaling groups with mixed instances** across many types and AZs, and the **capacity-optimized** strategy. Watch the 2-minute interruption notice (metadata or EventBridge) to drain work, and enable **Capacity Rebalancing** so the ASG replaces at-risk instances early."],
            ["Your AWS bill doubled. How do you investigate?", "Open **Cost Explorer** grouped by service, then by usage type and tag, to find what grew. Common causes: **NAT gateway data processing**, inter-AZ or internet egress, forgotten instances or EBS volumes, CloudWatch Logs ingestion, and unbounded Lambda or DynamoDB usage. Fix, then add **Budgets** alerts and **Cost Anomaly Detection**."]
          ]
        },
        {
          id: "asg-elb", t: "Auto Scaling & Elastic Load Balancing (ALB vs NLB vs GWLB)", level: "mid",
          tldr: "An Auto Scaling group keeps the right number of healthy instances across AZs; a load balancer spreads traffic and health-checks them.",
          points: [
            "**ASG** settings: launch template, subnets in ≥2 AZs, **min / desired / max** capacity, and health checks (EC2 status or **ELB health checks**, which you should enable behind a load balancer).",
            "Scaling policies: **target tracking** (keep CPU at 50%, or requests per target), **step**, **scheduled**, and **predictive** scaling (learns daily patterns). Instance warm-up stops premature scaling decisions.",
            "**Lifecycle hooks** pause instances while launching or terminating (to install agents or drain work). **Instance refresh** rolls out a new launch template gradually.",
            "**ALB** (layer 7): routes by path, host, header, query and method; targets are instances, IPs, Lambda functions or containers; supports HTTP/2, gRPC, WebSockets, OIDC/Cognito auth, WAF.",
            "**NLB** (layer 4): TCP/UDP/TLS, millions of requests per second, very low latency, **static IP / Elastic IP per AZ**, preserves client IP, and fronts PrivateLink services.",
            "**GWLB** (layer 3): transparently inserts third-party firewalls/IDS appliances using GENEVE on port 6081. **CLB** is legacy."
          ],
          table: {
            title: "Which load balancer?",
            head: ["", "ALB", "NLB", "GWLB"],
            rows: [
              ["OSI layer", "7 (HTTP/HTTPS/gRPC)", "4 (TCP/UDP/TLS)", "3 (IP packets)"],
              ["Routing", "Path, host, header, query", "Port / protocol", "Flows to appliances"],
              ["Static IP", "No (use Global Accelerator)", "Yes, one per AZ", "No"],
              ["Targets", "Instance, IP, Lambda", "Instance, IP, ALB", "Appliance instances/IPs"],
              ["Typical use", "Web apps, microservices", "Games, IoT, PrivateLink, extreme scale", "Central inspection/firewalls"]
            ]
          },
          code: {
            title: "CloudFormation: ASG with target tracking behind an ALB",
            lang: "yaml",
            src: `WebAsg:
  Type: AWS::AutoScaling::AutoScalingGroup
  Properties:
    VPCZoneIdentifier: [!Ref PrivateSubnetA, !Ref PrivateSubnetB]
    MinSize: "2"
    MaxSize: "10"
    DesiredCapacity: "2"
    HealthCheckType: ELB
    HealthCheckGracePeriod: 120
    TargetGroupARNs: [!Ref WebTargetGroup]
    LaunchTemplate:
      LaunchTemplateId: !Ref WebLaunchTemplate
      Version: !GetAtt WebLaunchTemplate.LatestVersionNumber

CpuTarget:
  Type: AWS::AutoScaling::ScalingPolicy
  Properties:
    AutoScalingGroupName: !Ref WebAsg
    PolicyType: TargetTrackingScaling
    TargetTrackingConfiguration:
      PredefinedMetricSpecification:
        PredefinedMetricType: ASGAverageCPUUtilization
      TargetValue: 50`
          },
          tips: [
            "Without `HealthCheckType: ELB`, an ASG only replaces instances that fail EC2 status checks, not ones whose app is broken.",
            "Enable **connection draining** (deregistration delay) so in-flight requests finish before an instance leaves.",
            "Cross-zone load balancing is on by default for ALB, off by default for NLB (and inter-AZ data then costs money)."
          ],
          qa: [
            ["ALB vs NLB: how do you choose?", "**ALB** when you need HTTP-aware features: path/host routing, many microservices behind one LB, Lambda targets, auth, WAF. **NLB** when you need **raw TCP/UDP**, extreme throughput, ultra-low latency, **static IPs** for allow-listing, client IP preservation, or a **PrivateLink** service.\nYou can also put an ALB behind an NLB to get static IPs and layer 7 routing."],
            ["Target tracking vs step vs scheduled scaling?", "**Target tracking** works like a thermostat: you pick a metric and value (CPU 50%) and AWS creates the alarms. **Step scaling** adds or removes set amounts at alarm thresholds, for more control. **Scheduled** scaling changes capacity at known times (business hours). **Predictive** scaling forecasts from history and scales ahead of the curve."],
            ["How does an ASG make an app highly available?", "It spans **multiple AZs**, keeps the **desired** count, replaces unhealthy instances (with ELB health checks), and rebalances across AZs. If an AZ fails, it launches replacements in the remaining AZs, and the load balancer stops sending traffic to failed targets."]
          ]
        },
        {
          id: "containers", t: "Containers: ECS vs EKS vs Fargate", level: "mid",
          tldr: "ECS and EKS are orchestrators; Fargate is a serverless way to run their tasks/pods without managing EC2 nodes.",
          points: [
            "**ECR** stores container images (private registries, scanning, lifecycle rules, cross-Region replication).",
            "**ECS** is AWS's own orchestrator: **task definition** (image, CPU/memory, ports, roles), **service** (keeps N tasks running, integrates with ALB), **cluster**. Simple, deeply integrated, no control-plane fee.",
            "**EKS** is managed Kubernetes: AWS runs the control plane (hourly fee); you get the full Kubernetes API and ecosystem (Helm, operators). Nodes: managed node groups, Karpenter, **EKS Auto Mode** or Fargate.",
            "**Fargate** runs each task/pod in its own micro-VM: no nodes to patch or scale, pay per vCPU and GB-second. Trade-offs: higher unit price, no privileged containers or DaemonSets, less control.",
            "ECS IAM: the **task execution role** lets the agent pull images and write logs; the **task role** is what your app code uses to call AWS.",
            "Choose by team skills and portability: **ECS + Fargate** for the least ops on AWS; **EKS** when you need Kubernetes portability or its ecosystem."
          ],
          table: {
            head: ["", "ECS", "EKS", "Fargate (as launch type)"],
            rows: [
              ["What it is", "AWS orchestrator", "Managed Kubernetes", "Serverless compute for ECS/EKS"],
              ["Control plane cost", "Free", "Hourly per cluster", "N/A"],
              ["Learning curve", "Low", "High", "Lowest for ops"],
              ["Portability", "AWS only", "Any Kubernetes", "Depends on orchestrator"],
              ["You manage nodes?", "Yes on EC2, no on Fargate", "Yes on EC2, less with Auto Mode/Karpenter", "No"]
            ]
          },
          tips: [
            "Fargate tasks in private subnets need a **NAT gateway** or **VPC endpoints** (ECR, S3, CloudWatch Logs) to pull images.",
            "Mix Fargate Spot and Fargate in ECS **capacity provider strategies** to save money on interruptible tasks."
          ],
          qa: [
            ["ECS vs EKS?", "Both run containers. **ECS** is AWS-native, simpler, free control plane, and integrates tightly with ALB, IAM and CloudWatch. **EKS** is upstream **Kubernetes**: more features and portability but more complexity and a cluster fee.\nI pick ECS for a small team that is all-in on AWS, and EKS when the org already uses Kubernetes, needs multi-cloud portability or relies on K8s tools."],
            ["What is Fargate and when would you not use it?", "**Fargate** is serverless compute for containers: you set CPU/memory per task and AWS runs it in an isolated micro-VM. I would avoid it for very large steady fleets (EC2 with Savings Plans is cheaper), GPU workloads, privileged containers, or when I need DaemonSets or custom kernels."],
            ["Task role vs task execution role in ECS?", "The **execution role** is used by the ECS agent to **pull the image** from ECR, fetch secrets for env vars and send logs. The **task role** is assumed by **your application** to call AWS APIs such as S3 or DynamoDB. Keep them separate for least privilege."]
          ]
        }
      ]
    },
    {
      g: "Networking & content delivery",
      items: [
        {
          id: "vpc", t: "VPC: CIDR, subnets, IGW, NAT gateway & route tables", level: "basic",
          tldr: "A VPC is your private network in a Region; subnets live in one AZ, and route tables decide if a subnet is public or private.",
          points: [
            "A **VPC** has an IPv4 CIDR from `/16` (65,536 addresses) to `/28` (16). Use RFC 1918 ranges and plan non-overlapping CIDRs if you will ever peer or connect on-prem.",
            "A **subnet** is a slice of the CIDR in **one AZ**. AWS reserves **5 addresses** per subnet: network, `.1` router, `.2` DNS, `.3` reserved, and broadcast.",
            "**Route tables** attach to subnets. The `local` route lets everything in the VPC talk. A **public subnet** has `0.0.0.0/0 → igw-…`; a **private subnet** does not.",
            "**Internet Gateway**: horizontally scaled, free, one per VPC, does 1:1 NAT for instances with public IPs. Both directions.",
            "**NAT gateway**: lives in a public subnet in one AZ, lets private instances reach out but blocks inbound connections. Put **one per AZ** for HA and to avoid cross-AZ traffic. Billed per hour and per GB.",
            "IPv6: addresses are public, so use an **egress-only internet gateway** for outbound-only access."
          ],
          code: {
            title: "Subnet planning with Python's ipaddress",
            lang: "py",
            src: `import ipaddress

vpc = ipaddress.ip_network("10.0.0.0/16")
print("VPC", vpc, "has", vpc.num_addresses, "addresses")

# Carve /20 subnets: 2 public + 2 private across two AZs
names = ["public-a", "public-b", "private-a", "private-b"]
for name, subnet in zip(names, vpc.subnets(new_prefix=20)):
    hosts = list(subnet.hosts())
    usable = subnet.num_addresses - 5          # AWS reserves 5 per subnet
    print(f"{name:<10} {str(subnet):<15} first={hosts[3]} usable={usable}")

print(ipaddress.ip_address("10.0.37.9") in ipaddress.ip_network("10.0.32.0/20"))
print(ipaddress.ip_network("10.0.0.0/16").overlaps(ipaddress.ip_network("10.0.128.0/17")))`,
            out: `VPC 10.0.0.0/16 has 65536 addresses
public-a   10.0.0.0/20     first=10.0.0.4 usable=4091
public-b   10.0.16.0/20    first=10.0.16.4 usable=4091
private-a  10.0.32.0/20    first=10.0.32.4 usable=4091
private-b  10.0.48.0/20    first=10.0.48.4 usable=4091
True
True`
          },
          tips: [
            "A subnet is not \"public\" because of its name or because instances have public IPs; only the **route to an IGW** makes it public.",
            "NAT gateway data-processing charges add up. Send S3 and DynamoDB traffic through free **gateway endpoints** instead.",
            "Leave spare CIDR space: you can add secondary CIDRs later, but you cannot shrink or change the primary one."
          ],
          qa: [
            ["What makes a subnet public vs private?", "Its **route table**. A public subnet has a default route (`0.0.0.0/0`) to an **Internet Gateway**, and instances also need a public or Elastic IP. A private subnet has no IGW route; it usually sends `0.0.0.0/0` to a **NAT gateway** for outbound-only access."],
            ["Internet Gateway vs NAT gateway?", "An **IGW** gives two-way internet access to resources with public IPs and is free. A **NAT gateway** sits in a public subnet and lets **private** instances start outbound connections (updates, external APIs) while blocking inbound ones. It is an AZ-level managed service billed per hour and per GB, so you deploy one per AZ."],
            ["How many usable IPs are in a /24 subnet on AWS?", "**251.** A /24 has 256 addresses and AWS reserves 5: the network address, `.1` for the VPC router, `.2` for DNS, `.3` for future use, and the last address."]
          ],
          hood: {
            impl: "The VPC router (at `.1` of each subnet) applies the subnet's route table; the IGW and NAT gateway are managed, scaled-out targets in that table.",
            diagram: `VPC 10.0.0.0/16                                       Internet
┌─────────────────────────────────────────────────┐        ▲
│  AZ a                         AZ b              │        │
│ ┌──────────────────┐   ┌──────────────────┐     │   ┌────┴────┐
│ │ public 10.0.0/20 │   │ public 10.0.16/20│◄────┼───┤   IGW   │
│ │ ALB    NAT-a     │   │ ALB    NAT-b     │     │   └─────────┘
│ └───▲─────────▲────┘   └───▲─────────▲────┘     │
│     │         │ 0.0.0.0/0  │         │          │
│ ┌───┴─────────┴────┐   ┌───┴─────────┴────┐     │
│ │ private-app      │   │ private-app      │     │
│ │ EC2 / ECS        │   │ EC2 / ECS        │     │
│ └────────┬─────────┘   └────────┬─────────┘     │
│ ┌────────▼─────────┐   ┌────────▼─────────┐     │
│ │ private-data RDS │   │ private-data RDS │     │
│ └──────────────────┘   └──────────────────┘     │
└─────────────────────────────────────────────────┘
public RT: local + 0.0.0.0/0→IGW   app RT: local + 0.0.0.0/0→NAT (same AZ)`,
            points: [
              "Traffic inside the VPC never leaves AWS's network and uses the `local` route, which you cannot delete.",
              "The most specific route wins (longest prefix), so a `/24` peering route beats `0.0.0.0/0`.",
              "VPC Flow Logs capture accepted/rejected flow metadata at VPC, subnet or ENI level for debugging."
            ]
          }
        },
        {
          id: "vpc-connect", t: "Security groups vs NACLs, peering vs Transit Gateway, endpoints & PrivateLink", level: "adv",
          tldr: "Security groups and NACLs filter traffic; peering, Transit Gateway and PrivateLink connect networks and services privately.",
          points: [
            "**Security groups**: stateful (return traffic allowed automatically), allow rules only, applied to ENIs, all rules evaluated. Can reference other SGs (`app-sg` allows 5432 from `web-sg`).",
            "**NACLs**: stateless (allow the return path, usually ephemeral ports 1024–65535), allow and deny rules, evaluated **in number order, first match wins**, apply to the whole subnet. Good for blocking a bad IP range.",
            "**VPC peering**: private 1:1 link between two VPCs (same or different account/Region). **Non-transitive**, no overlapping CIDRs, routes needed on both sides. Cheap, no bandwidth bottleneck.",
            "**Transit Gateway**: regional hub that connects many VPCs, VPNs and Direct Connect with its own route tables. Transitive routing and segmentation; charged per attachment and per GB.",
            "**Gateway endpoints** (S3 and DynamoDB only) are a route-table entry and free. **Interface endpoints** create ENIs with private IPs for most AWS services via **PrivateLink**; billed per hour per AZ and per GB.",
            "**PrivateLink** also exposes *your* service (behind an NLB) to other VPCs/accounts one-way, with no CIDR overlap concerns. Hybrid: **Site-to-Site VPN** (quick, over the internet) vs **Direct Connect** (dedicated private line)."
          ],
          table: {
            title: "Security group vs NACL",
            head: ["", "Security group", "Network ACL"],
            rows: [
              ["Level", "ENI / instance", "Subnet"],
              ["State", "Stateful", "Stateless"],
              ["Rules", "Allow only", "Allow and deny"],
              ["Evaluation", "All rules together", "Lowest number first, first match wins"],
              ["Default", "Deny inbound, allow outbound", "Default NACL allows all"],
              ["Typical use", "Main per-app firewall", "Subnet-wide block lists, extra layer"]
            ]
          },
          code: {
            title: "S3 bucket policy: only allow access through our VPC endpoint",
            src: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "DenyOutsideVpce",
    "Effect": "Deny",
    "Principal": "*",
    "Action": "s3:*",
    "Resource": [
      "arn:aws:s3:::acme-private-data",
      "arn:aws:s3:::acme-private-data/*"
    ],
    "Condition": {
      "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d4e5f67890" }
    }
  }]
}`
          },
          tips: [
            "Peering A↔B and B↔C does **not** let A talk to C. That is the classic trick question; use Transit Gateway or add A↔C.",
            "A deny-all bucket policy like the one above also locks out console users. Add an exception (for example `aws:PrincipalArn` of an admin role) before applying it.",
            "Interface endpoints need **private DNS** enabled so the normal service hostname resolves to the endpoint IPs."
          ],
          qa: [
            ["Security group vs NACL?", "A **security group** is a **stateful** firewall on the instance's ENI with allow-only rules; replies are allowed automatically. A **NACL** is a **stateless** filter at the subnet edge with numbered allow and deny rules, so you must open return ports explicitly.\nSGs are the main tool; NACLs add a coarse subnet-level layer, for example to deny a malicious CIDR."],
            ["VPC peering vs Transit Gateway?", "**Peering** is a direct 1:1 connection, cheap and fast, but **non-transitive**, so N VPCs need N(N−1)/2 peerings. **Transit Gateway** is a hub-and-spoke router: each VPC attaches once, routing is transitive, and route tables let you isolate environments. It costs per attachment and per GB.\nA few VPCs → peering; dozens of VPCs plus on-prem → Transit Gateway."],
            ["Gateway endpoint vs interface endpoint?", "A **gateway endpoint** exists only for **S3 and DynamoDB**, is added as a route in route tables and is **free**. An **interface endpoint** is an ENI with a private IP in your subnet, powered by **PrivateLink**, works for most services and from on-prem over VPN/DX, but is billed per hour per AZ and per GB."],
            ["An instance in a private subnet cannot reach the internet. How do you debug?", "Check in order: the subnet's **route table** has `0.0.0.0/0` to a **NAT gateway**; the NAT is in a **public** subnet whose route table points to the **IGW**; the instance's **security group** allows outbound; the **NACLs** allow outbound and the ephemeral return ports inbound; DNS resolution is enabled. **Reachability Analyzer** and **Flow Logs** confirm where traffic stops."]
          ]
        },
        {
          id: "cloudfront-route53", t: "CloudFront & Route 53 routing policies", level: "mid",
          tldr: "CloudFront caches content at the edge; Route 53 is DNS with health checks and smart routing policies.",
          points: [
            "**CloudFront**: a CDN with edge locations and regional edge caches. Origins: S3, ALB, EC2, API Gateway, any HTTP server. Cache behaviours per path, TTLs, cache policies, invalidations.",
            "Lock S3 origins with **Origin Access Control (OAC)**, the successor to OAI, so the bucket stays private and only CloudFront can read it.",
            "Edge logic: **CloudFront Functions** (lightweight JS for headers, redirects, URL rewrites) vs **Lambda@Edge** (Node/Python, network access, longer runtime). Private content via **signed URLs or signed cookies**.",
            "Security at the edge: TLS with ACM certificates (in `us-east-1` for CloudFront), **AWS WAF**, and **Shield Standard** (DDoS protection, free).",
            "**Route 53**: authoritative DNS, domain registration, health checks, private hosted zones for VPCs. **Alias records** point to AWS resources, work at the zone apex and are free for queries to AWS targets.",
            "**Global Accelerator** gives two static anycast IPs and routes TCP/UDP over the AWS backbone; unlike CloudFront it does not cache."
          ],
          table: {
            title: "Route 53 routing policies",
            head: ["Policy", "What it does", "Use case"],
            rows: [
              ["Simple", "One record, one or more values, no health checks", "Single resource"],
              ["Weighted", "Split by weights (e.g. 90/10)", "Canary and blue/green releases"],
              ["Latency", "Answer with the Region of lowest latency", "Multi-Region active-active"],
              ["Failover", "Primary unless its health check fails, then secondary", "Active-passive DR"],
              ["Geolocation", "By user's continent/country/state", "Compliance, localised content"],
              ["Geoproximity", "By distance with an adjustable bias", "Shift traffic between Regions"],
              ["Multivalue answer", "Up to 8 healthy random records", "Simple client-side load spreading"],
              ["IP-based", "By client CIDR", "Route ISP or office ranges"]
            ]
          },
          tips: [
            "A **CNAME** cannot be used at the zone apex (`example.com`); an **Alias** record can.",
            "DNS failover is only as fast as the record's **TTL** plus health-check detection. Keep TTLs low (for example 60 s) on records you plan to fail over.",
            "Invalidations cost money and take time; use **versioned file names** (`app.3f9a.js`) for static assets instead."
          ],
          qa: [
            ["How does CloudFront improve performance and security?", "It **caches** content at edge locations close to users, so fewer requests reach the origin and latency drops. Even uncached (dynamic) requests benefit from persistent connections over the AWS backbone.\nSecurity: TLS termination, **WAF**, **Shield** DDoS protection, signed URLs/cookies, geo-restriction, and **OAC** to keep the S3 origin private."],
            ["Alias record vs CNAME?", "A **CNAME** maps a name to another name; it cannot be at the zone apex and queries are billed. An **Alias** is a Route 53 extension that points directly to AWS resources (ALB, CloudFront, S3 website, API Gateway), **works at the apex**, follows the target's IP changes automatically, and queries to AWS targets are free."],
            ["Latency vs geolocation routing?", "**Latency** routing sends each user to the Region that measured lowest latency for them; good for performance. **Geolocation** routes by where the user is (country/continent) regardless of latency; good for **legal or content rules**, such as keeping EU users in EU Regions. Geolocation needs a default record for unmatched locations."]
          ]
        }
      ]
    },
    {
      g: "Storage & databases",
      items: [
        {
          id: "s3", t: "S3: storage classes, lifecycle, versioning, security & hosting", level: "basic",
          tldr: "S3 is regional object storage with 11 nines of durability; pick a storage class by access pattern and lock it down with policies and encryption.",
          points: [
            "Objects live in **buckets** (globally unique names, regional data). Keys are flat; `/` is just part of the name. Designed for **99.999999999%** durability.",
            "**Strong read-after-write consistency** for all PUTs, overwrites, deletes and LISTs (since December 2020). Use **multipart upload** for large objects and parallel speed.",
            "**Versioning** keeps every version; deletes add a delete marker. Combine with **MFA Delete** or **Object Lock** (WORM, governance/compliance modes) for ransomware protection.",
            "**Lifecycle rules** transition objects to cheaper classes after N days and expire old objects, old noncurrent versions and incomplete multipart uploads.",
            "Encryption: **SSE-S3** is the default for all new objects; **SSE-KMS** adds key control and audit; **DSSE-KMS** double-layer; **SSE-C** customer-provided keys; or client-side encryption.",
            "Access: **Block Public Access** on by default, **ACLs disabled** by default (bucket owner enforced). Use IAM + **bucket policies**. **Presigned URLs** grant time-limited access to one object without sharing credentials.",
            "**Static website hosting** uses an HTTP-only website endpoint; for HTTPS and a custom domain, put **CloudFront with OAC** in front of a private bucket."
          ],
          table: {
            title: "Storage classes",
            head: ["Class", "Access pattern", "Min duration", "Retrieval"],
            rows: [
              ["Standard", "Frequent", "None", "Milliseconds"],
              ["Intelligent-Tiering", "Unknown / changing", "None", "Milliseconds (archive tiers optional)"],
              ["Standard-IA", "Infrequent, multi-AZ", "30 days", "Milliseconds, per-GB fee"],
              ["One Zone-IA", "Infrequent, re-creatable", "30 days", "Milliseconds, one AZ only"],
              ["Glacier Instant Retrieval", "Rare, needs instant access", "90 days", "Milliseconds"],
              ["Glacier Flexible Retrieval", "Archive", "90 days", "Minutes to hours"],
              ["Glacier Deep Archive", "Long-term compliance", "180 days", "Hours (up to ~48)"],
              ["Express One Zone", "Latency-critical, one AZ", "None", "Single-digit ms"]
            ]
          },
          code: [
            {
              title: "Lifecycle configuration",
              src: `{
  "Rules": [{
    "ID": "logs-tiering",
    "Filter": { "Prefix": "logs/" },
    "Status": "Enabled",
    "Transitions": [
      { "Days": 30,  "StorageClass": "STANDARD_IA" },
      { "Days": 90,  "StorageClass": "GLACIER_IR" },
      { "Days": 365, "StorageClass": "DEEP_ARCHIVE" }
    ],
    "Expiration": { "Days": 2555 },
    "NoncurrentVersionExpiration": { "NoncurrentDays": 30 },
    "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 7 }
  }]
}`
            },
            {
              title: "Bucket policy: CloudFront (OAC) read + TLS only",
              src: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontOAC",
      "Effect": "Allow",
      "Principal": { "Service": "cloudfront.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::acme-site/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::111122223333:distribution/E2ABCDEF123"
        }
      }
    },
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": ["arn:aws:s3:::acme-site", "arn:aws:s3:::acme-site/*"],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    }
  ]
}`
            },
            {
              title: "Presigned URLs with boto3",
              lang: "py",
              src: `import boto3

s3 = boto3.client("s3", region_name="eu-west-1")

# Let a browser download one object for 15 minutes
download_url = s3.generate_presigned_url(
    "get_object",
    Params={"Bucket": "acme-invoices", "Key": "2026/inv-1042.pdf"},
    ExpiresIn=900,
)

# Let a browser upload directly to S3 (no traffic through our servers)
upload_url = s3.generate_presigned_url(
    "put_object",
    Params={"Bucket": "acme-uploads", "Key": "user-42/avatar.png",
            "ContentType": "image/png"},
    ExpiresIn=300,
)`
            }
          ],
          tips: [
            "A presigned URL can never do more than the **signer** can, and it stops working when the signer's credentials expire (for a role session, that may be before `ExpiresIn`). SigV4 caps it at 7 days.",
            "Small objects in IA/Glacier classes can cost **more** because of minimum billable size, minimum duration and retrieval fees. Run S3 Storage Lens or Storage Class Analysis first.",
            "Once versioning is enabled it can only be **suspended**, never turned off."
          ],
          qa: [
            ["How would you choose an S3 storage class?", "By **access frequency** and **retrieval time** needed. Hot data → Standard. Unknown patterns → **Intelligent-Tiering**. Accessed monthly but needs instant reads → Standard-IA or Glacier Instant Retrieval. Archives → Glacier Flexible or **Deep Archive** (hours to restore).\nOne Zone-IA only for data you can re-create. Automate moves with **lifecycle rules**."],
            ["How do presigned URLs work and when do you use them?", "Your backend signs a URL with its credentials, an expiry and the exact operation (GET or PUT on one key). Anyone holding the URL can perform that one action until it expires.\nUse them for **direct browser uploads/downloads**, so large files never pass through your servers and the bucket stays private."],
            ["What consistency model does S3 have?", "**Strong read-after-write consistency** for all operations, including overwrites, deletes and list operations, at no extra cost. After a successful PUT, any subsequent GET or LIST sees the new data. There is no locking for concurrent writers: the last write wins, unless you use conditional writes."],
            ["How do you secure an S3 bucket?", "Keep **Block Public Access** on, keep ACLs disabled, grant access with **IAM roles** and a tight **bucket policy** (restrict to VPC endpoint or org with `aws:PrincipalOrgID`, deny non-TLS). Use **SSE-KMS** for sensitive data, enable **versioning** and **Object Lock** if needed, log with CloudTrail data events, and use **Macie** to find sensitive data."]
          ]
        },
        {
          id: "databases", t: "RDS vs Aurora vs DynamoDB, plus ElastiCache", level: "mid",
          tldr: "RDS and Aurora are managed relational databases; DynamoDB is serverless key-value/document; ElastiCache is an in-memory cache.",
          points: [
            "**RDS**: managed PostgreSQL, MySQL, MariaDB, Oracle, SQL Server, Db2. AWS handles backups (point-in-time restore), patching, Multi-AZ failover. You pick the instance size and storage.",
            "**Multi-AZ** = synchronous standby for **HA** (automatic failover, DNS name stays the same). **Read replicas** = asynchronous copies for **read scaling** (and cross-Region DR); they can be promoted.",
            "**Aurora**: MySQL/PostgreSQL-compatible, storage decoupled from compute, **6 copies across 3 AZs**, auto-growing storage, up to 15 low-lag replicas, fast failover, **Global Database** for cross-Region DR, and **Aurora Serverless v2** for automatic capacity scaling.",
            "**DynamoDB**: serverless NoSQL with single-digit ms latency at any scale. Design around access patterns: **partition key** (+ optional **sort key**), **GSIs/LSIs**, items up to 400 KB. On-demand or provisioned capacity.",
            "DynamoDB extras: eventually or strongly consistent reads, transactions, **Streams** (change data capture to Lambda), **TTL**, **global tables** (multi-Region active-active), **DAX** cache, PITR backups.",
            "**ElastiCache** (Valkey, Redis OSS, Memcached): in-memory cache for sessions, leaderboards, hot reads. Patterns: **lazy loading** (cache-aside) and **write-through**; always set a TTL."
          ],
          table: {
            head: ["", "RDS", "Aurora", "DynamoDB"],
            rows: [
              ["Model", "Relational (SQL)", "Relational (MySQL/PG compatible)", "Key-value / document"],
              ["Scaling writes", "Vertical (bigger instance)", "Vertical; Serverless v2 auto", "Horizontal, automatic partitions"],
              ["Read scaling", "Read replicas (async)", "Up to 15 replicas, shared storage", "Built in; DAX for microseconds"],
              ["HA", "Multi-AZ standby", "6-way storage across 3 AZs, fast failover", "Multi-AZ by default"],
              ["Multi-Region", "Cross-Region read replica", "Global Database", "Global tables (active-active)"],
              ["Best for", "Classic apps, joins, existing engines", "High-throughput relational, HA", "Huge scale, known access patterns, serverless"]
            ]
          },
          code: {
            title: "DynamoDB single-table query (CLI)",
            lang: "bash",
            src: `# PK = CUSTOMER#<id>, SK = ORDER#<date>: fetch one customer's 2026 orders
aws dynamodb query \\
  --table-name shop \\
  --key-condition-expression "PK = :pk AND begins_with(SK, :sk)" \\
  --expression-attribute-values '{":pk":{"S":"CUSTOMER#42"},":sk":{"S":"ORDER#2026"}}' \\
  --consistent-read \\
  --no-scan-index-forward \\
  --limit 20`
          },
          tips: [
            "A Multi-AZ standby in the classic setup does **not** serve reads. Read scaling comes from read replicas (or a Multi-AZ DB *cluster*, which has two readable standbys).",
            "Avoid DynamoDB `Scan` in hot paths; design keys and GSIs so every access pattern is a `Query` or `GetItem`. Hot partition keys cause throttling.",
            "Use **RDS Proxy** in front of RDS/Aurora when many Lambda functions open connections."
          ],
          qa: [
            ["Multi-AZ vs read replicas?", "**Multi-AZ** is for **availability**: a synchronous standby in another AZ with automatic failover and the same endpoint. **Read replicas** are for **read scaling**: asynchronous copies with their own endpoints that apps read from, and they can be cross-Region and promoted manually for DR.\nProduction usually uses both."],
            ["RDS vs Aurora?", "Both are managed relational databases. **Aurora** separates compute from a distributed storage layer (6 copies across 3 AZs), so it gets faster failover, low replica lag, auto-growing storage, Global Database and Serverless v2. It costs more per hour than RDS.\nPick RDS for small or cost-sensitive workloads or engines Aurora lacks (Oracle, SQL Server); Aurora for high-throughput, high-availability MySQL/PostgreSQL."],
            ["When would you choose DynamoDB over a relational database?", "When access patterns are **known and key-based**, scale is large or spiky, and you want **serverless** operations with predictable ms latency: sessions, carts, IoT, user profiles, gaming state. I would stay relational for ad-hoc queries, complex joins, reporting and strong multi-row constraints."],
            ["Explain lazy loading vs write-through caching.", "**Lazy loading (cache-aside)**: read the cache; on a miss, read the DB and populate the cache. Only requested data is cached, but the first read is slow and data can be stale. **Write-through**: write to the cache whenever you write to the DB, so the cache is always fresh, but you cache data that may never be read. Combine them and always set a **TTL**."]
          ]
        }
      ]
    },
    {
      g: "Serverless & integration",
      items: [
        {
          id: "lambda-apigw", t: "Lambda & API Gateway", level: "mid",
          tldr: "Lambda runs functions on events and bills per ms; API Gateway turns them (or any backend) into managed HTTP and WebSocket APIs.",
          points: [
            "Limits to remember: memory **128 MB–10,240 MB** (CPU scales with memory, ~1 vCPU at 1,769 MB), `/tmp` 512 MB–10,240 MB, payload **6 MB** sync / **1 MB** async, 250 MB unzipped package (10 GB container image), default **1,000** concurrent executions per Region. Max timeout was famously **15 minutes**; the current Lambda quotas page lists **1,800 s (30 min)**, so state the number and say you would confirm it.",
            "Invocation types: **synchronous** (API Gateway, ALB; caller waits), **asynchronous** (S3, SNS, EventBridge; Lambda queues and retries twice, then sends to a DLQ or failure destination), **event source mapping** (Lambda polls SQS, Kinesis, DynamoDB Streams, MSK in batches).",
            "**Cold start**: creating a new execution environment, downloading code and running init. Larger packages, VPC-heavy init and JVM runtimes make it worse. Fixes: smaller packages, init outside the handler, **provisioned concurrency**, **SnapStart** (Java, Python, .NET).",
            "**Reserved concurrency** caps a function and guarantees it that share; **provisioned concurrency** keeps environments pre-initialised (costs money). Throttled sync calls return 429.",
            "**API Gateway** flavours: **REST API** (usage plans, API keys, caching, request validation, WAF), **HTTP API** (cheaper, faster, JWT authorizers), **WebSocket API**. Integration timeout default 29 s; payload 10 MB.",
            "Auth options: IAM (SigV4), Cognito user pools, **Lambda authorizers**, JWT authorizers (HTTP API). Throttling via stage/method limits and usage plans."
          ],
          code: [
            {
              title: "Python handler: init outside, idempotent work inside",
              lang: "py",
              src: `import json
import os
import boto3

# Runs once per execution environment (cold start), reused on warm calls
table = boto3.resource("dynamodb").Table(os.environ["TABLE"])

def handler(event, context):
    body = json.loads(event.get("body") or "{}")
    order_id = body["orderId"]
    table.put_item(
        Item={"PK": f"ORDER#{order_id}", "status": "NEW"},
        ConditionExpression="attribute_not_exists(PK)",   # idempotent on retry
    )
    return {"statusCode": 201,
            "headers": {"Content-Type": "application/json"},
            "body": json.dumps({"orderId": order_id})}`
            },
            {
              title: "How much concurrency will I need? (Little's law)",
              lang: "py",
              src: `# Little's law: concurrency = request rate x average duration
def concurrency(rps, duration_ms):
    return rps * duration_ms / 1000

for rps, ms in [(100, 200), (1000, 200), (1000, 3000), (5000, 250)]:
    need = concurrency(rps, ms)
    status = "OK" if need <= 1000 else "THROTTLED at default 1,000"
    print(f"{rps:>5} req/s x {ms:>4} ms = {need:>6.0f} concurrent -> {status}")`,
              out: `  100 req/s x  200 ms =     20 concurrent -> OK
 1000 req/s x  200 ms =    200 concurrent -> OK
 1000 req/s x 3000 ms =   3000 concurrent -> THROTTLED at default 1,000
 5000 req/s x  250 ms =   1250 concurrent -> THROTTLED at default 1,000`
            }
          ],
          tips: [
            "Async and stream sources **retry**, so handlers must be **idempotent** (conditional writes, idempotency keys).",
            "A Lambda in a VPC needs a NAT gateway or VPC endpoints to reach AWS APIs or the internet.",
            "For SQS triggers, set the queue's visibility timeout to at least **6× the function timeout** and use partial batch responses (`ReportBatchItemFailures`)."
          ],
          qa: [
            ["What is a Lambda cold start and how do you reduce it?", "A **cold start** happens when Lambda must create a new execution environment: start the micro-VM, load the runtime and code, and run init code. It adds from tens of milliseconds to seconds.\nReduce it with smaller deployment packages, lighter frameworks, initialising clients outside the handler, more memory (more CPU), **SnapStart** for Java/Python/.NET, or **provisioned concurrency** for latency-critical paths."],
            ["Reserved vs provisioned concurrency?", "**Reserved concurrency** sets aside part of the Region's pool for one function and also **caps** it; it is free. **Provisioned concurrency** keeps a number of environments **already initialised** to remove cold starts; you pay for it while configured. You can use both together."],
            ["REST API vs HTTP API in API Gateway?", "**HTTP APIs** are cheaper and lower latency, with JWT authorizers, CORS and Lambda/HTTP integrations — good for most new APIs. **REST APIs** add API keys and **usage plans**, response **caching**, request validation, mapping templates, WAF and private endpoints. Choose REST when you need those features."],
            ["Your Lambda-backed API is returning 429s and 502s under load. What do you check?", "**429**: Lambda throttling (account or reserved concurrency) or API Gateway throttles/usage plans; raise quotas, add reserved concurrency, or queue the work. **502**: the integration failed or returned a malformed response (wrong proxy response shape, unhandled exception). **504**: the 29 s integration timeout. CloudWatch metrics `Throttles`, `ConcurrentExecutions`, `Errors` and X-Ray traces show which."]
          ],
          hood: {
            impl: "Each execution environment is a Firecracker micro-VM that handles one request at a time and is reused while warm.",
            diagram: `request ─► Lambda service ─► warm env free? ── yes ──► INVOKE handler
                                  │                         (ms)
                                  no
                                  ▼
 ┌───────────────── COLD START ──────────────────┐
 │ 1. start micro-VM (Firecracker)               │
 │ 2. download code / image layers               │
 │ 3. start runtime (Python, Node, JVM…)         │
 │ 4. run INIT code (imports, SDK clients)       │
 └──────────────────────┬────────────────────────┘
                        ▼
                 INVOKE handler ─► env stays warm for later requests
  provisioned concurrency / SnapStart move steps 1–4 before traffic`,
            points: [
              "Concurrency equals the number of environments busy at once; one environment never processes two requests in parallel (except Lambda Managed Instances, which allows multi-concurrency).",
              "Lambda can scale each function by 1,000 environments every 10 seconds, up to the account limit.",
              "Environments are recycled after a while even if busy, so never rely on in-memory state across invocations."
            ]
          }
        },
        {
          id: "messaging", t: "SQS vs SNS vs EventBridge vs Kinesis", level: "mid",
          tldr: "Queues decouple producers from one consumer group, topics fan out, buses route events by content, and streams keep ordered, replayable records.",
          points: [
            "**SQS Standard**: nearly unlimited throughput, **at-least-once** delivery, best-effort order. **FIFO**: ordered per `MessageGroupId`, exactly-once processing with deduplication, 300 TPS per action (3,000 msg/s with batching), more with high-throughput mode.",
            "SQS mechanics: consumers **poll**; a received message is hidden for the **visibility timeout** (default 30 s) and must be deleted after success; **long polling** up to 20 s; retention 1 min–14 days (default 4); max message 1 MiB; failures go to a **DLQ** after `maxReceiveCount`.",
            "**SNS**: pub/sub **push** to many subscribers (SQS, Lambda, HTTP, email, SMS, Firehose) with **filter policies**. Standard or FIFO topics. **SNS → multiple SQS queues** is the classic fan-out.",
            "**EventBridge**: serverless event bus. Rules match on **event content** and route to 20+ target types; receives AWS service events and SaaS partner events; schema registry, **archive & replay**, **Pipes** (source → filter → enrich → target) and **Scheduler**.",
            "**Kinesis Data Streams**: ordered records per **shard** (by partition key), multiple consumers read the same data, **replay** within retention (24 h default, up to 365 days). Per shard: 1 MB/s or 1,000 records/s in, 2 MB/s out. On-demand or provisioned capacity.",
            "**Amazon Data Firehose** loads streams into S3, Redshift, OpenSearch and others with buffering and transformation. **Amazon MSK** is managed Kafka when you need the Kafka API."
          ],
          table: {
            head: ["", "SQS", "SNS", "EventBridge", "Kinesis Data Streams"],
            rows: [
              ["Pattern", "Queue (point-to-point)", "Pub/sub push", "Event bus with routing", "Ordered stream / log"],
              ["Delivery", "Consumers poll", "Push to subscribers", "Push to targets", "Consumers pull by shard"],
              ["Ordering", "FIFO queues only", "FIFO topics only", "Not guaranteed", "Per shard (partition key)"],
              ["Replay", "No (deleted after processing)", "No", "Archive & replay", "Yes, within retention"],
              ["Filtering", "No (consumer side)", "Attribute/body filter policies", "Rich content patterns", "Consumer side"],
              ["Best for", "Buffer work, smooth spikes", "Fan-out notifications", "Decoupled event-driven apps, SaaS/AWS events", "Real-time analytics, clickstreams, logs"]
            ]
          },
          code: {
            title: "EventBridge rule pattern: route only big EU orders",
            src: `{
  "source": ["com.acme.orders"],
  "detail-type": ["OrderPlaced"],
  "detail": {
    "region": ["eu-west-1", "eu-central-1"],
    "total": [{ "numeric": [">=", 1000] }],
    "customer": { "tier": [{ "anything-but": ["internal"] }] }
  }
}`
          },
          tips: [
            "Standard SQS can deliver a message **twice**; make consumers idempotent.",
            "If processing takes longer than the visibility timeout, another consumer will get the same message. Extend it with `ChangeMessageVisibility` for long jobs.",
            "One hot partition key in Kinesis overloads a single shard while others sit idle."
          ],
          qa: [
            ["SQS vs SNS?", "**SQS** is a **queue**: messages are stored until a consumer **pulls** and deletes them; each message is processed by one consumer. **SNS** is a **topic**: it **pushes** each message to every subscriber right away and does not store it.\nCombine them for fan-out: SNS topic → several SQS queues, so each service gets its own durable copy."],
            ["SNS vs EventBridge?", "Both are pub/sub. **SNS** is built for high-throughput, low-latency fan-out with simple attribute or body filters. **EventBridge** offers richer **content-based routing**, many AWS-service and SaaS sources, schema discovery, archive & replay, and input transformation, at somewhat higher latency and lower default throughput. For decoupling microservices around business events, I start with EventBridge."],
            ["When would you choose Kinesis over SQS?", "When I need **ordering per key**, **multiple independent consumers** reading the same data, or **replay** — for example clickstreams, metrics or CDC that both a real-time dashboard and an S3 archiver consume. SQS is better for a work queue where each task is processed once and then deleted."],
            ["What is a visibility timeout and what is a DLQ?", "After a consumer receives a message, SQS hides it for the **visibility timeout**. If the consumer deletes it in time, it's done; otherwise it reappears for another try. After `maxReceiveCount` failed receives, SQS moves it to a **dead-letter queue**, so poison messages stop blocking work and can be inspected and redriven."]
          ]
        }
      ]
    },
    {
      g: "Operations & architecture",
      items: [
        {
          id: "observability", t: "CloudWatch, CloudTrail & friends", level: "basic",
          tldr: "CloudWatch answers \"how is my system behaving?\"; CloudTrail answers \"who called which API, and when?\".",
          points: [
            "**CloudWatch Metrics**: built-in service metrics (EC2 basic monitoring every 5 min, detailed every 1 min) plus custom metrics. EC2 memory and disk usage need the **CloudWatch agent**.",
            "**CloudWatch Alarms** watch a metric (or a metric math expression or composite of alarms) and trigger SNS, Auto Scaling or EC2 actions.",
            "**CloudWatch Logs**: log groups/streams, retention settings, **Logs Insights** queries, metric filters, subscription filters to Lambda/Firehose. **Container Insights** and **Application Signals** add higher-level views.",
            "**CloudTrail**: records API calls (who, what, when, from where). **Event history** keeps 90 days of management events for free; create a **trail** to store events in S3 long term (org trail for all accounts). Data events (S3 object, Lambda invoke) are opt-in and billed.",
            "Related: **AWS Config** (resource configuration history and compliance rules), **X-Ray** (distributed tracing), **GuardDuty** (threat detection), **Security Hub** (findings in one place).",
            "Events from all of these can go to **EventBridge** for automated responses (for example, auto-remediate a public bucket)."
          ],
          table: {
            head: ["Service", "Answers", "Example"],
            rows: [
              ["CloudWatch", "Performance and health", "CPU > 80% for 5 min → alarm"],
              ["CloudTrail", "Who did what (API audit)", "Who deleted this security group?"],
              ["AWS Config", "What did the resource look like, is it compliant?", "Was this bucket public last Tuesday?"],
              ["X-Ray", "Where is latency in a request path?", "Slow DynamoDB call inside a Lambda"]
            ]
          },
          code: {
            title: "Logs Insights: top error messages in the last hour",
            lang: "text",
            src: `fields @timestamp, @message
| filter @message like /ERROR/
| parse @message "ERROR * -" as errorType
| stats count(*) as hits by errorType
| sort hits desc
| limit 10`
          },
          tips: [
            "Set **log retention**; the default is never expire, and log storage quietly becomes a large cost.",
            "Protect trails: send to a separate logging account, enable log file validation and SSE-KMS, and alarm on `StopLogging`."
          ],
          qa: [
            ["CloudWatch vs CloudTrail?", "**CloudWatch** is monitoring: metrics, logs, alarms and dashboards about how resources and apps **perform**. **CloudTrail** is auditing: a record of every **API call** with identity, time, source IP and parameters.\nHigh CPU → CloudWatch. \"Who terminated this instance?\" → CloudTrail."],
            ["How do you monitor memory usage on EC2?", "EC2 metrics come from the hypervisor, so they include CPU, network and disk I/O but **not memory or disk-space usage**. Install the **CloudWatch agent** (configured via SSM Parameter Store) to publish them as custom metrics, then alarm on them."],
            ["How would you detect and respond to someone making an S3 bucket public?", "Prevent first with account-level **Block Public Access** and an SCP. Detect with **AWS Config** rules or **Security Hub/GuardDuty** findings, or an **EventBridge** rule on the `PutBucketPolicy`/`PutBucketAcl` CloudTrail events. Respond automatically with a Lambda or SSM Automation that reverts the change and notifies the team."]
          ]
        },
        {
          id: "iac", t: "Infrastructure as Code: CloudFormation, CDK & Terraform", level: "mid",
          tldr: "Describe infrastructure in versioned code, review changes as diffs, and let a tool create, update and roll back resources.",
          points: [
            "**CloudFormation**: AWS-native YAML/JSON templates deployed as **stacks**. Features: parameters, outputs, intrinsic functions (`!Ref`, `!GetAtt`, `!Sub`), **change sets** (preview), automatic **rollback**, **drift detection**, **StackSets** (many accounts/Regions), nested stacks.",
            "**CDK**: write infrastructure in TypeScript, Python, Java, C# or Go; `cdk synth` produces CloudFormation. Constructs: **L1** (raw `Cfn*`), **L2** (sensible defaults, `grant*` helpers), **L3** patterns.",
            "**Terraform**: HCL, multi-cloud, provider ecosystem. Keeps a **state file**; `plan` shows the diff, `apply` makes it. Store state remotely (S3 backend with native lock file in recent versions) and never edit it by hand.",
            "Common practices: one stack per lifecycle/team boundary, separate environments, code review on plans/change sets, CI/CD pipelines, policy-as-code (cfn-guard, OPA/Checkov), and no manual console changes.",
            "Protect stateful resources: `DeletionPolicy: Retain`/`Snapshot` in CloudFormation, `prevent_destroy` in Terraform, termination protection on stacks."
          ],
          table: {
            head: ["", "CloudFormation", "CDK", "Terraform"],
            rows: [
              ["Language", "YAML / JSON", "TS, Python, Java, C#, Go", "HCL"],
              ["Clouds", "AWS", "AWS (via CloudFormation)", "Multi-cloud + SaaS"],
              ["State", "Managed by AWS in the stack", "Managed by CloudFormation", "State file you store and lock"],
              ["Preview", "Change sets", "`cdk diff`", "`terraform plan`"],
              ["Rollback on failure", "Automatic", "Automatic", "No automatic rollback; re-apply"]
            ]
          },
          code: [
            {
              title: "CloudFormation: versioned, encrypted bucket that survives stack deletion",
              lang: "yaml",
              src: `AWSTemplateFormatVersion: "2010-09-09"
Parameters:
  Env:
    Type: String
    AllowedValues: [dev, prod]
Resources:
  DataBucket:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain
    UpdateReplacePolicy: Retain
    Properties:
      BucketName: !Sub "acme-data-\${Env}-\${AWS::AccountId}"
      VersioningConfiguration: { Status: Enabled }
      BucketEncryption:
        ServerSideEncryptionConfiguration:
          - ServerSideEncryptionByDefault: { SSEAlgorithm: aws:kms }
            BucketKeyEnabled: true
      PublicAccessBlockConfiguration:
        BlockPublicAcls: true
        BlockPublicPolicy: true
        IgnorePublicAcls: true
        RestrictPublicBuckets: true
Outputs:
  BucketArn:
    Value: !GetAtt DataBucket.Arn`
            },
            {
              title: "CDK (TypeScript): queue + function with least-privilege grant",
              lang: "ts",
              src: `import { Stack, StackProps, Duration } from "aws-cdk-lib";
import * as sqs from "aws-cdk-lib/aws-sqs";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { SqsEventSource } from "aws-cdk-lib/aws-lambda-event-sources";
import { Construct } from "constructs";

export class OrdersStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);
    const dlq = new sqs.Queue(this, "OrdersDlq");
    const queue = new sqs.Queue(this, "Orders", {
      visibilityTimeout: Duration.seconds(180),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 5 },
    });
    const fn = new lambda.Function(this, "Worker", {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: "app.handler",
      code: lambda.Code.fromAsset("src"),
      timeout: Duration.seconds(30),
    });
    fn.addEventSource(new SqsEventSource(queue, { batchSize: 10 }));
    queue.grantConsumeMessages(fn); // L2 helper writes the IAM policy
  }
}`
            }
          ],
          tips: [
            "Changing some properties (for example a bucket name or RDS identifier) **replaces** the resource. Always read the change set or plan for `Replacement: True` / `forces replacement`.",
            "Terraform state can contain secrets; encrypt the backend and restrict access to it."
          ],
          qa: [
            ["CloudFormation vs Terraform?", "**CloudFormation** is AWS-native: AWS keeps the state, failed updates **roll back automatically**, and new AWS features are often supported early. **Terraform** is **multi-cloud** with a huge provider ecosystem and readable plans, but you manage the **state file** and locking yourself.\nAWS-only shops often use CloudFormation/CDK; multi-cloud or platform teams often use Terraform."],
            ["What is drift and how do you handle it?", "**Drift** is when real resources differ from the code because someone changed them by hand. CloudFormation **drift detection** and `terraform plan` reveal it. Fix by updating the code to match (if the change was right) or re-applying the code; prevent it with least-privilege console access and SCPs."]
          ]
        },
        {
          id: "well-architected-dr", t: "Well-Architected pillars, high availability & disaster recovery", level: "adv",
          tldr: "Six pillars guide design reviews; HA keeps you up through AZ failures, DR gets you back after a Region-level disaster within your RTO/RPO.",
          points: [
            "Six pillars: **Operational Excellence** (IaC, small reversible changes, runbooks), **Security** (identity, traceability, encryption, least privilege), **Reliability** (recover automatically, scale horizontally, test recovery), **Performance Efficiency** (right resources, go global), **Cost Optimization** (pay for what you use, measure), **Sustainability** (maximise utilisation, managed services).",
            "**RPO** (recovery point objective): how much data you can lose, measured in time. **RTO** (recovery time objective): how long you can be down. Lower values cost more.",
            "**High availability** inside a Region: multi-AZ everything — ALB + ASG across AZs, RDS Multi-AZ/Aurora, NAT per AZ, stateless app servers, health checks and auto-healing.",
            "DR strategies, in rising cost: **backup & restore** (hours), **pilot light** (core data replicated, compute off; tens of minutes), **warm standby** (scaled-down full copy running; minutes), **multi-site active/active** (near zero).",
            "Tools: **AWS Backup** (central policies, cross-Region/account copies), S3 Cross-Region Replication, Aurora Global Database, DynamoDB global tables, **AWS Elastic Disaster Recovery** (block-level replication of servers), Route 53 failover records, Application Recovery Controller.",
            "A DR plan that has never been tested is a hope. Run game days, use **AWS Fault Injection Service**, and automate failover runbooks."
          ],
          table: {
            title: "DR strategies",
            head: ["Strategy", "What runs in the DR Region", "RPO", "RTO", "Cost"],
            rows: [
              ["Backup & restore", "Only backups (snapshots, S3 copies)", "Hours", "Hours", "\$"],
              ["Pilot light", "Data replicated live; app servers off or minimal", "Minutes", "Tens of minutes", "\$\$"],
              ["Warm standby", "Full stack running at reduced size", "Seconds–minutes", "Minutes", "\$\$\$"],
              ["Multi-site active/active", "Full stack serving traffic in both", "Near zero", "Near zero", "\$\$\$\$"]
            ]
          },
          tips: [
            "**Multi-AZ is HA, not DR.** It does not protect against a Region outage, accidental deletion or corruption, which replicate instantly. You still need point-in-time backups.",
            "Keep backups in a **separate account** with vault lock so compromised production credentials cannot delete them."
          ],
          qa: [
            ["Name the six pillars of the Well-Architected Framework.", "**Operational Excellence, Security, Reliability, Performance Efficiency, Cost Optimization and Sustainability.** Sustainability was added in 2021 as the sixth. The framework comes with design principles per pillar and the Well-Architected Tool for reviews."],
            ["Explain RTO vs RPO with an example.", "**RPO** is the maximum acceptable **data loss**: with hourly backups, RPO is up to 1 hour. **RTO** is the maximum acceptable **downtime**: if restoring takes 4 hours, RTO is 4 hours.\nA payments system may need RPO ≈ 0 and RTO of minutes (warm standby or active/active); an internal wiki can live with backup & restore."],
            ["Pilot light vs warm standby?", "In **pilot light**, only the core — mainly the **data** — is replicated and running; servers are off or tiny and must be started and scaled during failover. In **warm standby**, a **complete but smaller** copy of the whole stack is already running and can take traffic immediately, then scale up. Warm standby costs more but recovers faster and is easier to test."],
            ["How would you design a multi-Region active/active application?", "Route users with Route 53 **latency** routing (or Global Accelerator) and health checks. Keep app tiers stateless in each Region. Use multi-Region data: **DynamoDB global tables** or **Aurora Global Database** (one writer, with write forwarding or fast promotion). Replicate S3 with CRR. Handle **conflicts** (last-writer-wins or region-pinned writes), idempotency, and test Region evacuation regularly."]
          ],
          hood: {
            impl: "Each DR strategy moves more of the stack from \"restore later\" to \"already running\" in the recovery Region, trading money for lower RTO/RPO.",
            diagram: `  cost ▲
       │                                ┌─────────────────┐
       │                                │ Multi-site      │ RTO/RPO ≈ 0
       │                      ┌─────────┴───────┐         │
       │                      │ Warm standby    │ minutes │
       │            ┌─────────┴───────┐         ├─────────┘
       │            │ Pilot light     │ 10s of  │
       │  ┌─────────┴───────┐         │ minutes │
       │  │ Backup & restore│ hours   ├─────────┘
       │  │                 ├─────────┘
       └──┴─────────────────┴──────────────────────────────► speed
  Region A (primary)   ──replication──►   Region B (recovery)
  ALB+ASG+DB (full)       snapshots | live data | scaled copy | full copy`,
            points: [
              "Fail over with Route 53 failover records or Application Recovery Controller routing controls; do not depend on control-plane actions in the failing Region.",
              "Pre-provision quotas, AMIs and IaC in the recovery Region so that scaling up is not blocked during the incident."
            ]
          }
        },
        {
          id: "design", t: "Design scenarios: 3-tier web app & serverless API", level: "adv",
          tldr: "Talk through layers, HA, security, scaling, cost and failure modes, naming the AWS service and the reason for each choice.",
          points: [
            "**3-tier web app**: Route 53 → CloudFront (+ WAF) → **ALB** in public subnets → **ASG/ECS** in private app subnets across 2–3 AZs → **Aurora/RDS Multi-AZ** in private data subnets, **ElastiCache** for sessions/hot reads, **S3** for static assets and uploads.",
            "Security: SG chaining (ALB SG → app SG → DB SG), secrets in **Secrets Manager**, KMS encryption at rest, TLS everywhere, IAM roles for instances/tasks, no SSH (Session Manager), CloudTrail + GuardDuty.",
            "Scaling and resilience: stateless app tier (sessions in ElastiCache/DynamoDB), target-tracking scaling, read replicas, CloudFront caching, SQS for slow background jobs, backups + cross-Region copies for DR.",
            "**Serverless API**: Route 53 → (CloudFront) → **API Gateway** (Cognito/JWT auth, throttling, WAF) → **Lambda** → **DynamoDB**; S3 + presigned URLs for files; **EventBridge/SQS** for async side effects; Step Functions for multi-step workflows.",
            "Serverless trade-offs: scales to zero and pay-per-use, little ops; but watch cold starts, concurrency limits, 29 s API timeout, per-request cost at very high steady load, and design for idempotency and retries.",
            "Always close with **observability** (CloudWatch dashboards, alarms, X-Ray), **IaC + CI/CD**, and a **cost** estimate."
          ],
          table: {
            title: "Same requirement, two designs",
            head: ["Concern", "3-tier on EC2/ECS", "Serverless"],
            rows: [
              ["Compute", "ASG or ECS service behind ALB", "Lambda behind API Gateway"],
              ["Data", "Aurora/RDS + ElastiCache", "DynamoDB (+ DAX)"],
              ["Scaling", "Target tracking, minutes", "Per request, seconds; concurrency limits"],
              ["Idle cost", "Minimum instances always on", "Near zero"],
              ["Ops work", "AMIs/images, patching, capacity", "Mostly code, config and quotas"],
              ["Good when", "Steady load, long requests, existing apps", "Spiky load, event-driven, small team"]
            ]
          },
          code: {
            title: "Serverless API skeleton (AWS SAM)",
            lang: "yaml",
            src: `AWSTemplateFormatVersion: "2010-09-09"
Transform: AWS::Serverless-2016-10-31
Globals:
  Function:
    Runtime: python3.12
    Timeout: 10
    MemorySize: 512
    Tracing: Active
Resources:
  OrdersTable:
    Type: AWS::DynamoDB::Table
    Properties:
      BillingMode: PAY_PER_REQUEST
      AttributeDefinitions: [{ AttributeName: PK, AttributeType: S }]
      KeySchema: [{ AttributeName: PK, KeyType: HASH }]
  CreateOrder:
    Type: AWS::Serverless::Function
    Properties:
      Handler: app.handler
      CodeUri: src/
      Environment:
        Variables: { TABLE: !Ref OrdersTable }
      Policies:
        - DynamoDBCrudPolicy: { TableName: !Ref OrdersTable }
      Events:
        Api:
          Type: HttpApi
          Properties: { Path: /orders, Method: post }`
          },
          tips: [
            "Clarify requirements first: users and RPS, read/write ratio, latency target, data size, RTO/RPO, compliance and budget. Numbers drive the design.",
            "Name the **failure modes** before the interviewer does: AZ outage, database failover, throttling, retry storms, poison messages, cold starts."
          ],
          qa: [
            ["Design a highly available 3-tier web application on AWS.", "Front door: **Route 53** and **CloudFront** with **WAF**, static assets from **S3** via OAC. Web/app tier: **ALB** in public subnets, **ASG or ECS on Fargate** in private subnets across **3 AZs**, stateless with sessions in **ElastiCache**. Data: **Aurora** Multi-AZ with a reader for reads, secrets in **Secrets Manager**. Egress via a NAT gateway per AZ, S3 via a gateway endpoint.\nScale with target tracking, monitor with CloudWatch alarms and X-Ray, deploy with IaC and blue/green, and add AWS Backup with cross-Region copies for DR."],
            ["Design a serverless REST API for an order service.", "**API Gateway HTTP API** with a **JWT authorizer** (Cognito), routes to **Lambda** functions, data in **DynamoDB** (on-demand, keys based on access patterns, conditional writes for idempotency). After an order is saved, emit an **EventBridge** event; downstream consumers (email, inventory) subscribe via rules, with **SQS + DLQ** buffers in front of slow ones. Files via **S3 presigned URLs**. Observability with structured logs, X-Ray and alarms on errors, throttles and DLQ depth."],
            ["Your monolith on one EC2 instance keeps going down under load. What's your migration plan?", "Quick wins first: put an **ALB** in front, bake an **AMI** or container image, run in an **ASG across 2 AZs**, move the DB to **RDS Multi-AZ**, move static files to **S3 + CloudFront** and sessions to **ElastiCache**. Then add caching and **SQS** for slow tasks. Only then consider splitting services or going serverless where it pays off."],
            ["How would you handle a sudden 10× traffic spike on the serverless design?", "Check limits ahead of time: **Lambda concurrency** (raise the account quota, reserved concurrency for critical functions), **API Gateway** throttles, DynamoDB **on-demand** throughput (pre-warm or switch mode ahead of a known event). Put **SQS** between the API and slow work to absorb bursts, cache GETs in CloudFront or API Gateway, and set alarms on throttles."]
          ]
        }
      ]
    }
  ]
});
