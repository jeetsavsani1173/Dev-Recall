/* Dev Recall — Authentication & Authorization interview cheat sheet.
   Sources consulted: OWASP Cheat Sheet Series (Password Storage, Session Management, Authentication,
   JWT, Authorization, Credential Stuffing), RFC 6749, RFC 6238/4226, RFC 7519, RFC 7636, RFC 8628,
   RFC 8725, RFC 9700 (OAuth 2.0 Security BCP), the OAuth 2.1 draft, OpenID Connect Core 1.0,
   W3C WebAuthn, NIST SP 800-63B, MDN (cookies, Web Authentication API), Node.js crypto docs, and
   common question lists (roadmap.sh, GeeksforGeeks, InterviewBit). Written in our own words. Every
   snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "auth",
  module: "backend",
  title: "Authentication & Authorization",
  sub: "Passwords, sessions, JWT, OAuth 2.0/OIDC, SSO, MFA, passkeys and access-control models",
  lang: "js",
  intro: "Every backend and system-design interview touches auth. Interviewers check that you can **tell authentication from authorization**, store passwords safely, choose between sessions and JWTs, explain OAuth 2.0 and OpenID Connect flows step by step, and spot classic attacks. The Node snippets build the primitives by hand (scrypt, HMAC-signed JWTs, PKCE, TOTP) so you can explain what libraries do for you. In real code, use a vetted library for each of them.",
  quick: [
    "**Authentication** = who are you (login, token check). **Authorization** = what may you do (permissions). Fail authn → `401`, fail authz → `403`.",
    "Never store passwords: store a **slow, salted hash**. OWASP order: Argon2id (19 MiB, t=2, p=1) → scrypt (N=2^17, r=8, p=1) → bcrypt (cost ≥ 10, 72-byte limit) → PBKDF2-SHA256 (600k iterations, for FIPS).",
    "**Salt** is unique per user and stored next to the hash. **Pepper** is one secret kept outside the DB (vault/KMS). Compare hashes in constant time.",
    "**Sessions**: random ID in an `HttpOnly; Secure; SameSite` cookie, state on the server, instant logout. **JWT**: signed, self-contained claims, no lookup, hard to revoke.",
    "A JWT is `base64url(header).base64url(payload).signature`. It is **signed, not encrypted**: anyone can read the payload. Always check `alg`, signature, `exp`, `iss`, `aud`.",
    "**HS256** = one shared secret signs and verifies. **RS256/ES256** = private key signs, public key (JWKS, picked by `kid`) verifies. Use asymmetric when many services verify.",
    "Short-lived **access token** (5–15 min) + long-lived **refresh token** stored server-side. **Rotate** the refresh token on every use and revoke the whole family on reuse.",
    "Browser token storage: `localStorage` is readable by any XSS. Prefer `HttpOnly` cookies (plus CSRF defence) or a **BFF** that keeps tokens on the server.",
    "OAuth 2.0 is **delegated authorization** (access tokens for APIs). OIDC adds **authentication** on top: the `openid` scope and an **ID token** about the user.",
    "OAuth roles: resource owner, client, authorization server, resource server. Use **authorization code + PKCE** for user logins, **client credentials** for service-to-service, **device flow** for TVs/CLIs.",
    "Implicit and password grants are deprecated (RFC 9700 BCP); OAuth 2.1 removes them and makes PKCE mandatory plus exact redirect-URI matching.",
    "**SSO** = log in once at an IdP, use many apps. **SAML** = XML assertions, enterprise web SSO. **OIDC** = JSON/JWT, web + mobile + APIs.",
    "**TOTP** = HMAC(secret, floor(time/30)) truncated to 6 digits. **Passkeys/WebAuthn** = per-site key pairs, phishing-resistant because the browser binds them to the origin.",
    "Machines: **API keys** (store only a hash, scope them, rotate), **HMAC request signing**, **mTLS** (both sides present certificates), OAuth client credentials.",
    "**RBAC** = permissions via roles. **ABAC** = rules on attributes (dept, time, owner). **ReBAC** = relationships graph (Google Zanzibar). Deny by default, check on the server, least privilege.",
    "Classic attacks: **credential stuffing** (rate limit + MFA + breached-password check), **session fixation** (new session ID at login), **JWT `alg: none`/alg confusion** (pin the algorithm)."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "authn-vs-authz", t: "Authentication vs authorization", level: "basic",
          tldr: "Authentication proves identity; authorization decides what that identity may do, on every request.",
          points: [
            "**Authentication (authn)** verifies a claim of identity using factors: something you **know** (password), **have** (phone, security key) or **are** (biometric).",
            "**Authorization (authz)** runs after authn. It checks permissions for a specific action on a specific resource (`can alice edit invoice 42?`).",
            "**Identification** is just stating who you are (a username). **Accounting/auditing** records what you did. Together: AAA.",
            "Authn usually happens once and produces a **credential for later requests**: a session cookie or a token.",
            "HTTP status codes: `401 Unauthorized` really means **unauthenticated** (send a `WWW-Authenticate` header). `403 Forbidden` means authenticated but not allowed. Some APIs return `404` to hide that a resource exists."
          ],
          table: {
            title: "Side by side",
            head: ["", "Authentication", "Authorization"],
            rows: [
              ["Question", "Who are you?", "What are you allowed to do?"],
              ["Happens", "First (login, token validation)", "After authn, on each protected action"],
              ["Inputs", "Passwords, OTPs, passkeys, certificates", "Roles, permissions, attributes, ownership"],
              ["Failure", "`401` + `WWW-Authenticate`", "`403` (or `404` to hide the resource)"],
              ["Standards", "OIDC, SAML, WebAuthn, TOTP", "OAuth 2.0 scopes, RBAC/ABAC, XACML, Zanzibar"],
              ["User can change it?", "Yes (reset password, add factor)", "No, an admin or policy grants it"]
            ]
          },
          tips: [
            "OAuth 2.0 is an **authorization** protocol. Saying “we log in with OAuth” is a common red flag; the login part is **OpenID Connect**.",
            "Never trust the client for authz decisions. Hiding a button in the UI is not access control; the API must check again."
          ],
          qa: [
            ["What is the difference between authentication and authorization?", "**Authentication** confirms who the caller is, for example by checking a password or verifying a token signature. **Authorization** decides whether that caller may perform this action on this resource.\nAuthn comes first and usually happens once per login; authz happens on every protected request."],
            ["When do you return 401 vs 403?", "**401** when the request has no valid credentials: missing, expired or bad token. The client should authenticate and retry, and the response carries a `WWW-Authenticate` header.\n**403** when the caller is known but lacks permission. Re-authenticating will not help. For sensitive resources you may return **404** so attackers cannot tell that the resource exists."],
            ["What are authentication factors?", "Categories of proof: **knowledge** (password, PIN), **possession** (phone with an authenticator app, hardware key, smart card) and **inherence** (fingerprint, face). **MFA** means at least two different categories; two passwords is still one factor."]
          ]
        },
        {
          id: "password-storage", t: "Password storage: hashing, salt & pepper", level: "basic",
          tldr: "Store a slow, salted, memory-hard hash (Argon2id, scrypt, bcrypt), never the password or a fast hash.",
          points: [
            "**Hash, don't encrypt.** Encryption is reversible; a stolen key reveals every password. A hash is one-way: you re-hash the login attempt and compare.",
            "**Fast hashes (MD5, SHA-1, SHA-256) are wrong** for passwords: GPUs try billions per second. Password hashes are **deliberately slow** and tunable (a work factor).",
            "**Salt**: random, unique per user, stored with the hash. Same password → different hashes, and precomputed **rainbow tables** become useless.",
            "**Pepper**: one secret added for all users, kept in a vault/HSM, not in the DB. A DB-only leak can then not be cracked offline. It is defence in depth, not a replacement for salt.",
            "Store **algorithm + parameters + salt + hash** together (like `$argon2id$v=19$m=19456,t=2,p=1$...`). Then you can raise the cost and **rehash on next login**.",
            "Compare with a **constant-time** function (`crypto.timingSafeEqual`) so response time does not leak how many bytes matched."
          ],
          table: {
            title: "Password hashing algorithms (OWASP minimums)",
            head: ["Algorithm", "Type", "Minimum settings", "Notes"],
            rows: [
              ["Argon2id", "Memory-hard", "19 MiB, t=2, p=1", "First choice; won the Password Hashing Competition (RFC 9106)"],
              ["scrypt", "Memory-hard", "N=2^17, r=8, p=1", "Built into Node (`crypto.scrypt`)"],
              ["bcrypt", "CPU-hard", "cost ≥ 10", "Only the first **72 bytes** are used; legacy but fine"],
              ["PBKDF2-HMAC-SHA256", "CPU-hard", "600,000 iterations", "Use when FIPS-140 compliance is required"],
              ["SHA-256 / MD5", "Fast hash", "—", "Never for passwords"]
            ]
          },
          code: [
            { title: "Hash and verify with scrypt", src: `const crypto = require('node:crypto');

// Demo cost so it runs fast. OWASP minimum for scrypt: N=2^17, r=8, p=1.
const PARAMS = { N: 2 ** 14, r: 8, p: 1 };

function hashPassword(password) {
  const salt = crypto.randomBytes(16);                 // unique per user
  const hash = crypto.scryptSync(password, salt, 32, PARAMS);
  // Store algorithm + params + salt with the hash so you can upgrade later
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p,
    salt.toString('base64'), hash.toString('base64')].join('$');
}

function verifyPassword(password, stored) {
  const [, N, r, p, saltB64, hashB64] = stored.split('$');
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(saltB64, 'base64'),
    expected.length, { N: +N, r: +r, p: +p });
  return crypto.timingSafeEqual(actual, expected);    // constant-time compare
}

const a = hashPassword('correct horse battery');
const b = hashPassword('correct horse battery');
console.log(a.split('$').slice(0, 4).join('$'));
console.log('same password -> same stored value?', a === b);
console.log(verifyPassword('correct horse battery', a), verifyPassword('Correct horse battery', a));`, out: `scrypt$16384$8$1
same password -> same stored value? false
true false` },
            { title: "Pepper, equal-length compare, and why fast hashes fail", src: `const crypto = require('node:crypto');

// Pepper: one secret for all users, kept OUTSIDE the database (vault / KMS / env)
const PEPPER = Buffer.from('loaded-from-secrets-manager');
const salt = Buffer.from('per-user-random-salt');
const slow = crypto.scryptSync('hunter2', salt, 32, { N: 2 ** 14, r: 8, p: 1 });
const stored = crypto.createHmac('sha256', PEPPER).update(slow).digest(); // post-hash pepper
console.log('stored bytes:', stored.length);

// timingSafeEqual needs equal-length inputs, so compare fixed-size digests
try { crypto.timingSafeEqual(Buffer.from('abc'), Buffer.from('abcd')); }
catch (e) { console.log(e.code); }

// Fast hashes are the wrong tool: a GPU tries billions of SHA-256 per second
const t0 = process.hrtime.bigint();
for (let i = 0; i < 10000; i++) crypto.createHash('sha256').update('pw' + i).digest();
const fast = Number(process.hrtime.bigint() - t0) / 10000;
const t1 = process.hrtime.bigint();
crypto.scryptSync('pw', salt, 32, { N: 2 ** 14, r: 8, p: 1 });
const slowNs = Number(process.hrtime.bigint() - t1);
console.log('scrypt is slower than sha256 by > 100x:', slowNs / fast > 100);`, out: `stored bytes: 32
ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH
scrypt is slower than sha256 by > 100x: true` }
          ],
          tips: [
            "bcrypt silently ignores bytes after 72. Do not pre-hash with raw SHA-256 bytes either (a NUL byte can cut the input); use a library that handles it or prefer Argon2id.",
            "Tune the work factor so one hash costs roughly a few hundred ms on your servers, and offload hashing from the event loop (`crypto.scrypt` async, not `scryptSync`, in a real server).",
            "NIST SP 800-63B: favour length over composition rules, do not force periodic resets, and block passwords found in breach lists."
          ],
          qa: [
            ["How should passwords be stored?", "As a **slow, salted password hash**: Argon2id first, then scrypt, bcrypt, or PBKDF2 for FIPS. Store the algorithm, parameters and salt with the hash, compare in constant time, and raise the cost over time by **rehashing on login**."],
            ["What is a salt and why is it needed?", "A **salt** is a random value, unique per user, mixed into the hash and stored alongside it. It makes identical passwords hash differently, defeats **rainbow tables**, and forces the attacker to crack each hash separately. It is not secret."],
            ["Salt vs pepper?", "A **salt** is per user, public, and stored in the DB. A **pepper** is a single secret for all users, kept in a vault or HSM. If only the database leaks, the attacker cannot even start cracking without the pepper. Rotating a pepper is hard, so many teams apply it as an HMAC or encrypt the hash with a KMS key."],
            ["Why not SHA-256 with a salt?", "SHA-256 is designed to be **fast**: a GPU can compute billions per second, so common passwords fall quickly even with salts. Password hashes add a **work factor** and, for Argon2/scrypt, **memory hardness**, which makes GPU and ASIC attacks far more expensive."],
            ["How do you migrate from MD5 hashes to Argon2id without forcing resets?", "Two options. **Rehash on login**: when a user signs in, verify the old hash, then store an Argon2id hash. Or **wrap now**: store `argon2id(md5(password))` for every user immediately, mark the records, and replace them with plain Argon2id at next login. Wrapping protects inactive accounts too."]
          ],
          hood: {
            impl: "A modular-crypt string keeps everything needed to verify and upgrade the hash in one column.",
            diagram: `$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$RdescudvJCsgt3ub...
 └───┬───┘ └┬─┘ └─────┬───────┘ └────┬────┘ └───────┬────────┘
  algorithm ver   cost params       salt         hash output
                (memory KiB,      (base64)       (base64)
               iterations, lanes)

 login(pw) ──► parse ──► argon2id(pw + pepper?, salt, params)
                                 │
                     timingSafeEqual(result, stored hash)
                                 │
              params < current policy? ──► rehash & save`,
            points: [
              "Because params live in the string, old and new hashes can coexist during an upgrade.",
              "Memory hardness (m) forces each guess to use RAM, which GPUs have little of per core.",
              "A pepper is not in this string by design; it lives outside the database."
            ]
          }
        },
        {
          id: "least-privilege", t: "Least privilege, scopes & object-level checks", level: "basic",
          tldr: "Give each user, token and service the minimum access it needs, and check ownership of every object on the server.",
          points: [
            "**Least privilege**: grant only what is needed, for only as long as needed. Applies to users, service accounts, DB users, cloud IAM roles and tokens.",
            "**Deny by default**: if no rule allows an action, it is denied. A new endpoint should be locked until someone adds a rule.",
            "**Scopes** limit what a token can do (`orders:read`). A leaked read-only token does much less damage than an all-powerful one.",
            "**Broken object-level authorization (BOLA/IDOR)** is the top API risk in the OWASP API Top 10: `GET /invoices/43` must check that invoice 43 belongs to the caller, not just that the caller is logged in.",
            "**Separation of duties** and **just-in-time** elevation (temporary admin access with approval and audit) reduce standing privileges.",
            "Centralise checks (middleware, policy engine) so they are not forgotten in one handler, and log every denied decision."
          ],
          table: {
            head: ["Layer", "Least-privilege example"],
            rows: [
              ["User", "Support agent can view orders but not refund above $100"],
              ["Token", "Mobile app token scoped `profile orders:read`, 10-minute lifetime"],
              ["Service", "Billing service may call `/charges` only, enforced by mTLS identity"],
              ["Database", "App DB user has no `DROP`/`ALTER`; migrations use a separate user"],
              ["Cloud", "IAM role can read one S3 bucket prefix, not `s3:*`"]
            ]
          },
          tips: [
            "Do not trust IDs, roles or prices sent by the client. Load the resource, then check the caller's rights on it.",
            "Use unguessable IDs (UUIDs) as defence in depth, but they are **not** a replacement for an authorization check."
          ],
          qa: [
            ["What is the principle of least privilege?", "Every identity gets the **minimum permissions** needed for its job, for the shortest time. It limits the blast radius when an account, token or service is compromised. In practice: narrow scopes, short-lived credentials, separate DB users and deny-by-default policies."],
            ["What is IDOR / BOLA and how do you prevent it?", "**Insecure Direct Object Reference** (called **BOLA** in APIs): the server uses an ID from the request without checking the caller owns or may access that object, so changing `/orders/41` to `/orders/42` shows someone else's order.\nFix: load the object and enforce an ownership or policy check on the server for every request, ideally in shared middleware or by scoping queries (`WHERE id = ? AND tenant_id = ?`)."],
            ["Where should authorization be enforced in a microservices system?", "At **every service that owns data**, not only at the gateway. The gateway can do coarse checks (valid token, required scope), but each service must make fine-grained decisions about its own resources. Pass the user identity (a token) downstream so services can decide, and keep the policy in one place, for example a shared policy engine like OPA."]
          ]
        }
      ]
    },
    {
      g: "Sessions & tokens",
      items: [
        {
          id: "sessions", t: "Server-side sessions & cookies", level: "basic",
          tldr: "After login the server stores session state and gives the browser a random ID in a hardened cookie.",
          points: [
            "Login succeeds → server creates a **session record** (user ID, created/expiry time) in memory, Redis or a DB → returns a **random session ID** in `Set-Cookie`.",
            "The ID must be **unguessable**: at least 128 bits from a CSPRNG (`crypto.randomBytes`). It carries no meaning; all data lives on the server.",
            "Cookie flags: `HttpOnly` (JS cannot read it), `Secure` (HTTPS only), `SameSite=Lax/Strict` (limits cross-site sending, a CSRF defence), short `Max-Age`, and the `__Host-` prefix to lock it to one host.",
            "**Logout = delete the server record.** That makes revocation instant, which tokens struggle with.",
            "Use both an **idle timeout** (e.g. 30 min) and an **absolute timeout** (e.g. 12 h). Rotate the ID on login and privilege change.",
            "Scaling: share the store (Redis) across instances, or use sticky sessions. A shared store is the usual answer."
          ],
          table: {
            title: "Cookie attributes",
            head: ["Attribute", "Effect", "Recommended"],
            rows: [
              ["`HttpOnly`", "Hidden from `document.cookie`", "Always for session cookies"],
              ["`Secure`", "Sent only over HTTPS", "Always"],
              ["`SameSite=Lax`", "Not sent on cross-site POST/fetch, sent on top-level GET navigations", "Default choice"],
              ["`SameSite=Strict`", "Never sent cross-site", "High-security apps"],
              ["`SameSite=None`", "Sent cross-site; requires `Secure`", "Only for real cross-site needs (embeds)"],
              ["`__Host-` prefix", "Must be Secure, Path=/, no Domain", "Stops subdomains overwriting it"]
            ]
          },
          code: { title: "Create a session and its cookie", src: `const crypto = require('node:crypto');

const sessions = new Map();               // in production: Redis / DB with TTL

function createSession(userId) {
  const sid = crypto.randomBytes(32).toString('base64url'); // 256 bits, unguessable
  sessions.set(sid, { userId, createdAt: 1700000000, expiresAt: 1700003600 });
  return sid;
}

const sid = createSession('user_42');
const setCookie = [
  '__Host-sid=' + sid,                    // __Host- => Secure, Path=/, no Domain
  'HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=3600'
].join('; ');

console.log(sid.length + ' chars');
console.log(setCookie.replace(sid, '<random>'));
console.log(sessions.get(sid));
sessions.delete(sid);                     // logout = delete server-side state
console.log('after logout:', sessions.get(sid));`, out: `43 chars
__Host-sid=<random>; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600
{ userId: 'user_42', createdAt: 1700000000, expiresAt: 1700003600 }
after logout: undefined` },
          tips: [
            "Do not put user data in the cookie value itself unless it is signed and encrypted; prefer an opaque ID.",
            "`SameSite` treats subdomains of the same registrable domain as the same site, so it is not a full CSRF defence on its own when subdomains are untrusted."
          ],
          qa: [
            ["How does session-based authentication work?", "On login the server verifies the credentials, creates a **session record** in a store and sends a **random session ID** in an `HttpOnly`, `Secure`, `SameSite` cookie. The browser sends the cookie automatically; the server looks up the ID on each request to find the user. Logout deletes the record."],
            ["How do you scale sessions across many servers?", "Keep the app servers **stateless** and move sessions to a **shared store** like Redis with a TTL. Sticky sessions on the load balancer also work but break when an instance dies and make scaling uneven. A Redis lookup is about a millisecond, so the cost is small."],
            ["Which cookie flags matter for a session cookie and why?", "**HttpOnly** stops XSS from reading it, **Secure** keeps it off plain HTTP, **SameSite** limits cross-site sending (CSRF), **Max-Age/Expires** bounds its life, and the **`__Host-` prefix** guarantees Secure, `Path=/` and no `Domain`, so a subdomain cannot set or overwrite it."]
          ]
        },
        {
          id: "sessions-vs-jwt", t: "Sessions vs JWT (stateful vs stateless)", level: "basic",
          tldr: "Sessions keep state on the server and are easy to revoke; JWTs carry signed state and are easy to verify anywhere.",
          points: [
            "A **session ID** is a reference: meaningless without a lookup. A **JWT** is a value: it contains the claims and a signature, so any service with the key can verify it **without a DB call**.",
            "The price of stateless tokens is **revocation**: a valid JWT works until `exp`. You either keep lifetimes short or add state back (denylist, token version).",
            "JWTs are larger (hundreds of bytes to KBs) and are sent on every request.",
            "Sessions fit classic server-rendered web apps on one domain. JWTs fit **APIs, mobile apps and microservices**, and they are the format of most OAuth access tokens.",
            "It is not either/or: many systems use a **session cookie at the edge** (BFF) and **JWTs between services**."
          ],
          table: {
            head: ["", "Server session", "JWT (self-contained token)"],
            rows: [
              ["State lives", "Server store (Redis/DB)", "Inside the token"],
              ["Verify cost", "Store lookup per request", "Signature check, no lookup"],
              ["Revoke now", "Delete the record", "Hard: short `exp`, denylist or version check"],
              ["Size on wire", "~32–64 byte ID", "Often 300 B – 2 KB"],
              ["Cross-service / cross-domain", "Needs shared store", "Any service with the public key"],
              ["Typical transport", "Cookie", "`Authorization: Bearer` header (or cookie)"],
              ["Main risks", "CSRF, fixation, store outage", "XSS theft if in JS storage, alg bugs, no revocation"]
            ]
          },
          tips: [
            "Using a JWT as a long-lived browser session (days, in `localStorage`) combines the downsides of both. Keep JWTs short-lived.",
            "“Stateless” is rarely 100% true: logout-everywhere, bans and refresh tokens all need server state."
          ],
          qa: [
            ["Sessions or JWT: which would you choose and why?", "It depends on the clients. For a **single web app** I prefer server sessions in an `HttpOnly` cookie: simple, instant logout, nothing sensitive in the browser. For **APIs used by mobile apps or many microservices**, short-lived **JWT access tokens** avoid a central lookup on every hop, paired with refresh tokens stored server-side so I can still revoke."],
            ["What is the biggest downside of JWTs?", "**Revocation.** A signed token stays valid until it expires, even after logout, password change or a ban. Fixes add state: short lifetimes with refresh tokens, a **denylist** of `jti`s, or a per-user **token version** checked on each request."],
            ["Are JWTs more secure than sessions?", "No. Neither is inherently more secure. JWTs move risk around: no session store to steal from, but signature/algorithm mistakes, payload leaks (it is only base64) and token theft from JS storage. Sessions are simpler to get right for browsers."]
          ]
        },
        {
          id: "jwt-structure", t: "JWT structure, claims & validation", level: "mid",
          tldr: "A JWT is header.payload.signature in base64url; the server must verify the signature and every relevant claim.",
          points: [
            "**Header**: `alg` (e.g. `HS256`, `RS256`), `typ`, and often `kid` (which key signed it).",
            "**Payload (claims)**: registered claims `iss` (issuer), `sub` (subject/user), `aud` (audience), `exp` (expiry), `nbf` (not before), `iat` (issued at), `jti` (unique ID), plus custom ones like `scope` or `roles`. Times are **seconds** since epoch.",
            "**Signature** covers `header.payload`, so any change breaks it. It gives **integrity and authenticity, not secrecy**. For confidentiality use JWE.",
            "Validation checklist: well-formed, **alg on the allow-list**, signature valid with the expected key, `exp` in the future (small clock skew), `nbf`, `iss` equals your issuer, `aud` contains your API, and the token type is what you expect.",
            "Keep the payload small and free of secrets or PII. Put an ID in, not the whole user profile."
          ],
          table: {
            title: "Registered claims (RFC 7519)",
            head: ["Claim", "Meaning", "Who checks it"],
            rows: [
              ["`iss`", "Who issued the token", "Must equal the trusted issuer URL"],
              ["`sub`", "Who it is about (stable user ID)", "Used as the user key"],
              ["`aud`", "Who it is meant for", "API rejects tokens for other audiences"],
              ["`exp` / `nbf`", "Valid until / not before (seconds)", "Reject outside the window (allow ~60 s skew)"],
              ["`iat`", "Issued at", "Max-age checks, debugging"],
              ["`jti`", "Unique token ID", "Replay detection, denylists"]
            ]
          },
          code: { title: "Sign and verify an HS256 JWT by hand", src: `const crypto = require('node:crypto');
const b64url = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');

function sign(payload, secret) {
  const data = b64url({ alg: 'HS256', typ: 'JWT' }) + '.' + b64url(payload);
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return data + '.' + sig;
}

function verify(token, secret, nowSec) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('malformed');
  const [h, p, s] = parts;
  const header = JSON.parse(Buffer.from(h, 'base64url'));
  if (header.alg !== 'HS256') throw new Error('unexpected alg');     // pin the alg
  const expected = crypto.createHmac('sha256', secret).update(h + '.' + p).digest();
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected))
    throw new Error('bad signature');
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  if (typeof claims.exp !== 'number' || nowSec >= claims.exp) throw new Error('expired');
  return claims;
}

const SECRET = 'at-least-32-random-bytes-from-a-vault!';
const token = sign({ sub: 'user_42', role: 'user', iat: 1700000000, exp: 1700000900 }, SECRET);
const [h, p, s] = token.split('.');
console.log(h);
console.log(JSON.parse(Buffer.from(p, 'base64url')));   // anyone can read the payload
console.log(verify(token, SECRET, 1700000100).sub);

const forged = h + '.' + b64url({ sub: 'user_42', role: 'admin', iat: 1700000000, exp: 1700000900 }) + '.' + s;
for (const [t, now] of [[forged, 1700000100], [token, 1700000900]]) {
  try { verify(t, SECRET, now); } catch (e) { console.log('rejected:', e.message); }
}`, out: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9
{ sub: 'user_42', role: 'user', iat: 1700000000, exp: 1700000900 }
user_42
rejected: bad signature
rejected: expired` },
          tips: [
            "base64url, not base64: `+/` become `-_` and the `=` padding is dropped.",
            "Compare signatures with `timingSafeEqual`, and check lengths first because it throws on unequal lengths.",
            "Do not call `decode()` and trust the result. Libraries have separate `decode` (no checks) and `verify` functions for a reason."
          ],
          qa: [
            ["What are the three parts of a JWT?", "**Header** (algorithm and key ID), **payload** (claims such as `sub`, `exp`, `aud`) and **signature**, each base64url-encoded and joined by dots. The signature is computed over `header.payload` with the issuer's key, so tampering is detectable."],
            ["Is the JWT payload encrypted?", "No. A normal JWT (JWS) is only **signed**. Anyone holding it can base64-decode the payload. Never put passwords, secrets or sensitive PII in it. If the content must be secret, use **JWE** (encrypted JWT) or keep the data server-side."],
            ["What must a resource server validate on an incoming JWT?", "**Algorithm** is one it expects, **signature** with the right key (by `kid` from the issuer's JWKS), **exp/nbf** with small clock skew, **iss** equals the trusted issuer, **aud** includes this API, and the scopes or roles allow the action. Also reject tokens of the wrong type, for example an ID token sent as an access token."],
            ["Why include `aud` in an access token?", "To stop **token replay across services**. If the orders API accepts any token from the same issuer, a token meant for a low-trust service could be replayed against it. Checking `aud` ensures the token was minted for this API."]
          ],
          hood: {
            impl: "Encoding is reversible; only the signature, recomputed with the key, proves who made the token.",
            diagram: `eyJhbGciOiJIUzI1NiJ9 . eyJzdWIiOiJ1c2VyXzQyIn0 . 3Kq9...Xw
└────────┬─────────┘   └──────────┬──────────┘   └───┬───┘
  base64url(header)      base64url(payload)       signature
  {"alg":"HS256"}       {"sub":"user_42",...}

signature = HMAC-SHA256(key, ascii(header_b64 + "." + payload_b64))
             or RSA/ECDSA-sign(privateKey, same bytes)

┌──────────── verify ────────────┐
│ 1. split into 3 parts          │
│ 2. alg in allow-list? (config) │
│ 3. recompute / verify sig      │
│ 4. exp, nbf, iss, aud, scope   │
└────────────────────────────────┘`,
            points: [
              "Steps 2 and 3 must use server configuration, never values the token chooses.",
              "Changing even one character of the payload changes the bytes signed, so the signature no longer matches."
            ]
          }
        },
        {
          id: "jwt-signing", t: "Signing algorithms: HS256 vs RS256 vs ES256", level: "adv",
          tldr: "HMAC uses one shared secret; RSA and ECDSA sign with a private key so verifiers only need the public key.",
          points: [
            "**HS256** (HMAC-SHA256): the same secret signs and verifies. Fast and simple, but every verifier could also **mint** tokens. Fine when one service does both. The secret needs at least 256 random bits.",
            "**RS256** (RSA PKCS#1 v1.5 + SHA-256): private key signs, public key verifies. 2048-bit keys give 256-byte signatures. Widely supported. **PS256** is the RSA-PSS variant.",
            "**ES256** (ECDSA P-256 + SHA-256): same model as RS256 with much smaller keys and 64-byte signatures. **EdDSA** (Ed25519) is a newer option.",
            "Issuers publish public keys as a **JWKS** at a URL (in OIDC, via `/.well-known/openid-configuration` → `jwks_uri`). Tokens carry `kid` so verifiers pick the right key and **rotation** is easy: add the new key, start signing with it, remove the old one after tokens expire.",
            "Bind each key to **one algorithm**. That stops algorithm-confusion attacks where an RSA public key is misused as an HMAC secret."
          ],
          table: {
            head: ["", "HS256", "RS256", "ES256"],
            rows: [
              ["Key type", "Shared secret", "RSA key pair", "EC P-256 key pair"],
              ["Who can verify", "Holders of the secret", "Anyone with the public key", "Anyone with the public key"],
              ["Who can mint", "Same holders (risk)", "Only private key owner", "Only private key owner"],
              ["Signature size", "32 bytes", "256 bytes (2048-bit)", "64 bytes"],
              ["Speed", "Fastest", "Slow sign, fast verify", "Fast sign, slower verify than RSA"],
              ["Good for", "Single service / monolith", "Many verifiers, broad support", "Many verifiers, compact tokens"]
            ]
          },
          code: { title: "RS256 and ES256 with a key set picked by kid", src: `const crypto = require('node:crypto');
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
// ES256 JWTs use raw r||s (64 bytes), not DER, so ask Node for 'ieee-p1363'
const keyOpts = (alg, key) => alg === 'ES256' ? { key, dsaEncoding: 'ieee-p1363' } : key;

function signJwt(alg, kid, payload, privateKey) {
  const data = b64({ alg, typ: 'JWT', kid }) + '.' + b64(payload);
  return data + '.' + crypto.sign('sha256', Buffer.from(data), keyOpts(alg, privateKey)).toString('base64url');
}

function verifyJwt(token, jwks) {
  const [h, p, s] = token.split('.');
  const { alg, kid } = JSON.parse(Buffer.from(h, 'base64url'));
  const k = jwks[kid];                                 // pick key by kid...
  if (!k || k.alg !== alg) return false;               // ...and alg must match the key
  return crypto.verify('sha256', Buffer.from(h + '.' + p), keyOpts(alg, k.key), Buffer.from(s, 'base64url'));
}

const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const ec = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
// Auth server keeps private keys; resource servers only download public keys (JWKS)
const jwks = { 'rsa-1': { alg: 'RS256', key: rsa.publicKey }, 'ec-1': { alg: 'ES256', key: ec.publicKey } };

const claims = { iss: 'https://auth.example.com', sub: 'user_42', aud: 'orders-api', exp: 1900000000 };
const rs = signJwt('RS256', 'rsa-1', claims, rsa.privateKey);
const es = signJwt('ES256', 'ec-1', claims, ec.privateKey);
console.log('RS256 signature chars:', rs.split('.')[2].length, verifyJwt(rs, jwks));
console.log('ES256 signature chars:', es.split('.')[2].length, verifyJwt(es, jwks));
console.log('public JWK fields:', Object.keys(ec.publicKey.export({ format: 'jwk' })).sort().join(','));`, out: `RS256 signature chars: 342 true
ES256 signature chars: 86 true
public JWK fields: crv,kty,x,y` },
          tips: [
            "ECDSA signatures in JWTs are raw `r||s` (IEEE P1363), not DER. Node needs `dsaEncoding: 'ieee-p1363'`.",
            "Cache the JWKS, but refetch on an unknown `kid` (with a rate limit) so key rotation works without restarts.",
            "Never fetch keys from a URL in the token header (`jku`, `x5u`) unless it is on a strict allow-list."
          ],
          qa: [
            ["HS256 vs RS256: when do you use which?", "**HS256** uses one shared secret, so it suits a single service that both issues and checks tokens. **RS256** (or ES256) signs with a private key and verifies with a public one, so many services and third parties can verify without being able to **forge** tokens. For an identity provider or microservices, use asymmetric keys."],
            ["How do you rotate JWT signing keys without logging everyone out?", "Use **`kid`** and a **JWKS** with several keys. Publish the new public key first, wait for caches to refresh, switch signing to the new private key, and remove the old public key only after the longest-lived token signed with it has expired. Verifiers pick the key by `kid`."],
            ["What is the algorithm-confusion attack?", "A server expects RS256 but its library trusts the header's `alg`. The attacker sets `alg: HS256` and signs with the server's **public key** as the HMAC secret. A naive library verifies the HMAC with that same public key and accepts it. Fix: **pin the algorithm per key** in server config and never let the token choose."]
          ]
        },
        {
          id: "access-refresh", t: "Access vs refresh tokens, rotation & revocation", level: "mid",
          tldr: "Short-lived access tokens limit damage; refresh tokens get new ones and are rotated, tracked and revocable.",
          points: [
            "**Access token**: sent to APIs on every call, short-lived (5–15 min), often a JWT, checked without a DB call.",
            "**Refresh token**: sent only to the auth server's `/token` endpoint to get a new access token. Long-lived (days), **opaque**, and stored server-side as a **hash** so it can be revoked.",
            "**Rotation**: each refresh returns a new refresh token and invalidates the old one. If an old one is used again, someone copied it: **revoke the whole token family** and force a login.",
            "Revocation options for access tokens: keep them short, a **denylist** of `jti` until `exp`, a per-user **token version** or “valid after” timestamp, or **introspection** (RFC 7662) for opaque tokens.",
            "Logout-everywhere: delete sessions and refresh tokens, bump the token version. Also do this on password change and account recovery.",
            "**Sender-constrained** tokens (DPoP, RFC 9449; mTLS-bound, RFC 8705) bind a token to a client key, so a stolen token alone is useless."
          ],
          table: {
            head: ["", "Access token", "Refresh token"],
            rows: [
              ["Sent to", "Resource servers (APIs)", "Authorization server only"],
              ["Lifetime", "Minutes", "Hours to weeks (sliding or absolute)"],
              ["Format", "Often JWT", "Opaque random string"],
              ["Server state", "Usually none", "Stored (hashed), rotated, revocable"],
              ["If stolen", "Usable until it expires", "Detected via reuse, family revoked"]
            ]
          },
          code: [
            { title: "Refresh token rotation with reuse detection", src: `const crypto = require('node:crypto');
const sha = t => crypto.createHash('sha256').update(t).digest('hex');

const tokens = new Map();     // sha256(token) -> { userId, familyId, used }
const families = new Map();   // familyId -> { revoked }

function issue(userId, familyId = crypto.randomUUID()) {
  const token = crypto.randomBytes(32).toString('base64url');
  tokens.set(sha(token), { userId, familyId, used: false });   // store only the hash
  if (!families.has(familyId)) families.set(familyId, { revoked: false });
  return token;
}

function refresh(token) {
  const rec = tokens.get(sha(token));
  if (!rec) return 'invalid';
  const fam = families.get(rec.familyId);
  if (fam.revoked) return 'family revoked, log in again';
  if (rec.used) { fam.revoked = true; return 'REUSE DETECTED, family revoked'; }
  rec.used = true;                                // one-time use
  return { access: 'new-short-lived-jwt', refresh: issue(rec.userId, rec.familyId) };
}

const r1 = issue('user_42');
const res = refresh(r1);                          // legit client rotates r1 -> r2
console.log('rotated:', Object.keys(res));
console.log('attacker replays stolen r1:', refresh(r1));
console.log('legit client uses r2:', refresh(res.refresh));`, out: `rotated: [ 'access', 'refresh' ]
attacker replays stolen r1: REUSE DETECTED, family revoked
legit client uses r2: family revoked, log in again` },
            { title: "Revoking access tokens: denylist and token version", src: `const crypto = require('node:crypto');
const users = new Map([['u1', { tokenVersion: 7 }]]);
const sessionsByUser = new Map([['u1', new Set(['sid-laptop', 'sid-phone'])]]);
const refreshByUser = new Map([['u1', new Set(['rt-a', 'rt-b'])]]);
const denylist = new Map();                // jti -> expiry, for "kill this one token now"

function accessOk(claims, nowSec) {
  if (nowSec >= claims.exp) return 'expired';
  if (denylist.has(claims.jti)) return 'revoked (denylist)';
  if (claims.ver !== users.get(claims.sub).tokenVersion) return 'revoked (old version)';
  return 'ok';
}

function logoutEverywhere(userId) {
  users.get(userId).tokenVersion++;        // every older access token fails the check
  sessionsByUser.get(userId).clear();      // server-side sessions gone
  refreshByUser.get(userId).clear();       // refresh tokens gone, so no new access tokens
}

const token = { sub: 'u1', jti: crypto.randomUUID(), ver: 7, exp: 1700000900 };
console.log(accessOk(token, 1700000100));
const stolen = { ...token, jti: 'jti-stolen' };
denylist.set(stolen.jti, stolen.exp);    // entry can be dropped once the token expires
console.log(accessOk(stolen, 1700000100));
logoutEverywhere('u1');
console.log(accessOk(token, 1700000200), sessionsByUser.get('u1').size, refreshByUser.get('u1').size);
console.log(accessOk({ ...token, ver: 8 }, 1700000200));`, out: `ok
revoked (denylist)
revoked (old version) 0 0
ok` }
          ],
          tips: [
            "Allow a short grace period (a few seconds) for the old refresh token so two parallel tabs refreshing at once do not trigger a false reuse alarm.",
            "A denylist only needs entries until each token's `exp`, so it stays small (Redis keys with a TTL).",
            "Set an **absolute** refresh lifetime too, or a stolen token rotated forever never dies."
          ],
          qa: [
            ["Why use both access and refresh tokens?", "To get **cheap verification and revocability** at once. The access token is short-lived and verified locally by every API, so a stolen one has a small window. The refresh token is long-lived but only ever goes to the auth server, which can check it against storage, rotate it and revoke it."],
            ["What is refresh token rotation and reuse detection?", "Every time a refresh token is used, the server issues a **new** one and marks the old one used. All tokens descended from one login form a **family**. If a used token is presented again, either the client or an attacker has a copy, so the server **revokes the whole family** and the user must log in again."],
            ["How do you log a user out everywhere if you use JWTs?", "Delete their refresh tokens and sessions so no new access tokens can be minted, and invalidate existing access tokens by bumping a **token version** (or `valid_after` timestamp) checked on each request, or by adding their `jti`s to a **denylist** until they expire. With 5-minute tokens some teams just accept the short window."]
          ],
          hood: {
            impl: "Each refresh consumes one token and creates its child; replaying any consumed token kills the family.",
            diagram: `login ──► RT1 ──refresh──► RT2 ──refresh──► RT3  (active)
          │ used          │ used
          ▼               ▼
   attacker replays RT1 ──► server sees "used" ──► revoke family
                                                  │
              RT3 (legit) ──► "family revoked" ◄──┘ log in again

 store:  sha256(RT) → { userId, familyId, used, expiresAt }`,
            points: [
              "Store hashes, so a DB leak does not leak usable refresh tokens.",
              "The legitimate user is also logged out; that is the intended safe failure."
            ]
          }
        },
        {
          id: "token-storage", t: "Storing tokens in the browser (cookie vs localStorage)", level: "mid",
          tldr: "JavaScript-readable storage loses tokens to XSS; HttpOnly cookies resist that but need CSRF protection.",
          points: [
            "`localStorage`/`sessionStorage`: easy to use with `Authorization: Bearer`, immune to CSRF, but **any XSS can read and exfiltrate** the token.",
            "**In-memory** (a JS variable): survives XSS reads a bit better, lost on reload; pair it with a refresh-token cookie for silent renewal.",
            "**HttpOnly cookie**: JS cannot read it, so XSS cannot steal it (XSS can still make requests while the page is open). Cookies are sent automatically, so add **CSRF defences**: `SameSite`, CSRF tokens, checking `Origin`.",
            "**Backend-for-Frontend (BFF)**: the SPA's own backend runs the OAuth flow, keeps tokens server-side and gives the browser only a session cookie. This is the current recommendation for sensitive browser apps.",
            "Whatever you choose, **XSS is game over** for the session while it runs. A strict CSP and output encoding matter more than the storage choice."
          ],
          table: {
            head: ["Storage", "XSS can steal it?", "CSRF risk?", "Survives reload?", "Notes"],
            rows: [
              ["`localStorage`", "Yes", "No", "Yes", "Simplest, weakest"],
              ["`sessionStorage`", "Yes", "No", "Per tab", "Slightly smaller exposure"],
              ["JS memory", "Harder", "No", "No", "Needs silent refresh"],
              ["`HttpOnly` cookie", "No (but can ride it)", "Yes, mitigate", "Yes", "Needs SameSite + CSRF token"],
              ["BFF session", "No tokens in browser", "Yes, mitigate", "Yes", "Recommended for high-value apps"]
            ]
          },
          code: { title: "HMAC-based CSRF token tied to the session", src: `const crypto = require('node:crypto');
const KEY = crypto.randomBytes(32);                 // server secret

// Synchronizer token bound to the session with an HMAC
function csrfToken(sessionId) {
  const nonce = crypto.randomBytes(16).toString('base64url');
  const mac = crypto.createHmac('sha256', KEY).update(sessionId + '.' + nonce).digest('base64url');
  return nonce + '.' + mac;
}
function checkCsrf(sessionId, token) {
  const [nonce, mac] = String(token).split('.');
  if (!nonce || !mac) return false;
  const want = crypto.createHmac('sha256', KEY).update(sessionId + '.' + nonce).digest();
  const got = Buffer.from(mac, 'base64url');
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

const t = csrfToken('sid-alice');
console.log('form post with token:     ', checkCsrf('sid-alice', t));
console.log('evil.com post, no token:  ', checkCsrf('sid-alice', undefined));
console.log('token from another session:', checkCsrf('sid-mallory', t));`, out: `form post with token:      true
evil.com post, no token:   false
token from another session: false` },
          tips: [
            "If the API is on another origin and you use cookies, set `credentials: 'include'` on fetch and a specific `Access-Control-Allow-Origin` (not `*`) plus `Access-Control-Allow-Credentials: true`.",
            "Do not put tokens in URLs: they leak into logs, history and the `Referer` header."
          ],
          qa: [
            ["Should an SPA store JWTs in localStorage or cookies?", "I prefer **HttpOnly, Secure, SameSite cookies**, or better a **BFF** so the browser never holds OAuth tokens. `localStorage` is readable by any injected script, so one XSS bug leaks long-lived tokens. Cookies bring CSRF risk, which `SameSite` plus a CSRF token or `Origin` check handles well."],
            ["What is CSRF and why do cookies make it possible?", "**Cross-Site Request Forgery**: a malicious page makes the victim's browser send a request to your site, and the browser attaches your cookies automatically, so the request looks authenticated. Defences: `SameSite` cookies, **synchronizer or double-submit CSRF tokens**, checking `Origin`/`Referer`, and requiring a custom header that cross-site forms cannot set."],
            ["What is the BFF pattern?", "A **Backend-for-Frontend** is a small server owned by the SPA. It acts as a confidential OAuth client, does the code exchange, stores access and refresh tokens server-side, and proxies API calls. The browser only gets an `HttpOnly` session cookie, so tokens never touch JavaScript."]
          ]
        }
      ]
    },
    {
      g: "OAuth 2.0, OIDC & SSO",
      items: [
        {
          id: "oauth-basics", t: "OAuth 2.0 roles, tokens & scopes", level: "basic",
          tldr: "OAuth 2.0 lets a user grant an app limited access to their data on another service without sharing their password.",
          points: [
            "Problem it solves: a printing app wants your photos. Instead of giving it your Google password, you **delegate** a limited, revocable permission.",
            "Four roles: **resource owner** (the user), **client** (the app), **authorization server** (issues tokens, e.g. Okta, Auth0, Keycloak, Entra ID), **resource server** (the API holding data).",
            "**Scopes** describe what is requested (`photos.read`). The user sees a **consent** screen; the token is limited to the granted scopes.",
            "Endpoints: `/authorize` (browser, user interaction) and `/token` (back channel, client to server). Plus optional introspection, revocation and discovery metadata.",
            "**Confidential clients** can keep a secret (server apps). **Public clients** cannot (SPAs, mobile, CLI), so they rely on PKCE.",
            "Access tokens are **bearer tokens** by default: whoever holds one can use it. Always use TLS."
          ],
          table: {
            title: "Grant types at a glance",
            head: ["Grant", "Use it for", "Status"],
            rows: [
              ["Authorization code + PKCE", "Any app with a user: web, SPA, mobile", "Recommended"],
              ["Client credentials", "Service-to-service, no user", "Recommended"],
              ["Device authorization", "TVs, CLIs, devices with poor input", "Recommended (RFC 8628)"],
              ["Refresh token", "Getting new access tokens", "Recommended, with rotation for public clients"],
              ["Implicit", "Old SPAs (token in URL fragment)", "Deprecated, removed in OAuth 2.1"],
              ["Resource owner password", "App collects the user's password", "Deprecated, removed in OAuth 2.1"]
            ]
          },
          tips: [
            "OAuth tokens say what the **client** may do, not reliably who the **user** is. For login, use OIDC.",
            "Ask for the smallest scopes you need; incremental consent is better than a scary first screen."
          ],
          qa: [
            ["What is OAuth 2.0?", "An **authorization framework** for **delegated access**. A user lets a client app call an API on their behalf with limited scopes, and the client gets an **access token** from an authorization server instead of the user's password. The user can revoke that grant later without changing their password."],
            ["Name the four OAuth roles.", "**Resource owner** (the user who owns the data), **client** (the app wanting access), **authorization server** (authenticates the user, gets consent, issues tokens) and **resource server** (the API that accepts tokens). The authorization and resource server are often run by the same company but are separate roles."],
            ["Public vs confidential client?", "A **confidential client** runs on a server and can keep a `client_secret` or private key safe. A **public client** (SPA, mobile app, CLI) ships its code to users, so any secret in it is visible. Public clients use **PKCE** and have no secret; the auth server should also restrict their refresh tokens (rotation or sender-constraining)."]
          ]
        },
        {
          id: "auth-code-pkce", t: "Authorization code flow with PKCE", level: "mid",
          tldr: "The browser gets a short-lived code; the client swaps it for tokens on the back channel, proving with PKCE that it started the flow.",
          points: [
            "1) Client creates a random **code_verifier**, a **code_challenge** = base64url(SHA-256(verifier)), and a random **state**. 2) Redirect to `/authorize` with them.",
            "3) User logs in and consents at the auth server. 4) Redirect back to `redirect_uri` with `?code=...&state=...`. Client checks `state` matches (CSRF defence).",
            "5) Client POSTs the code + **code_verifier** (+ secret if confidential) to `/token`. Server hashes the verifier and compares with the stored challenge, then returns tokens.",
            "**Why PKCE**: an attacker who intercepts the code (malicious app with the same custom URL scheme, logs, referrer) cannot redeem it without the verifier that never left the client.",
            "Codes are **one-time** and short-lived (around a minute). Redirect URIs must be **pre-registered and matched exactly**.",
            "Use `S256`, never `plain`, unless the client really cannot do SHA-256."
          ],
          code: { title: "PKCE verifier, challenge and authorize URL", src: `const crypto = require('node:crypto');
const s256 = v => crypto.createHash('sha256').update(v).digest('base64url');

// RFC 7636 Appendix B test vector
console.log(s256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'));

// 1. Client creates a secret verifier and sends only its hash (the challenge)
const verifier = crypto.randomBytes(32).toString('base64url');   // 43 chars
const challenge = s256(verifier);
const state = crypto.randomBytes(16).toString('base64url');      // CSRF protection
const url = new URL('https://auth.example.com/authorize');
url.search = new URLSearchParams({
  response_type: 'code', client_id: 'spa-123',
  redirect_uri: 'https://app.example.com/callback', scope: 'openid profile orders:read',
  state, code_challenge: challenge, code_challenge_method: 'S256'
});
console.log(verifier.length, challenge.length);
console.log([...url.searchParams.keys()].join(' '));

// 2. At /token the client sends code + verifier; the server re-hashes and compares
const serverCheck = v => s256(v) === challenge;
console.log('real client:', serverCheck(verifier), '| attacker with stolen code:', serverCheck('guess'));`, out: `E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
43 43
response_type client_id redirect_uri scope state code_challenge code_challenge_method
real client: true | attacker with stolen code: false` },
          tips: [
            "`state` protects the client's callback from CSRF; PKCE protects the code. Use both (OIDC adds `nonce` for the ID token).",
            "Mobile apps should use the system browser (ASWebAuthenticationSession, Custom Tabs), not an embedded WebView, so the app cannot capture the password.",
            "Pushed Authorization Requests (PAR, RFC 9126) send the authorize parameters on the back channel first, so they cannot be tampered with in the URL."
          ],
          qa: [
            ["Walk me through the authorization code flow with PKCE.", "The client makes a random **code_verifier** and sends its SHA-256 hash (**code_challenge**) plus `state` to `/authorize`. The user logs in and consents; the browser is redirected back with a one-time **code**. The client checks `state`, then POSTs the code and the **verifier** to `/token`. The server hashes the verifier, checks it matches the challenge, and returns access (and refresh/ID) tokens."],
            ["What attack does PKCE prevent?", "**Authorization code interception and injection.** If malware or a leaked log grabs the code, it still cannot exchange it because it lacks the `code_verifier`. It also stops an attacker injecting their own code into a victim's session. That is why OAuth 2.1 and RFC 9700 require PKCE for all clients, including confidential ones."],
            ["Why not return tokens directly in the redirect (implicit flow)?", "Tokens in the **URL fragment** leak through browser history, referrers, extensions and logs, cannot be sender-constrained, and the client cannot prove it was the one that asked. The code flow keeps tokens on the **back channel** and adds PKCE, so implicit is deprecated."],
            ["What is the purpose of the `state` parameter?", "It is a random value the client stores before redirecting and checks on return. It ties the callback to the browser session that started it, preventing **login CSRF**, where an attacker makes the victim complete a flow with the attacker's code. It can also carry the return URL (via a server-side lookup)."]
          ],
          hood: {
            impl: "Front channel carries only the challenge and the code; secrets and tokens travel on the back channel.",
            diagram: `Browser/App              Auth server                 API
    │ 1 /authorize?challenge=H(v),state │                    │
    ├─────────────────────────────────►│                    │
    │ 2 login + consent                 │ store H(v) w/ code │
    │◄─ 3 302 redirect_uri?code&state ──┤                    │
    │                                   │                    │
    │ 4 POST /token code + v            │                    │
    ├─────────────────────────────────►│ H(v) == stored?    │
    │◄─ 5 access + refresh (+ id) ──────┤ code one-time      │
    │                                                        │
    │ 6 GET /orders  Authorization: Bearer <access>          │
    ├───────────────────────────────────────────────────────►│
    │◄─ 7 200 (after validating token, scopes, aud) ─────────┤`,
            points: [
              "Only the hash of the verifier crosses the front channel, so seeing the URL is not enough.",
              "For confidential clients step 4 also includes client authentication (secret or private_key_jwt)."
            ]
          }
        },
        {
          id: "oauth-flows", t: "Client credentials, device flow & OAuth 2.1", level: "mid",
          tldr: "Pick the grant by who is present: no user → client credentials, no keyboard → device flow; OAuth 2.1 drops the risky grants.",
          points: [
            "**Client credentials**: a service authenticates as itself (`client_id` + secret, or a signed JWT assertion, or mTLS) and gets a token. No user, no refresh token needed; just ask again.",
            "**Device authorization grant** (RFC 8628): the device gets a `device_code` and a short `user_code`, shows “go to example.com/device and enter WDJB-MJHT”, then **polls** `/token`. Responses: `authorization_pending`, `slow_down`, then tokens.",
            "**Implicit grant**: tokens straight in the redirect URL. Deprecated because of leakage; use code + PKCE in SPAs instead.",
            "**Resource owner password credentials (ROPC)**: the app collects the user's password. Deprecated: it trains phishing, breaks MFA and SSO.",
            "**OAuth 2.1** (IETF draft that consolidates 2.0 + BCPs): PKCE required for code flow, implicit and password grants removed, exact redirect-URI matching, no bearer tokens in query strings, refresh tokens for public clients must be sender-constrained or one-time-use.",
            "Related standards: token **introspection** (RFC 7662), **revocation** (RFC 7009), **token exchange** (RFC 8693) for service-to-service delegation."
          ],
          table: {
            head: ["Change", "OAuth 2.0 (RFC 6749)", "OAuth 2.1 draft"],
            rows: [
              ["PKCE", "Optional extension", "Required for authorization code"],
              ["Implicit grant", "Defined", "Removed"],
              ["Password grant", "Defined", "Removed"],
              ["Redirect URI matching", "Loose matching allowed", "Exact string match"],
              ["Token in query string", "Allowed", "Not allowed"],
              ["Public-client refresh tokens", "No special rules", "Sender-constrained or rotated"]
            ]
          },
          code: {
            title: "Client credentials token request (illustrative)", lang: "bash",
            src: `# Service-to-service: no user involved
curl -s https://auth.example.com/oauth2/token \\
  -u "billing-svc:$CLIENT_SECRET" \\
  -d grant_type=client_credentials \\
  -d scope="invoices:write"

# => {"access_token":"eyJ...","token_type":"Bearer","expires_in":300,"scope":"invoices:write"}

# Device flow, step 1 (TV asks for codes), then poll /token with
# grant_type=urn:ietf:params:oauth:grant-type:device_code&device_code=...
curl -s https://auth.example.com/oauth2/device_authorization -d client_id=tv-app -d scope=openid`
          },
          tips: [
            "For machine clients prefer `private_key_jwt` or mTLS over a shared `client_secret`: nothing reusable travels on the wire.",
            "Cache client-credentials tokens until shortly before `expires_in`; fetching a token per request overloads the auth server."
          ],
          qa: [
            ["How do two backend services authenticate to each other with OAuth?", "With the **client credentials grant**. Each service is a registered client and gets an access token for itself, scoped to what it needs, by authenticating with a secret, a signed JWT (`private_key_jwt`) or mTLS. The callee validates the token's `aud` and scopes. If the call is on behalf of a user, use **token exchange** to carry the user context."],
            ["How does the device authorization flow work?", "The device calls the **device authorization endpoint** and gets a `device_code`, a short **user_code** and a verification URL. It shows the code (or a QR code) and **polls** `/token`. The user opens the URL on a phone, logs in and enters the code. Once approved, the next poll returns tokens; until then the server replies `authorization_pending` or `slow_down`."],
            ["What does OAuth 2.1 change?", "It is a consolidation of OAuth 2.0 with years of security best practice: **PKCE is mandatory**, the **implicit and password grants are gone**, redirect URIs must match **exactly**, tokens may not be sent in query strings, and public clients' refresh tokens must be **rotated or sender-constrained**. It is still an IETF draft, but RFC 9700 already recommends the same practices."]
          ]
        },
        {
          id: "oidc", t: "OpenID Connect & the ID token", level: "mid",
          tldr: "OIDC is an identity layer on OAuth 2.0: request scope `openid` and get a signed ID token that says who logged in.",
          points: [
            "Add `scope=openid` (plus `profile`, `email`) to the code flow. The token response now includes an **ID token**: a JWT for the **client**, describing the authentication.",
            "ID token claims: `iss`, `sub` (stable user ID per issuer), `aud` (= your `client_id`), `exp`, `iat`, `nonce`, plus optional `auth_time`, `amr` (methods used), `acr`, `azp`, and profile claims.",
            "**ID token vs access token**: the ID token is for the client to learn who logged in; never send it to APIs. The access token is for the API; the client should treat it as opaque.",
            "**UserInfo endpoint**: call with the access token to get profile claims. **Discovery**: `/.well-known/openid-configuration` lists endpoints, `jwks_uri` and supported algs.",
            "`nonce` binds the ID token to the browser session that requested it and blocks replay of an old ID token.",
            "Identify users by **`iss` + `sub`**, never by email: emails change and can be reused or unverified."
          ],
          table: {
            head: ["", "ID token", "Access token"],
            rows: [
              ["Standard", "OpenID Connect", "OAuth 2.0"],
              ["Audience", "The client app (`aud` = client_id)", "The API (resource server)"],
              ["Purpose", "Prove who authenticated, when, how", "Authorize calls to an API"],
              ["Format", "Always a JWT", "JWT or opaque string"],
              ["Client reads it?", "Yes, must validate it", "No, treat as opaque"],
              ["Send to API?", "No", "Yes, as a Bearer token"]
            ]
          },
          code: { title: "Validating ID token claims after the signature check", src: `// Assume the signature was already verified with the IdP's JWKS (see RS256 example)
function validateIdToken(c, expected, nowSec, skew = 60) {
  const errs = [];
  if (c.iss !== expected.issuer) errs.push('iss');
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!aud.includes(expected.clientId)) errs.push('aud');
  if (aud.length > 1 && c.azp !== expected.clientId) errs.push('azp');
  if (!(nowSec < c.exp + skew)) errs.push('exp');
  if (c.iat > nowSec + skew) errs.push('iat');
  if (c.nonce !== expected.nonce) errs.push('nonce');          // stops replay
  return errs.length ? 'reject (' + errs.join(', ') + ')' : 'ok, sub=' + c.sub;
}

const expected = { issuer: 'https://accounts.example.com', clientId: 'web-app', nonce: 'n-0S6_WzA2Mj' };
const good = { iss: 'https://accounts.example.com', sub: '248289761001', aud: 'web-app',
  iat: 1700000000, exp: 1700003600, nonce: 'n-0S6_WzA2Mj', email: 'jane@example.com' };

console.log(validateIdToken(good, expected, 1700000100));
console.log(validateIdToken({ ...good, aud: 'other-app' }, expected, 1700000100));
console.log(validateIdToken({ ...good, nonce: 'old' }, expected, 1700009999));`, out: `ok, sub=248289761001
reject (aud)
reject (exp, nonce)` },
          tips: [
            "Use a certified OIDC client library. It handles discovery, JWKS caching, `nonce`, `at_hash` and clock skew.",
            "Logout in OIDC has several specs (RP-initiated, front-channel, back-channel). Ending the local session does not end the IdP session."
          ],
          qa: [
            ["Difference between OAuth 2.0 and OpenID Connect?", "**OAuth 2.0** is for **authorization**: it gives a client an access token to call an API, and says nothing standard about who the user is. **OIDC** builds on it for **authentication**: with the `openid` scope the client also gets a signed **ID token** with the user's identity, plus standard claims, a UserInfo endpoint and discovery."],
            ["ID token vs access token?", "The **ID token** is a JWT meant for the **client**: it proves who logged in and how, and the client must validate `iss`, `aud`, `exp` and `nonce`. The **access token** is meant for the **API**; the client just forwards it. Sending an ID token to an API as a bearer credential is a mistake because its audience is the client."],
            ["What is the `nonce` in OIDC?", "A random value the client puts in the authorize request and stores in the user's session. The IdP copies it into the ID token. The client rejects ID tokens whose `nonce` does not match, which stops **replay** of a stolen or old ID token."],
            ["How should you uniquely identify a user from an IdP?", "By the pair **`iss` + `sub`**. `sub` is unique and stable only within one issuer. Email is not a safe key: it can change, be unverified, or be recycled, and two IdPs can assert the same email for different people (account takeover risk)."]
          ]
        },
        {
          id: "sso-saml", t: "SSO, SAML vs OIDC & federation", level: "adv",
          tldr: "Single sign-on lets one identity provider authenticate users for many apps; SAML and OIDC are the two main protocols.",
          points: [
            "**SSO**: the user logs in once at an **Identity Provider (IdP)**; each **Service Provider (SP)** / relying party trusts the IdP's signed assertion instead of handling passwords.",
            "Benefits: one place for MFA and password policy, instant **offboarding** (disable once at the IdP), fewer passwords. Risk: the IdP is a high-value target and a single point of failure.",
            "**SAML 2.0**: XML-based, signed **assertions** posted through the browser (HTTP-POST binding) to the SP's Assertion Consumer Service URL. Dominant in enterprise SaaS.",
            "**OIDC**: JSON/JWT over OAuth 2.0, works for web, mobile, SPAs and APIs. Preferred for new builds.",
            "**SP-initiated** login starts at the app (safer, has request context). **IdP-initiated** starts at the IdP portal and is more exposed to injected or replayed assertions.",
            "**SCIM** handles provisioning (create/update/deactivate users in apps); SSO alone does not remove accounts. **Federation** means trusting another organization's IdP."
          ],
          table: {
            head: ["", "SAML 2.0", "OpenID Connect"],
            rows: [
              ["Year / base", "2005, XML + XML-DSig", "2014, OAuth 2.0 + JWT"],
              ["Token", "Signed XML assertion", "Signed JWT ID token"],
              ["Transport", "Browser POST/redirect", "Redirect + back-channel token call"],
              ["Mobile / SPA / API", "Awkward", "Designed for it"],
              ["Also gives API access", "No", "Yes, access tokens"],
              ["Typical use", "Enterprise workforce SSO", "Consumer login, modern apps, workforce too"],
              ["Notable attacks", "XML signature wrapping", "Token/alg validation bugs, mix-up"]
            ]
          },
          tips: [
            "SAML parsers must validate the signature over the **exact element they then read**; XML signature wrapping attacks hide a forged assertion next to a signed one.",
            "Check SAML `Audience`, `Recipient`, `NotOnOrAfter` and `InResponseTo`, and remember assertion IDs to block replay."
          ],
          qa: [
            ["How does SSO work?", "The app (service provider) redirects an unauthenticated user to the **IdP**. If the user already has an IdP session, no login is needed; otherwise they authenticate there once. The IdP sends back a **signed assertion** (SAML) or **ID token** (OIDC), the app validates it and creates its own local session. The next app repeats the redirect, finds the IdP session, and logs in silently."],
            ["SAML vs OIDC: which would you pick?", "For a new product I pick **OIDC**: JSON and JWTs, works for SPAs, mobile and APIs, and also gives access tokens. I still support **SAML** when enterprise customers require it, because many corporate IdPs and SaaS apps standardised on it. Most identity platforms support both."],
            ["After SSO, how do you handle deprovisioning?", "Disabling the user at the IdP blocks **new** logins, but apps keep existing local sessions and accounts. Use **SCIM** so the IdP pushes deactivations to apps, keep local sessions short, and support back-channel logout so the IdP can end sessions immediately."]
          ],
          hood: {
            impl: "Apps never see the password; they trust signatures from the IdP and keep their own short sessions.",
            diagram: `            ┌──────────────────────────┐
            │ Identity Provider (IdP)  │
            │ password + MFA, session  │
            └──────▲───────────┬───────┘
     2 redirect    │           │ 3 signed assertion /
     (AuthnRequest │           │   code → ID token
      or /authorize)           ▼
 ┌────────┐ 1 visit ┌───────────────┐ 4 local session cookie
 │  User  ├────────►│ App A (SP/RP) ├────────────────────────►
 └───┬────┘         └───────────────┘
     │ 5 visit      ┌───────────────┐
     └─────────────►│ App B (SP/RP) │ ──► redirect to IdP,
                    └───────────────┘     IdP session exists,
                                           no password prompt`,
            points: [
              "Each app validates issuer, audience, time window and signature before trusting the user.",
              "The IdP session cookie is what makes the second login silent."
            ]
          }
        }
      ]
    },
    {
      g: "Strong & machine authentication",
      items: [
        {
          id: "mfa-totp", t: "MFA & TOTP", level: "mid",
          tldr: "MFA combines different factor types; TOTP derives a 6-digit code from a shared secret and the current 30-second window.",
          points: [
            "MFA stops most **credential stuffing and password reuse** attacks because a stolen password alone is not enough.",
            "**HOTP** (RFC 4226): HMAC-SHA1(secret, counter) → dynamic truncation → 6 digits. **TOTP** (RFC 6238): same, with counter = floor(unix time / 30).",
            "Enrolment: server generates a random secret, shows it as a QR code (`otpauth://totp/...` with a Base32 secret), and asks for one valid code to confirm.",
            "Verify: accept the current window ±1 step for clock drift, **compare in constant time**, **remember used steps** to block replay, and rate-limit attempts (6 digits is only 10^6 options).",
            "Factor strength (weak → strong): SMS / voice OTP (SIM swap, interception) → email links → TOTP apps → push with number matching → **FIDO2 security keys and passkeys** (phishing-resistant).",
            "Provide **recovery codes** (hashed, one-time) and secure account recovery; weak recovery undoes MFA."
          ],
          code: { title: "TOTP from scratch, checked against RFC 6238 test vectors", src: `const crypto = require('node:crypto');

function hotp(key, counter, digits = 6) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));             // 8-byte big-endian counter
  const mac = crypto.createHmac('sha1', key).update(msg).digest();
  const off = mac[mac.length - 1] & 0x0f;            // dynamic truncation
  const bin = mac.readUInt32BE(off) & 0x7fffffff;
  return String(bin % 10 ** digits).padStart(digits, '0');
}
const totp = (key, unixSec, digits = 6, step = 30) => hotp(key, Math.floor(unixSec / step), digits);

// RFC 6238 Appendix B: SHA-1, 8 digits, secret = ASCII "12345678901234567890"
const key = Buffer.from('12345678901234567890');
for (const t of [59, 1111111109, 1111111111, 1234567890, 2000000000, 20000000000])
  console.log(String(t).padStart(11), totp(key, t, 8));

// Authenticator apps get the secret as Base32 inside an otpauth:// URI (QR code)
function base32(buf) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '', out = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < bits.length; i += 5) out += A[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out;
}
console.log('otpauth://totp/Acme:jane?secret=' + base32(key) + '&issuer=Acme');

// Server check: allow +-1 step of clock drift; also remember used steps to block replay
function verify(key, code, nowSec) {
  if (!/^\\d{6}$/.test(code)) return false;
  const step = Math.floor(nowSec / 30);
  for (const d of [-1, 0, 1])
    if (crypto.timingSafeEqual(Buffer.from(hotp(key, step + d)), Buffer.from(code))) return true;
  return false;
}
const code = totp(key, 1700000000);
console.log(code, verify(key, code, 1700000025), verify(key, code, 1700000095));`, out: `         59 94287082
 1111111109 07081804
 1111111111 14050471
 1234567890 89005924
 2000000000 69279037
20000000000 65353130
otpauth://totp/Acme:jane?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=Acme
921300 true false` },
          tips: [
            "TOTP secrets must be stored **encrypted** (reversible), not hashed, because the server needs them to compute codes.",
            "TOTP is still **phishable**: a fake site can relay the code in real time. Only origin-bound methods (WebAuthn) stop that.",
            "Push MFA needs **number matching** and rate limits, or attackers spam prompts until the user taps approve (MFA fatigue)."
          ],
          qa: [
            ["How does TOTP work?", "Server and app share a **secret** at enrolment (via QR code). Both compute **HMAC-SHA1(secret, floor(now / 30))**, take 4 bytes at an offset given by the last nibble (dynamic truncation), and reduce mod 10^6 to get 6 digits. The server accepts the current window and usually ±1 for clock drift. No network is needed on the phone."],
            ["Why is SMS considered a weak second factor?", "Codes can be stolen via **SIM swapping**, SS7 interception, malware reading messages, or a phishing page relaying them. It is still far better than no MFA, but TOTP apps and especially **FIDO2/passkeys** are stronger, and NIST classes SMS as a restricted authenticator."],
            ["What is MFA fatigue and how do you defend against it?", "An attacker with the password triggers **push notifications** repeatedly until the tired user taps approve. Defences: **number matching** (type the number shown on screen), showing location and app, rate-limiting prompts, alerting on denials, and moving to phishing-resistant FIDO2."],
            ["How would you design MFA recovery?", "Give users **one-time recovery codes** at enrolment (store them hashed), encourage registering **two factors** (e.g. a passkey and an authenticator app), and make account recovery slower and verified (support identity checks, cool-off period, notify all channels). Recovery is often the weakest link, so it must not be easier than login."]
          ]
        },
        {
          id: "passkeys", t: "Passkeys & WebAuthn (FIDO2)", level: "adv",
          tldr: "Passkeys replace passwords with a per-site key pair; the server stores only the public key and verifies a signed challenge.",
          points: [
            "**Registration**: server sends a random **challenge**, RP ID and user info → `navigator.credentials.create()` → authenticator creates a **new key pair for this site**, returns the public key, credential ID and attestation → server stores the public key.",
            "**Login**: server sends a challenge → `navigator.credentials.get()` → user verifies with fingerprint/face/PIN → authenticator **signs** the challenge plus origin data → server verifies with the stored public key.",
            "**Phishing-resistant**: the browser includes the real **origin** in the signed data and only offers credentials for the matching **RP ID**. A look-alike domain cannot get a usable signature.",
            "**Nothing reusable on the server**: a DB leak exposes public keys only. No shared secret, no credential stuffing.",
            "**Synced passkeys** live in a platform credential manager (iCloud Keychain, Google Password Manager) and survive device loss. **Device-bound** keys (hardware security keys) never leave the device; preferred for high assurance.",
            "Passkeys are discoverable credentials, enabling username-less login and browser **autofill** (`mediation: 'conditional'`)."
          ],
          table: {
            head: ["", "Password", "TOTP", "Passkey (WebAuthn)"],
            rows: [
              ["Server stores", "Hash", "Shared secret (encrypted)", "Public key"],
              ["Phishable", "Yes", "Yes (real-time relay)", "No (origin-bound)"],
              ["Reused across sites", "Often", "No", "Never (per-site keys)"],
              ["User effort", "Remember + type", "Open app + type", "Biometric / PIN"],
              ["DB leak impact", "Offline cracking", "Secrets usable if decrypted", "None for login"]
            ]
          },
          code: {
            title: "Browser side of registration and login (illustrative, use a server library to verify)",
            src: `// Registration (challenge and user.id come from the server as random bytes)
const cred = await navigator.credentials.create({
  publicKey: {
    challenge: serverChallenge,                 // ArrayBuffer, single use
    rp: { id: 'example.com', name: 'Example' },
    user: { id: userHandle, name: 'jane@example.com', displayName: 'Jane' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 },     // ES256
                       { type: 'public-key', alg: -257 }],  // RS256
    authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' }
  }
});
// send cred.rawId, cred.response.clientDataJSON, cred.response.attestationObject to server

// Login
const assertion = await navigator.credentials.get({
  publicKey: { challenge: loginChallenge, rpId: 'example.com', userVerification: 'preferred' }
});
// server checks: challenge, origin, rpIdHash, flags (UP/UV), signature with stored public key`
          },
          tips: [
            "The server must verify challenge, origin, RP ID hash, user-presence/verification flags and the signature. Use a maintained library (e.g. SimpleWebAuthn, webauthn4j, py_webauthn).",
            "Keep a fallback path (second passkey, recovery codes); a lost only-device with no recovery means account lockout.",
            "Ignore attestation unless you must restrict authenticator models; asking for it adds friction."
          ],
          qa: [
            ["What is a passkey and why is it more secure than a password?", "A **passkey** is a FIDO2/WebAuthn credential: a key pair created for one site, with the private key kept in the device or a password manager and unlocked by biometrics or PIN. The server stores only the **public key**, there is nothing to reuse or stuff, and signatures are bound to the site's **origin**, so phishing pages cannot use them."],
            ["Walk me through WebAuthn login.", "The server sends a random **challenge**. The browser calls `navigator.credentials.get()`, the authenticator checks the user (biometric/PIN) and **signs** the challenge together with the client data (which includes the origin) and authenticator data (RP ID hash, flags, counter). The server checks the challenge, origin, RP ID, flags and verifies the signature with the stored public key."],
            ["Synced passkeys vs hardware security keys?", "**Synced passkeys** are copied across a user's devices by the platform (Apple, Google, password managers): great usability and recovery, and still phishing-resistant. **Device-bound keys** like YubiKeys never export the private key: higher assurance, used for admins and regulated workforces, but need backup keys."]
          ]
        },
        {
          id: "api-keys", t: "API keys & HMAC request signing", level: "basic",
          tldr: "API keys identify a calling project; store only their hash, scope them, rotate them, and sign requests when integrity matters.",
          points: [
            "An **API key** is a long random secret that identifies a **client/project**, not a user. Good for server-to-server and quotas; poor for user delegation (use OAuth).",
            "Generate with a CSPRNG (≥ 128 bits), add a recognisable **prefix** (`sk_live_`) so secret scanners can catch leaks, and show it **once**.",
            "Store only a **hash** (a fast SHA-256 is fine because the key is high-entropy, unlike passwords). Keep a public key ID for lookup and logs.",
            "Give keys **scopes**, owners, expiry, and support **rotation** with two active keys at a time. Rate-limit per key.",
            "Send in a header (`Authorization` or `X-API-Key`), never in URLs. Never ship secret keys in frontend or mobile code.",
            "**HMAC request signing** (like AWS SigV4, webhook signatures): sign method, path, timestamp and body hash with a shared secret. Proves integrity and blocks replay via a time window; the secret never travels."
          ],
          code: [
            { title: "Issue, hash and verify API keys", src: `const crypto = require('node:crypto');
const sha256 = s => crypto.createHash('sha256').update(s).digest();
const db = new Map();                       // keyId -> record (never the raw key)

function createKey(owner, scopes) {
  const id = crypto.randomBytes(4).toString('hex');           // public lookup part
  const secret = crypto.randomBytes(24).toString('base64url'); // 192-bit secret
  const key = 'sk_live_' + id + '_' + secret;
  db.set(id, { owner, scopes, hash: sha256(key), revoked: false });
  return key;                               // show to the user ONCE
}

function authenticate(key) {
  const m = /^sk_live_([0-9a-f]{8})_([\\w-]{32})$/.exec(key || '');
  if (!m) return 'malformed';
  const rec = db.get(m[1]);
  if (!rec || rec.revoked) return 'unknown or revoked';
  // A fast hash is fine here: the key is long and random, not a human password
  return crypto.timingSafeEqual(sha256(key), rec.hash) ? rec.owner + ' ' + rec.scopes : 'bad key';
}

const key = createKey('acme-corp', ['orders:read']);
console.log(key.replace(/^(sk_live_)[0-9a-f]{8}_[\\w-]{32}$/, '$1<id>_<secret>'), key.length);
console.log(authenticate(key));
console.log(authenticate(key.slice(0, -1) + (key.endsWith('A') ? 'B' : 'A')));
db.get(key.split('_')[2]).revoked = true;
console.log(authenticate(key));`, out: `sk_live_<id>_<secret> 49
acme-corp orders:read
bad key
unknown or revoked` },
            { title: "HMAC request signing with replay window", src: `const crypto = require('node:crypto');
const SECRET = 'shared-secret-for-billing-svc';    // one per calling service

function sign(method, path, body, ts) {
  const bodyHash = crypto.createHash('sha256').update(body).digest('hex');
  const canonical = [method, path, ts, bodyHash].join('\\n');
  return crypto.createHmac('sha256', SECRET).update(canonical).digest('hex');
}

function verify(req, nowSec) {
  if (Math.abs(nowSec - req.ts) > 300) return 'reject: outside 5 min window (replay?)';
  const want = Buffer.from(sign(req.method, req.path, req.body, req.ts), 'hex');
  const got = Buffer.from(req.sig, 'hex');
  return got.length === want.length && crypto.timingSafeEqual(got, want) ? 'ok' : 'reject: bad signature';
}

const body = JSON.stringify({ invoice: 991, amount: 4200 });
const req = { method: 'POST', path: '/v1/charges', body, ts: 1700000000 };
req.sig = sign(req.method, req.path, req.body, req.ts);

console.log(verify(req, 1700000030));
console.log(verify({ ...req, body: body.replace('4200', '1') }, 1700000030));
console.log(verify(req, 1700009999));`, out: `ok
reject: bad signature
reject: outside 5 min window (replay?)` }
          ],
          tips: [
            "Verify webhook signatures over the **raw body bytes**; re-serialising parsed JSON changes the bytes and breaks the check.",
            "A timestamp window alone allows replays inside the window; also store recent nonces/request IDs if that matters."
          ],
          qa: [
            ["API keys vs OAuth tokens?", "An **API key** is a long-lived static secret that identifies an application, usually with fixed permissions; simple but hard to scope per user and painful when leaked. An **OAuth access token** is short-lived, scoped, issued for a user or client through a standard flow and revocable. Use keys for simple server-to-server access and OAuth when users delegate access."],
            ["How do you store API keys on the server?", "Never in plaintext. Split the key into a public **ID** and a secret part, store a **SHA-256 hash** of the key with its owner, scopes, created/last-used dates and status, and compare in constant time. A slow password hash is unnecessary because the key is random and long."],
            ["How do webhook signatures work?", "The sender computes an **HMAC** of the raw body (often with a timestamp) using a secret shared with the receiver and puts it in a header. The receiver recomputes it, compares in constant time and rejects old timestamps. This proves the request came from the sender and was not modified."]
          ]
        },
        {
          id: "mtls", t: "Mutual TLS (mTLS) & service identity", level: "adv",
          tldr: "In mTLS both client and server present certificates, so each side proves its identity during the TLS handshake.",
          points: [
            "Normal TLS: only the **server** proves identity with a certificate. **mTLS**: the server also sends `CertificateRequest`, and the client presents its certificate and proves possession of its private key.",
            "The server checks the client certificate chain against a trusted **CA**, validity dates, revocation, and maps the subject or SAN (e.g. a SPIFFE ID `spiffe://prod/billing`) to an identity.",
            "Used for **service-to-service** traffic (zero-trust networks), B2B APIs, IoT devices and banking APIs (FAPI).",
            "**Service meshes** (Istio, Linkerd) issue short-lived certificates to each workload automatically and do mTLS in the sidecar, so app code does not change.",
            "**Certificate-bound access tokens** (RFC 8705) put the cert thumbprint (`cnf.x5t#S256`) in the token; a stolen token is useless without the private key.",
            "Hard parts: running a private CA, rotation, revocation (prefer short lifetimes over CRLs), and TLS termination at load balancers (pass identity on securely)."
          ],
          table: {
            head: ["Method", "Secret on the wire?", "Replay risk", "Ops cost"],
            rows: [
              ["API key", "Yes, every request", "High if leaked", "Low"],
              ["HMAC signing", "No (signature only)", "Limited by time window", "Low–medium"],
              ["OAuth client credentials", "Token (short-lived)", "Until expiry", "Medium"],
              ["mTLS", "No (proof of key possession)", "None without private key", "High (PKI)"]
            ]
          },
          code: {
            title: "mTLS with curl and an nginx check (illustrative)", lang: "bash",
            src: `# Client presents its certificate and key; verifies the server with the private CA
curl --cert billing.crt --key billing.key --cacert internal-ca.crt \\
  https://ledger.internal/api/entries

# nginx side: require and verify client certs signed by the internal CA
#   ssl_client_certificate /etc/nginx/internal-ca.crt;
#   ssl_verify_client on;
#   proxy_set_header X-Client-DN $ssl_client_s_dn;   # strip this header from clients`
          },
          tips: [
            "If TLS terminates at a proxy, the backend must only accept identity headers from that proxy, and the proxy must strip client-supplied copies.",
            "mTLS proves which workload is calling, not which **user**; combine it with a user token when the call is on behalf of someone."
          ],
          qa: [
            ["What is mTLS and when would you use it?", "**Mutual TLS** adds client authentication to TLS: both sides present certificates and prove key possession during the handshake. I use it for **service-to-service** calls in a zero-trust network, partner B2B APIs and devices, usually through a service mesh that issues short-lived certs automatically."],
            ["mTLS vs API keys for service authentication?", "An **API key** is a bearer secret sent with every request; anyone who copies it can use it. With **mTLS** the private key never leaves the client and the proof is per connection, so there is nothing to replay. mTLS costs more to operate (PKI, rotation), which meshes and SPIFFE/SPIRE help with."],
            ["What is a sender-constrained token?", "A token bound to a key the client holds, so possession of the token alone is not enough. **mTLS-bound tokens** (RFC 8705) include the client certificate thumbprint; **DPoP** (RFC 9449) has the client sign a proof JWT per request with its own key. The API checks the binding on every call."]
          ]
        }
      ]
    },
    {
      g: "Authorization models",
      items: [
        {
          id: "authz-models", t: "RBAC vs ABAC vs ReBAC", level: "mid",
          tldr: "RBAC grants permissions through roles, ABAC evaluates attribute rules, and ReBAC follows relationships between users and objects.",
          points: [
            "**RBAC**: users → roles → permissions. Easy to audit and explain. Weakness: **role explosion** when access depends on context (`editor-of-team-x-in-eu`).",
            "**ABAC**: policies over attributes of the **subject** (dept, clearance), **resource** (owner, classification), **action** and **environment** (time, IP, device). Very flexible, harder to audit. Standards/engines: XACML, AWS IAM conditions, OPA/Rego, Cedar.",
            "**ReBAC**: access follows a **graph of relationships** (`user is member of group`, `group is viewer of folder`, `doc is in folder`). Natural for sharing (Google Drive, GitHub). Based on Google's **Zanzibar**; implementations include OpenFGA and SpiceDB.",
            "Check **permissions**, not role names, in code (`can(user, 'invoice:refund')`), so roles can change without code changes.",
            "Real systems mix them: RBAC for coarse access, ABAC conditions (tenant, ownership) and ReBAC for sharing.",
            "**Policy decision point** (PDP, the engine) vs **policy enforcement point** (PEP, the code that asks and obeys). Keep decisions centralised and enforcement everywhere."
          ],
          table: {
            head: ["", "RBAC", "ABAC", "ReBAC"],
            rows: [
              ["Decision based on", "Role membership", "Attributes + rules", "Relationship graph"],
              ["Example rule", "Admins can delete users", "Finance staff can read finance docs 9–18", "Viewers of a folder can view its docs"],
              ["Strength", "Simple, auditable", "Fine-grained, contextual", "Sharing, hierarchies, multi-tenant"],
              ["Weakness", "Role explosion", "Hard to audit and test", "Needs a graph store, consistency"],
              ["Tools", "Built into most frameworks", "OPA, Cedar, AWS IAM conditions", "OpenFGA, SpiceDB (Zanzibar)"]
            ]
          },
          code: [
            { title: "RBAC with role inheritance", src: `const ROLES = {
  viewer: { perms: ['doc:read'], inherits: [] },
  editor: { perms: ['doc:write'], inherits: ['viewer'] },
  admin:  { perms: ['doc:delete', 'user:manage'], inherits: ['editor'] }
};

function permsOf(role, seen = new Set()) {
  if (seen.has(role)) return seen;               // guard against cycles
  seen.add(role);
  const out = new Set(ROLES[role].perms);
  for (const parent of ROLES[role].inherits) for (const p of permsOf(parent, seen)) out.add(p);
  return out;
}

// Check PERMISSIONS in code, not role names: roles can change without code changes
const can = (user, perm) => user.roles.some(r => permsOf(r).has(perm));

const ann = { id: 'ann', roles: ['editor'] };
console.log([...permsOf('admin')].join(' '));
console.log(can(ann, 'doc:read'), can(ann, 'doc:write'), can(ann, 'doc:delete'));`, out: `doc:delete user:manage doc:write doc:read
true true false` },
            { title: "ABAC with deny-overrides", src: `// ABAC: rules over subject, resource, action and context attributes. Deny wins.
const policies = [
  { effect: 'allow', action: 'doc:read', when: (s, r) => s.dept === r.dept },
  { effect: 'allow', action: 'doc:edit', when: (s, r) => s.id === r.ownerId },
  { effect: 'deny',  action: '*', when: (s, r) => r.classification === 'secret' && s.clearance < 3 },
  { effect: 'deny',  action: 'doc:edit', when: (s, r, ctx) => ctx.hour < 9 || ctx.hour >= 18 }
];

function decide(subject, action, resource, ctx) {
  const hits = policies.filter(p => (p.action === '*' || p.action === action) && p.when(subject, resource, ctx));
  if (hits.some(p => p.effect === 'deny')) return 'deny';
  return hits.some(p => p.effect === 'allow') ? 'allow' : 'deny (default)';
}

const bob = { id: 'bob', dept: 'finance', clearance: 2 };
const report = { ownerId: 'bob', dept: 'finance', classification: 'internal' };
console.log(decide(bob, 'doc:read', report, { hour: 10 }));
console.log(decide(bob, 'doc:edit', report, { hour: 22 }));
console.log(decide(bob, 'doc:read', { ...report, classification: 'secret' }, { hour: 10 }));
console.log(decide(bob, 'doc:read', { ...report, dept: 'hr' }, { hour: 10 }));`, out: `allow
deny
deny
deny (default)` },
            { title: "ReBAC: Zanzibar-style relationship tuples", src: `// Zanzibar-style ReBAC: relationship tuples "object#relation@subject"
const tuples = new Set([
  'group:eng#member@user:alice',
  'folder:specs#viewer@group:eng#member',   // everyone in group eng can view the folder
  'doc:design#parent@folder:specs',
  'doc:design#owner@user:bob'
]);

// Schema: doc viewer = direct viewers + editors + viewers of the parent folder
const schema = {
  doc: { owner: [], editor: [{ computed: 'owner' }], viewer: [{ computed: 'editor' }, { fromParent: 'viewer' }] },
  folder: { viewer: [] }, group: { member: [] }
};

function check(object, relation, user) {
  for (const t of tuples) {
    const [lhs, subject] = t.split('@');
    if (lhs !== object + '#' + relation) continue;
    if (subject === user) return true;                          // direct tuple
    if (subject.includes('#')) {                                // userset, e.g. group:eng#member
      const [obj, rel] = subject.split('#');
      if (check(obj, rel, user)) return true;
    }
  }
  for (const rule of schema[object.split(':')[0]][relation] || []) {
    if (rule.computed && check(object, rule.computed, user)) return true;
    if (rule.fromParent) {
      for (const t of tuples) {
        if (t.startsWith(object + '#parent@') && check(t.split('@')[1], rule.fromParent, user)) return true;
      }
    }
  }
  return false;
}

console.log('alice view design:', check('doc:design', 'viewer', 'user:alice'));  // via folder -> group
console.log('bob view design:  ', check('doc:design', 'viewer', 'user:bob'));    // owner -> editor -> viewer
console.log('alice edit design:', check('doc:design', 'editor', 'user:alice'));
tuples.delete('group:eng#member@user:alice');                                     // alice leaves the team
console.log('after leaving eng:', check('doc:design', 'viewer', 'user:alice'));`, out: `alice view design: true
bob view design:   true
alice edit design: false
after leaving eng: false` }
          ],
          tips: [
            "Combine rules with **deny overrides allow** and **default deny**; it keeps policies predictable.",
            "Putting many roles in a JWT bloats it and makes changes slow to apply; for fine-grained data, ask a policy service at request time."
          ],
          qa: [
            ["RBAC vs ABAC?", "**RBAC** assigns permissions to roles and roles to users: simple to reason about and audit, good for coarse access. **ABAC** evaluates rules on attributes of the user, resource, action and environment, such as owner, department or time: fine-grained and contextual, but harder to audit. Many systems use RBAC for the base and ABAC conditions on top."],
            ["What is ReBAC and when is it the right choice?", "**Relationship-based access control** decides access by following relationships in a graph: Alice is a member of Eng, Eng can view the Specs folder, the doc is in Specs, so Alice can view the doc. It fits **sharing and hierarchies** (Google Drive, GitHub orgs, multi-tenant SaaS). Google's Zanzibar paper is the model; OpenFGA and SpiceDB implement it."],
            ["What is role explosion?", "When roles are used to encode context, you end up with hundreds of near-duplicate roles (`editor-eu`, `editor-eu-readonly-billing`...). It becomes impossible to audit. The fix is to keep roles coarse and add **attribute or relationship conditions** (ABAC/ReBAC) for context."],
            ["How would you design authorization for a multi-tenant SaaS?", "Every request carries a **tenant ID** from the verified token, never from the body. Data access is always scoped by tenant (row-level security or query filters). Within a tenant, roles give coarse permissions (admin, member), and ownership or sharing rules (ABAC/ReBAC) handle documents. Decisions go through one policy layer with deny-by-default, and denials are logged."]
          ]
        }
      ]
    },
    {
      g: "Attacks & defences",
      items: [
        {
          id: "attacks", t: "Common attacks: stuffing, fixation, JWT alg none", level: "adv",
          tldr: "Most auth breaches are credential reuse, broken session handling or tokens verified with attacker-chosen settings.",
          points: [
            "**Credential stuffing**: leaked username/password pairs from other sites tried at scale, one or two attempts per account from many IPs. Defences: **MFA**, breached-password checks (k-anonymity APIs like HIBP), rate limits per IP/account/device, bot detection, anomaly alerts.",
            "**Brute force / password spraying**: many guesses on one account, or one common password across many accounts. Use throttling and backoff; avoid hard lockouts that let attackers lock out real users.",
            "**User enumeration**: different messages or timing for “no such user” vs “wrong password”. Return one generic message and do the same work (hash a dummy) either way.",
            "**Session fixation**: attacker plants a known session ID, victim logs in with it, attacker shares the session. Fix: **issue a new session ID at login** and on privilege change.",
            "**JWT `alg: none`** and **alg confusion**: the verifier trusts the header's algorithm. Fix: allow-list algorithms per key in server config, reject `none`, use maintained libraries.",
            "Also: token leakage in URLs/logs, open redirects in OAuth `redirect_uri`, missing `state` (login CSRF), weak password reset tokens (must be random, single-use, short-lived, hashed)."
          ],
          table: {
            head: ["Attack", "What goes wrong", "Main defence"],
            rows: [
              ["Credential stuffing", "Reused passwords from other breaches", "MFA, breached-password check, rate limits"],
              ["Password spraying", "Common password vs many accounts", "Ban common passwords, per-IP limits"],
              ["Session fixation", "Session ID not changed at login", "Regenerate ID on login"],
              ["Session hijacking", "Cookie stolen (XSS, network)", "HttpOnly, Secure, short TTL, CSP"],
              ["JWT alg none / confusion", "Token picks its own verification", "Pin algorithm and key"],
              ["Open redirect in OAuth", "Code sent to attacker's URL", "Exact redirect URI matching"],
              ["Reset token abuse", "Guessable or reusable reset links", "Random, hashed, one-time, 15–60 min"]
            ]
          },
          code: [
            { title: "Rate limits: brute force vs credential stuffing", src: `// Fixed-window counters keyed by account AND by IP (use Redis INCR + EXPIRE in prod)
class Limiter {
  constructor(limit, windowSec) { this.limit = limit; this.windowSec = windowSec; this.hits = new Map(); }
  hit(key, nowSec) {
    const win = Math.floor(nowSec / this.windowSec);
    const k = key + ':' + win;
    const n = (this.hits.get(k) || 0) + 1;
    this.hits.set(k, n);
    return n <= this.limit;
  }
}
const perAccount = new Limiter(5, 900);     // 5 failures per account per 15 min
const perIp = new Limiter(20, 60);          // 20 attempts per IP per minute

function attempt(ip, user, now) {
  if (!perIp.hit(ip, now)) return 'ip throttled';
  if (!perAccount.hit(user, now)) return 'account throttled (CAPTCHA / backoff)';
  return 'checked password';
}

// Brute force: one account, many guesses
const r1 = [];
for (let i = 0; i < 7; i++) r1.push(attempt('1.2.3.4', 'alice', 1000 + i));
console.log(r1.slice(4).join(' | '));

// Credential stuffing: one guess per account, many accounts -> only the IP limit fires
const r2 = [];
for (let i = 0; i < 25; i++) r2.push(attempt('5.6.7.8', 'user' + i, 2000));
console.log(r2.filter(x => x === 'checked password').length, 'checked,', r2.filter(x => x === 'ip throttled').length, 'throttled');`, out: `checked password | account throttled (CAPTCHA / backoff) | account throttled (CAPTCHA / backoff)
20 checked, 5 throttled` },
            { title: "Session fixation fix: new ID at login", src: `const crypto = require('node:crypto');
const sessions = new Map();
const newId = () => crypto.randomBytes(32).toString('base64url');

function startAnonymous() { const id = newId(); sessions.set(id, { cart: ['book'] }); return id; }

// On login (and any privilege change) issue a NEW id and kill the old one
function login(oldId, userId) {
  const data = sessions.get(oldId) || {};
  sessions.delete(oldId);
  const id = newId();
  sessions.set(id, { ...data, userId, authAt: 1700000000 });
  return id;
}

const planted = startAnonymous();          // attacker gets this id into the victim's browser
const real = login(planted, 'victim');     // victim logs in
console.log('old id still works?', sessions.has(planted));
console.log('new session:', sessions.get(real));`, out: `old id still works? false
new session: { cart: [ 'book' ], userId: 'victim', authAt: 1700000000 }` },
            { title: "JWT alg none: naive vs strict verifier", src: `const crypto = require('node:crypto');
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const dec = s => JSON.parse(Buffer.from(s, 'base64url'));
const SECRET = 'server-secret';

// BAD: the token decides how it should be verified
function naiveVerify(token) {
  const [h, p, s] = token.split('.');
  if (dec(h).alg === 'none') return dec(p);
  const sig = crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest('base64url');
  if (sig !== s) throw new Error('bad signature');
  return dec(p);
}

// GOOD: the allowed algorithm is server configuration
function strictVerify(token, allowed = ['HS256']) {
  const [h, p, s] = token.split('.');
  const { alg } = dec(h);
  if (!allowed.includes(alg)) throw new Error('alg not allowed: ' + alg);
  const want = crypto.createHmac('sha256', SECRET).update(h + '.' + p).digest();
  const got = Buffer.from(s || '', 'base64url');
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) throw new Error('bad signature');
  return dec(p);
}

const attack = enc({ alg: 'none', typ: 'JWT' }) + '.' + enc({ sub: 'mallory', role: 'admin' }) + '.';
console.log('naive :', naiveVerify(attack));
try { strictVerify(attack); } catch (e) { console.log('strict:', e.message); }`, out: `naive : { sub: 'mallory', role: 'admin' }
strict: alg not allowed: none` }
          ],
          tips: [
            "Per-account limits alone do not stop stuffing (one try per account); combine IP, device fingerprint, ASN and global failure-rate signals.",
            "Log auth events (logins, failures, MFA changes, resets) with user, IP and user agent, and alert on spikes.",
            "Re-authenticate for sensitive actions (changing email, password or MFA, payouts): “step-up” auth."
          ],
          qa: [
            ["What is credential stuffing and how do you defend against it?", "Attackers take username/password pairs leaked from other sites and replay them against yours with bots, betting on **password reuse**. Defences in layers: **MFA** (best), rejecting **breached passwords** at signup and login, **rate limiting** by IP, account and device, bot detection/CAPTCHA on risk, monitoring login failure ratios, and notifying users of new-device logins."],
            ["Explain session fixation and its fix.", "The attacker gets a session ID they know into the victim's browser (a link, a subdomain cookie), the victim logs in, and if the server keeps the **same ID** after login, the attacker is now logged in too. Fix: **regenerate the session ID on login** and every privilege change, delete the old one, and use `__Host-` cookies so subdomains cannot plant IDs."],
            ["What is the JWT `alg: none` vulnerability?", "The JWT spec defines an **unsecured** algorithm `none` with an empty signature. Old libraries read `alg` from the token header and, seeing `none`, skipped verification, so attackers could forge any claims. Fix: the server decides the allowed algorithms (and key) in its config, rejects `none`, and uses an up-to-date library."],
            ["How do you avoid user enumeration on login and password reset?", "Return the **same message and status** for “unknown user” and “wrong password”, and for reset always say “if the account exists, we sent an email”. Also equalise **timing**: when the user does not exist, still run a password hash against a dummy value. Rate-limit both endpoints."],
            ["How do you build a secure password reset?", "Generate a **random token** (≥ 128 bits), store only its **hash** with user ID and a short expiry (15–60 min), and email a link. On use, check it is unused and unexpired, set the new password, **invalidate the token, all sessions and refresh tokens**, and notify the user. Do not reveal whether the email exists."]
          ]
        }
      ]
    }
  ]
});
