/* Dev Recall — Git interview cheat sheet.
   Sources consulted: git-scm.com reference docs and Pro Git book, git BreakingChanges (Git 3.0 plans),
   GitHub Docs (pull requests, protected branches, LFS, commit signing, push protection),
   conventionalcommits.org, semver.org, trunkbaseddevelopment.com, Atlassian Git tutorials, and common
   question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every snippet
   with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "git",
  module: "devops",
  title: "Git",
  sub: "Objects & refs, merge vs rebase, undoing mistakes, workflows",
  lang: "bash",
  intro: "Git questions show up in almost every engineering interview, from \"what does `git pull` do\" to \"you force-pushed over a teammate's work, now what?\". Interviewers want a **mental model**: Git is a graph of immutable commits plus movable pointers (refs). If you understand that, merge, rebase, reset and reflog all make sense. Read the 15-minute revision, then study the undo table near the end, since scenario questions are very common.",
  quick: [
    "**Git** is a distributed version control tool (2005, Linus Torvalds). **GitHub** is a hosting service around Git that adds pull requests, issues, Actions and permissions.",
    "Three areas: **working tree** (your files) → `git add` → **index / staging area** → `git commit` → **repository** (`.git`).",
    "Git stores **snapshots**, not diffs: a commit points to a **tree** (directory), trees point to **blobs** (file content) and other trees. Objects are named by a hash of their content.",
    "Object id = SHA-1 of `\"<type> <size>\\0\" + content`. SHA-256 repos exist (`git init --object-format=sha256`); Git 3.0 plans SHA-256 as the default for new repos.",
    "A **branch** is a movable pointer to a commit (a 41-byte file). **HEAD** usually points to a branch; **detached HEAD** means it points straight at a commit.",
    "`HEAD~2` = grandparent along first parents. `HEAD^2` = the second parent of a merge commit.",
    "**Fast-forward** just moves the pointer. A **3-way merge** uses the merge base and makes a merge commit. `--squash` stages all changes as one new commit with no merge link.",
    "**Rebase** replays your commits on a new base, creating new commits with new ids. Golden rule: never rebase commits that others already have.",
    "`reset --soft` moves the branch only; `--mixed` (default) also resets the index; `--hard` also resets the working tree. `revert` adds a new undo commit and is safe for shared history.",
    "`git restore` = file contents, `git switch` = branches. Both split the old overloaded `git checkout` (Git 2.23).",
    "**Reflog** records where HEAD and each branch pointed. Lost a commit after reset or rebase? `git reflog`, then `git reset --hard HEAD@{n}` or make a branch there.",
    "`git pull` = `fetch` + `merge` (or `rebase` with `--rebase` / `pull.rebase=true`). Use `--force-with-lease`, never plain `--force`, on shared branches.",
    "**Lightweight tag** = just a name for a commit. **Annotated tag** = a real object with tagger, date, message and optional signature. Use annotated tags for releases.",
    "`git bisect` binary-searches history for the commit that broke something: ~log2(N) tests. `git bisect run <script>` automates it.",
    "Strategies: **Git Flow** (develop + release branches), **GitHub Flow** (main + short feature branches + PRs), **trunk-based** (tiny branches, feature flags, deploy main).",
    "**Pushed a secret?** Revoke and rotate it first. Rewriting history (`git filter-repo`) comes second, because clones and forks may already have it."
  ],
  groups: [
    {
      g: "Foundations",
      items: [
        {
          id: "git-vs-github", t: "Git vs GitHub & distributed VCS", level: "basic",
          tldr: "Git is the version control tool on your machine. GitHub, GitLab and Bitbucket are services that host Git repos and add collaboration features.",
          points: [
            "**Git** is a free, open-source **distributed** version control system. Every clone has the full history, so commits, branches, log and diff work offline.",
            "**Centralized** systems (SVN, Perforce) keep history on one server, so most actions need the network. With Git, the server is a copy that the team agrees to treat as the source of truth.",
            "**GitHub** (owned by Microsoft since 2018) adds pull requests, code review, issues, Actions CI/CD, branch protection, forks, and security scanning. None of these are part of Git itself.",
            "A **remote** (usually `origin`) is just a named URL of another copy of the repository. Git syncs objects and refs with it using `fetch` and `push`.",
            "Git is a **content-addressable** store: everything is named by a hash of its content, which gives integrity checks for free."
          ],
          table: {
            title: "Git vs GitHub",
            head: ["", "Git", "GitHub"],
            rows: [
              ["What it is", "Command-line tool and file format", "Web platform and hosting service"],
              ["Runs where", "Your machine (and servers)", "Cloud (or GitHub Enterprise Server)"],
              ["Gives you", "Commits, branches, merge, history", "PRs, reviews, issues, Actions, permissions"],
              ["Alternatives", "Mercurial, SVN, Perforce", "GitLab, Bitbucket, Azure Repos, Gitea"],
              ["Needs network?", "Only for fetch, pull, push", "Yes"]
            ]
          },
          code: {
            title: "First-time setup",
            src: `git config --global user.name  "Asha Rao"
git config --global user.email "asha@example.com"
git config --global init.defaultBranch main
git config --global pull.rebase true        # optional: rebase instead of merge on pull

git init my-app            # new repo (creates my-app/.git)
git clone https://github.com/org/app.git   # copy an existing repo with full history
git remote -v              # list remotes
# origin  https://github.com/org/app.git (fetch)
# origin  https://github.com/org/app.git (push)`
          },
          tips: [
            "\"Git is GitHub\" is a classic junior mistake. Say clearly that a **pull request is a GitHub feature**, not a Git command.",
            "Config levels: `--system` < `--global` (`~/.gitconfig`) < `--local` (`.git/config`). The closest one wins. Use `git config --list --show-origin` to debug."
          ],
          qa: [
            ["What is the difference between Git and GitHub?", "**Git** is the distributed version control tool. It tracks history, branches and merges, and works fully offline. **GitHub** is a hosting platform built around Git. It stores remote repos and adds collaboration: **pull requests**, code review, issues, Actions CI and access control. You can use Git with no GitHub at all, for example with GitLab or a plain SSH server."],
            ["Why is Git called distributed, and what are the benefits?", "Every clone is a **full copy of the repository**, including all history. So most operations (commit, log, diff, branch) are local and fast, you can work offline, and every clone acts as a backup. The \"central\" server is only a convention. The cost is that very large repos or binary files are heavy to clone, which LFS and partial clone help with."]
          ]
        },
        {
          id: "three-areas", t: "Working tree, index & repository (+ diff)", level: "basic",
          tldr: "Changes move from the working tree, to the index (staging area) with `git add`, to the repository with `git commit`. `git diff` compares these areas.",
          points: [
            "**Working tree**: the files you edit on disk. **Index** (staging area, `.git/index`): the exact snapshot the next commit will contain. **Repository**: the commit objects in `.git/objects`.",
            "Staging lets you build **focused commits**: `git add -p` stages single hunks, so one file can be split across two commits.",
            "File states: **untracked** → `add` → **staged** → `commit` → **unmodified** → edit → **modified**.",
            "`git status` compares HEAD vs index (\"Changes to be committed\") and index vs working tree (\"Changes not staged\").",
            "`git diff` = working tree vs index. `git diff --staged` (same as `--cached`) = index vs HEAD. `git diff HEAD` = working tree vs HEAD.",
            "`git diff a..b` compares the two tips. `git diff a...b` compares the **merge base** of a and b with b, which shows \"what my branch changed\", like a PR view."
          ],
          table: {
            title: "Which diff compares what",
            head: ["Command", "Left side", "Right side", "Typical use"],
            rows: [
              ["`git diff`", "Index", "Working tree", "What have I not staged yet?"],
              ["`git diff --staged`", "HEAD", "Index", "What will this commit contain?"],
              ["`git diff HEAD`", "HEAD", "Working tree", "All my local changes"],
              ["`git diff main..feature`", "main tip", "feature tip", "Exact difference between two tips"],
              ["`git diff main...feature`", "merge-base(main, feature)", "feature tip", "What the feature branch changed (PR view)"],
              ["`git diff --stat / --name-only`", "-", "-", "Summary instead of full patch"]
            ]
          },
          code: {
            src: `echo "debug=true" >> app.conf
git status --short
#  M app.conf          (space then M: modified, not staged)
git add -p app.conf    # pick hunks interactively (y/n/s/e)
git status --short
# M  app.conf          (M in first column: staged)
git diff --staged      # review exactly what will be committed
git restore --staged app.conf   # unstage, keep the edit
git restore app.conf            # throw away the working-tree edit (careful!)`
          },
          tips: [
            "`git diff` shows nothing after `git add`. That surprises people. The change moved to the index, so use `git diff --staged`.",
            "`git diff --word-diff` is handy for prose or long lines. `git diff -w` ignores whitespace changes.",
            "`git commit -a` stages modified **tracked** files only. New untracked files still need `git add`."
          ],
          qa: [
            ["What is the staging area (index) and why does Git have it?", "The **index** is a file (`.git/index`) that holds the snapshot for the **next commit**. It sits between your working tree and the repository. It lets you commit only part of your changes, even single hunks with `git add -p`, so each commit is small and focused. It also caches file stat data, which makes `git status` fast."],
            ["Difference between `git diff`, `git diff --staged` and `git diff HEAD`?", "`git diff` shows **unstaged** changes (working tree vs index). `git diff --staged` shows **staged** changes (index vs last commit), i.e. what `git commit` will record. `git diff HEAD` shows **everything** since the last commit, staged and unstaged together."],
            ["Difference between `git diff a..b` and `git diff a...b`?", "Two dots compares the **two tips directly**, so changes made on `a` since the split also show up, reversed. Three dots compares the **merge base** with `b`, so you only see what `b` added. That is what a pull request shows. Note that for `git log` the meanings differ: `a..b` means commits in b not in a, and `a...b` means the symmetric difference."]
          ],
          hood: {
            impl: "The index is a sorted list of paths, each with mode, blob id and cached stat info; `git commit` turns it into tree objects.",
            diagram: `  working tree          index (.git/index)        repository
 ┌──────────────┐  add  ┌──────────────────┐ commit ┌────────────────┐
 │ src/app.js   │──────▶│ src/app.js → b7e │───────▶│ commit 9f2     │
 │ README.md    │       │ README.md  → 41a │        │  └ tree 3c0    │
 │ notes.tmp ✗  │       │ (ignored files   │        │     ├ blob b7e │
 └──────────────┘       │  never added)    │        │     └ blob 41a │
        ▲               └──────────────────┘        └────────────────┘
        │       restore / checkout (copy back out)          │
        └───────────────────────────────────────────────────┘`,
            points: [
              "`git add` writes the blob into `.git/objects` right away and records its id in the index.",
              "`git commit` builds tree objects from the index, then writes a commit that points to the root tree and the parent commit(s).",
              "`git status` uses cached size and mtime in the index to skip re-hashing files that did not change."
            ]
          }
        },
        {
          id: "object-model", t: "Object model: blob, tree, commit, tag", level: "mid",
          tldr: "Git is a content-addressable key-value store of four immutable object types, each named by the hash of its content.",
          points: [
            "**Blob**: file contents only. No name and no permissions. Two identical files anywhere in history share one blob.",
            "**Tree**: a directory listing. Each entry is mode + name + id of a blob or sub-tree.",
            "**Commit**: a root tree id, zero or more parent ids, author, committer, timestamps and message. Changing any of these gives a new id, so **history cannot be edited in place**. It can only be replaced.",
            "**Tag** (annotated): points to an object (usually a commit) and adds tagger, date, message and optional signature.",
            "Object id = hash of `\"<type> <size>\\0\" + content`. Loose objects are zlib-compressed in `.git/objects/ab/cdef...`. `git gc` packs them into **packfiles** with delta compression.",
            "**SHA-1 → SHA-256**: SHA-1 collisions became practical (SHAttered, 2017). Git now uses hardened SHA-1 that detects known collision attacks. SHA-256 repos are supported (`--object-format=sha256`), and Git 3.0 plans to make SHA-256 the default for new repos. Hosting support is still catching up."
          ],
          code: {
            title: "Recomputing Git ids by hand (matches `git hash-object` and real commits)",
            lang: "py",
            src: `import hashlib

def git_hash(kind, body):
    header = f"{kind} {len(body)}\\0".encode()
    return hashlib.sha1(header + body).hexdigest()

blob = git_hash("blob", b"hello\\n")
print("blob  ", blob)

# tree entry: "<mode> <name>\\0" + 20 raw bytes of the blob id
tree_body = b"100644 a.txt\\0" + bytes.fromhex(blob)
tree = git_hash("tree", tree_body)
print("tree  ", tree)

commit_body = (
    f"tree {tree}\\n"
    "author A <a@x> 1767225600 +0000\\n"
    "committer A <a@x> 1767225600 +0000\\n"
    "\\n"
    "init\\n"
).encode()
print("commit", git_hash("commit", commit_body))

# change one byte of content -> a completely different id
print("blob2 ", git_hash("blob", b"hello!\\n"))
print("sha256", hashlib.sha256(b"blob 6\\0hello\\n").hexdigest()[:16] + "...")`,
            out: `blob   ce013625030ba8dba906f756967f9e9ca394464a
tree   2e81171448eb9f2ee3821e3d447aa6b2fe3ddba1
commit 057cc6664bac2db3dbf2ee0cd69b03ff2a78f1f9
blob2  4effa19f4f75f846c3229b9dbdbad14eff362f32
sha256 2cf8d83d9ee29543...`
          },
          tips: [
            "Explore objects with plumbing: `git cat-file -t <id>` (type), `git cat-file -p <id>` (pretty print), `git ls-tree HEAD`, `git rev-parse HEAD`.",
            "Git does not store renames. `git log --follow` and `diff -M` **detect** them by comparing content similarity.",
            "Empty directories cannot be tracked, because a tree only exists if it has entries. People add a `.gitkeep` file."
          ],
          qa: [
            ["Does Git store diffs or snapshots?", "**Snapshots.** Each commit points to a full tree of the project. Unchanged files reuse the same blob ids, so a snapshot is cheap. Diffs are computed when you ask for them. Inside **packfiles** Git does use delta compression for storage, but that is a storage detail, not the data model."],
            ["What are the four Git object types?", "**Blob** (file contents), **tree** (directory: names, modes and pointers to blobs/trees), **commit** (tree + parents + author/committer + message) and annotated **tag** (named, signed pointer to an object). All are immutable and addressed by their hash."],
            ["Why does amending or rebasing change the commit hash?", "A commit's id is a **hash of its content**, and that content includes the parent id, tree id, timestamps and message. Change any of them and you get a new object with a new id. The old commit still exists until garbage collection. This also means every descendant commit gets a new id too, which is why rewriting shared history hurts."],
            ["Is SHA-1 in Git a security problem? What is the SHA-256 transition?", "SHA-1 has practical collision attacks, so Git switched to **collision-detecting SHA-1**, which rejects the known attack patterns. The long-term fix is **SHA-256** object format, available with `git init --object-format=sha256`. Git 3.0 plans to make it the default. The main blocker is ecosystem support (forges, libraries, tools), and mixing SHA-1 and SHA-256 repos needs interop work that is still in progress. For trust, **signed commits and tags** matter more than the hash alone."]
          ],
          hood: {
            impl: "A commit is a small text object that names a root tree; the tree fans out into sub-trees and blobs, all shared between snapshots.",
            diagram: `  commit 9f2 ──parent──▶ commit 4a1 ──parent──▶ ...
       │                      │
       ▼                      ▼
  ┌─────────┐            ┌─────────┐
  │ tree 3c │            │ tree 8d │
  └──┬───┬──┘            └──┬───┬──┘
     │   │ src/        src/ │   │ README.md
     │   └──────▶ tree e5 ◀─┘   ▼
     │ README.md   (same id,   blob 41a (old)
     ▼              shared)
  blob b7e (new)`,
            points: [
              "Unchanged files and folders point to the **same** objects, so a new commit only adds the blobs and trees on the changed path.",
              "Because ids depend on content, `git fsck` can verify the whole history. One flipped bit gives a hash mismatch.",
              "Packfiles store objects as deltas against similar objects, so even big histories stay small on disk."
            ]
          }
        },
        {
          id: "refs-head", t: "Refs, HEAD, branches & detached HEAD", level: "basic",
          tldr: "A branch is a named pointer to a commit. HEAD says which branch (or commit) you are on. Committing moves the current branch forward.",
          points: [
            "Refs live in `.git/refs/heads/*` (local branches), `refs/remotes/origin/*` (remote-tracking) and `refs/tags/*`. Many are packed into `.git/packed-refs`. Git 3.0 plans the **reftable** backend as default.",
            "**HEAD** is normally symbolic: `ref: refs/heads/main`. When you commit, Git moves the branch HEAD points to.",
            "Creating a branch is **O(1)**: it writes one pointer. Nothing is copied. That is why Git branching is cheap compared to SVN.",
            "**Detached HEAD**: HEAD holds a commit id directly (after `git switch --detach <id>`, checking out a tag, or during rebase/bisect). New commits there belong to no branch.",
            "If you leave a detached HEAD, those commits become **unreachable** and are later garbage-collected. Save them with `git switch -c new-branch` first.",
            "Relative refs: `HEAD~3` (3 first-parents back), `HEAD^2` (second parent of a merge), `main@{1}` (previous value of main from reflog), `@{u}` (upstream branch)."
          ],
          code: [
            {
              title: "Branches really are just pointers (simulation)",
              lang: "js",
              src: `// A tiny model of Git refs: branches are just names that point to commit ids.
const commits = {};             // id -> { parent, msg }
const refs = { main: null };    // refs/heads/*
let HEAD = { ref: 'main' };     // symbolic: "ref: refs/heads/main"
let n = 0;

const tip = () => (HEAD.ref ? refs[HEAD.ref] : HEAD.id);
function commit(msg) {
  const id = 'c' + ++n;
  commits[id] = { parent: tip(), msg };
  if (HEAD.ref) refs[HEAD.ref] = id;   // move the current branch
  else HEAD.id = id;                   // detached: only HEAD moves
  return id;
}
const show = label => console.log(label.padEnd(16), JSON.stringify(refs), 'HEAD ->', HEAD.ref || HEAD.id);

commit('init'); commit('add login');
show('after 2 commits');
refs.feature = tip();                  // git branch feature: O(1), no copying
HEAD = { ref: 'feature' };             // git switch feature
commit('wip');
show('on feature');
HEAD = { id: 'c1' };                   // git switch --detach c1
const orphan = commit('experiment');
show('detached');
HEAD = { ref: 'main' };                // leave: nothing points at the experiment
const reachable = new Set();
for (const r of Object.values(refs)) for (let c = r; c; c = commits[c].parent) reachable.add(c);
console.log(orphan, 'reachable?', reachable.has(orphan));`,
              out: `after 2 commits  {"main":"c2"} HEAD -> main
on feature       {"main":"c2","feature":"c3"} HEAD -> feature
detached         {"main":"c2","feature":"c3"} HEAD -> c4
c4 reachable? false`
            },
            {
              title: "Everyday branch commands",
              src: `cat .git/HEAD                 # ref: refs/heads/main
git branch feature/login      # create (does not switch)
git switch feature/login      # switch (Git 2.23+; old way: git checkout)
git switch -c fix/npe         # create + switch
git switch -                  # back to the previous branch
git branch -vv                # tips + upstream + ahead/behind
git branch -d fix/npe         # delete if merged (-D forces)
git branch --merged main      # branches already merged into main

git switch --detach v2.1.0    # look around an old release
git switch -c hotfix/2.1.1    # keep work done while detached`
            }
          ],
          tips: [
            "`HEAD~1` and `HEAD^` are the same thing. They differ only on merges: `HEAD^2` is the merged-in parent, while `HEAD~2` is the grandparent.",
            "Remote-tracking branches like `origin/main` only move on `fetch`/`pull`/`push`. They are your last known view of the remote, not a live view."
          ],
          qa: [
            ["What is a branch in Git?", "A **branch is a lightweight movable pointer** to a commit, stored as a ref file containing a commit id. Creating one costs nothing because no files are copied. When you commit on a branch, Git writes the new commit with the old tip as parent and moves the pointer forward."],
            ["What is HEAD, and what is a detached HEAD?", "**HEAD** is the pointer to what you have checked out. Normally it points to a branch name (symbolic ref), so commits advance that branch. In **detached HEAD** state it points directly to a commit, for example after checking out a tag or an old commit. You can commit there, but no branch tracks those commits. If you switch away they become unreachable, so create a branch with `git switch -c name` to keep them."],
            ["Difference between `HEAD~2` and `HEAD^2`?", "`~n` walks **n generations back** along first parents, so `HEAD~2` is the grandparent. `^n` picks the **n-th parent** of a commit, so `HEAD^2` is the second parent of a merge commit (the branch that was merged in). On a non-merge commit, `HEAD^2` does not exist."]
          ]
        },
        {
          id: "commit-ignore", t: "Commits, amend & .gitignore", level: "basic",
          tldr: "Make small, focused commits with clear messages. `--amend` replaces the last commit. `.gitignore` stops untracked files from being added.",
          points: [
            "Good commit: **one logical change**, builds and passes tests, subject ≤ ~50 chars in imperative mood (\"Add retry to payment client\"), blank line, body that explains **why**.",
            "`git commit --amend` makes a **new** commit that replaces the last one (fix the message, add a forgotten file). Use `--no-edit` to keep the message. Only amend commits you have not pushed, or be ready to force-push your own branch.",
            "`.gitignore` patterns: `*.log`, `build/` (directory), `/config.local` (root only), `**/tmp`, and `!keep.log` to re-include. Later rules win.",
            "Ignore rules only affect **untracked** files. If a file is already tracked, run `git rm --cached file` then commit, and the ignore rule applies from then on.",
            "Other ignore sources: `.git/info/exclude` (local only, not shared) and a global file via `core.excludesFile` (for editor and OS junk like `.DS_Store`).",
            "Debug with `git check-ignore -v path`. It prints which file and line ignored it."
          ],
          code: {
            src: `# .gitignore
node_modules/
dist/
*.log
.env
.env.*
!.env.example        # re-include the template

git add .gitignore && git commit -m "Ignore build output and env files"

# stop tracking a file that was committed by mistake (keeps it on disk)
git rm --cached .env
git commit -m "Stop tracking .env"

# forgot a file / typo in message on the last (unpushed) commit
git add src/forgotten.ts
git commit --amend --no-edit
git commit --amend -m "Fix login redirect loop"

git check-ignore -v dist/app.js
# .gitignore:2:dist/	dist/app.js`
          },
          tips: [
            "You **cannot re-include a file if its parent directory is ignored**. `logs/` + `!logs/keep.txt` will not work. Use `logs/*` + `!logs/keep.txt` instead.",
            "`git rm --cached` removes the file from the repo going forward, but it is still in **old commits**. If it was a secret, treat it as leaked."
          ],
          qa: [
            ["I added a file to `.gitignore` but Git still tracks it. Why?", "`.gitignore` only applies to **untracked** files. The file was already in the index, so Git keeps tracking changes. Run `git rm --cached <file>` (or `-r` for a folder), commit, and from then on it is ignored. The file stays on your disk."],
            ["What does `git commit --amend` do, and when is it dangerous?", "It **replaces** the last commit with a new one that has the current index and (optionally) a new message. The old commit is gone from the branch, though still in the reflog. It is dangerous after pushing: others may have the old commit, so you would need a force-push, which rewrites shared history. Amend freely on your own unpushed or personal branches."],
            ["What makes a good commit message?", "A short **imperative subject** (\"Fix null check in parser\"), around 50 characters, then a blank line, then a body explaining **why** the change was made and any side effects. The diff already shows *what*. Many teams also use **Conventional Commits** (`fix:`, `feat:`) so tools can build changelogs and pick version numbers."]
          ]
        }
      ]
    },
    {
      g: "Branching & integrating",
      items: [
        {
          id: "merge", t: "Merging: fast-forward, 3-way & squash", level: "basic",
          tldr: "If your branch has not moved, Git just slides the pointer forward. If both sides moved, it does a 3-way merge from the common ancestor and records a merge commit.",
          points: [
            "**Fast-forward**: the target is an ancestor of the source, so the branch pointer just moves. No new commit, and history stays linear.",
            "**3-way merge**: both branches have new commits. Git finds the **merge base** (best common ancestor), combines both sets of changes, and creates a **merge commit with two parents**.",
            "`--no-ff` forces a merge commit even when a fast-forward is possible, which keeps a visible \"feature landed here\" bubble. `--ff-only` refuses anything but a fast-forward.",
            "`--squash` applies all changes from the branch to the index as **one new commit with a single parent**. Git does not record the merge, so merging that branch again later can cause conflicts.",
            "The default merge strategy is **ort** (since Git 2.34; it replaced `recursive`). Options like `-X ours` / `-X theirs` choose a side only for **conflicting hunks**.",
            "GitHub's PR buttons map to these: **Create a merge commit**, **Squash and merge**, **Rebase and merge**."
          ],
          table: {
            title: "Merge types compared",
            head: ["Type", "New commit?", "Parents", "History", "When"],
            rows: [
              ["Fast-forward", "No", "-", "Linear", "Target did not move"],
              ["3-way (`--no-ff`)", "Merge commit", "2", "Shows branch structure", "Keep feature context, release merges"],
              ["Squash", "One normal commit", "1", "Linear, branch detail lost", "Messy WIP branch, one PR = one commit"],
              ["Rebase + ff", "Copies of each commit", "1 each", "Linear, keeps each commit", "Clean, meaningful commits"]
            ]
          },
          code: [
            {
              title: "Fast-forward or 3-way? (ancestry check)",
              lang: "js",
              src: `// Is a fast-forward possible? Only if the current tip is an ancestor of the other tip.
const parents = { A: [], B: ['A'], C: ['B'], D: ['B'], E: ['D'] };
//   A - B - C        main
//        \\
//         D - E      feature
function ancestors(c, seen = new Set()) {
  if (seen.has(c)) return seen;
  seen.add(c);
  for (const p of parents[c]) ancestors(p, seen);
  return seen;
}
function mergeBase(x, y) {
  const ax = ancestors(x);
  // pick a common ancestor that is not an ancestor of another common ancestor
  const common = [...ancestors(y)].filter(c => ax.has(c));
  return common.find(c => !common.some(o => o !== c && ancestors(o).has(c)));
}
function plan(into, from) {
  if (ancestors(into).has(from)) return 'already up to date';
  if (ancestors(from).has(into)) return 'fast-forward';
  return 'three-way merge, base ' + mergeBase(into, from);
}
console.log('merge E into B:', plan('B', 'E'));
console.log('merge E into C:', plan('C', 'E'));
console.log('merge A into C:', plan('C', 'A'));`,
              out: `merge E into B: fast-forward
merge E into C: three-way merge, base B
merge A into C: already up to date`
            },
            {
              title: "Merge commands",
              src: `git switch main
git merge feature            # ff if possible, else merge commit
git merge --no-ff feature    # always create a merge commit
git merge --ff-only origin/main   # fail instead of creating a merge
git merge --squash feature && git commit -m "Add login (#42)"
git merge-base main feature  # print the common ancestor
git log --oneline --graph --all   # see the shape`
            }
          ],
          tips: [
            "After `--squash`, delete the feature branch. Git does not know it was merged, so `git branch -d` will complain and you need `-D`.",
            "`-X theirs` (strategy option) is not the same as `-s ours` (strategy). `-s ours` ignores the other branch completely and keeps your tree."
          ],
          qa: [
            ["What is a fast-forward merge?", "When the branch you merge into has **no new commits** since the other branch split off, Git just moves its pointer forward to the other tip. No merge commit is made and history stays linear. Use `--no-ff` if you want a merge commit anyway."],
            ["How does a three-way merge work?", "Git takes three snapshots: the **merge base** (common ancestor), our tip and their tip. For each change: if only one side changed something relative to the base, take that side. If both changed it the same way, take it. If both changed it **differently**, that is a **conflict**. The result is a merge commit with two parents."],
            ["Squash merge vs regular merge vs rebase merge: which would you pick?", "**Squash** when the branch has noisy WIP commits and you want one commit per PR on main. It is easy to revert, but individual commits and the merge link are lost. **Merge commit** when you want to keep the real branch history and who merged when. **Rebase-and-merge** when the branch already has clean, meaningful commits and you want a linear history. Teams usually pick one and enforce it in repo settings."]
          ]
        },
        {
          id: "conflicts", t: "Merge conflicts & resolution", level: "mid",
          tldr: "A conflict happens when both sides changed the same lines (or one edited a file the other deleted). Git stops, marks the file, and waits for you to decide.",
          points: [
            "Conflict markers: `<<<<<<<` ours, `=======`, `>>>>>>>` theirs. With `merge.conflictStyle=zdiff3` you also see the base version between `|||||||` and `=======`, which makes the intent clear.",
            "Flow: `git status` (lists unmerged paths) → edit files or use a merge tool → `git add` each file → `git commit` (merge) or `git rebase --continue`.",
            "Bail out anytime: `git merge --abort`, `git rebase --abort`, `git cherry-pick --abort`.",
            "Take a whole side for one file: `git checkout --ours file` or `--theirs file`, then `git add`. **During a rebase, ours and theirs are swapped**: ours = the branch you are rebasing onto, theirs = your commit being replayed.",
            "`git rerere` (\"reuse recorded resolution\", `rerere.enabled=true`) remembers how you fixed a conflict and reapplies it next time. Useful for long-lived branches and repeated rebases.",
            "Prevent conflicts: small PRs, merge or rebase from main often, avoid mass reformatting, and agree on formatters."
          ],
          code: [
            {
              title: "The 3-way rule that decides conflicts",
              lang: "py",
              src: `# Three-way merge rule, line by line (real Git works on hunks, same idea).
def merge_line(base, ours, theirs):
    if ours == theirs:
        return ours                 # both same (or both unchanged)
    if ours == base:
        return theirs               # only they changed it
    if theirs == base:
        return ours                 # only we changed it
    return f"<<<<<<< ours\\n{ours}\\n||||||| base\\n{base}\\n=======\\n{theirs}\\n>>>>>>> theirs"

base   = ["timeout = 30", "retries = 3", "log = info"]
ours   = ["timeout = 60", "retries = 3", "log = debug"]
theirs = ["timeout = 30", "retries = 5", "log = warn"]

for b, o, t in zip(base, ours, theirs):
    print(merge_line(b, o, t))`,
              out: `timeout = 60
retries = 5
<<<<<<< ours
log = debug
||||||| base
log = info
=======
log = warn
>>>>>>> theirs`
            },
            {
              title: "Resolving in practice",
              src: `git merge feature
# CONFLICT (content): Merge conflict in src/config.ts
# Automatic merge failed; fix conflicts and then commit the result.
git status                     # "both modified: src/config.ts"
git diff                       # combined diff of the conflict
git log --merge -p src/config.ts   # commits on both sides touching it
# ...edit, remove markers, run tests...
git add src/config.ts
git commit                     # concludes the merge

git checkout --theirs package-lock.json && npm install && git add package-lock.json
git config --global merge.conflictStyle zdiff3
git config --global rerere.enabled true`
            }
          ],
          tips: [
            "Never commit files that still contain markers. Many teams add a pre-commit check or CI grep for `<<<<<<<`.",
            "For lock files, do not hand-merge. Take one side and regenerate with the package manager."
          ],
          qa: [
            ["How do you resolve a merge conflict?", "Run `git status` to see **unmerged paths**. Open each file, understand both sides (zdiff3 shows the base too), and edit to the correct combined result, removing the markers. Run the build and tests, then `git add` each resolved file and `git commit` (or `git rebase --continue`). If it gets messy, `git merge --abort` returns to the state before the merge."],
            ["In a rebase conflict, what do \"ours\" and \"theirs\" mean?", "They are **reversed** compared to merge. A rebase checks out the upstream and replays your commits on top. So **ours = the upstream/base** you are rebasing onto, and **theirs = your own commit** being applied. People often pick `--ours` thinking it keeps their work and lose it."],
            ["What is `git rerere`?", "**Reuse Recorded Resolution.** When enabled, Git records the conflict shape and your fix. If the same conflict appears again, for example when you rebase a long-lived branch repeatedly or redo a merge, Git applies your earlier resolution automatically. You still review and `git add` the result."]
          ]
        },
        {
          id: "rebase", t: "Rebase, interactive rebase & autosquash", level: "mid",
          tldr: "Rebase replays your commits on top of another base, creating new commits for a linear history. Interactive rebase lets you squash, reword, reorder or drop commits before sharing.",
          points: [
            "`git rebase main` (while on feature): find the merge base, save your commits as patches, move to main's tip, and re-apply them one by one. Each gets a **new id**.",
            "**Golden rule**: never rebase commits that exist outside your repo and that others may have built on (shared `main`, a teammate's branch). Rebasing your own feature branch before merging is fine.",
            "`git rebase -i HEAD~5` opens a todo list: `pick`, `reword` (edit message), `edit` (stop to amend), `squash` (meld into previous and combine messages), `fixup` (meld and drop this message), `drop`, plus reordering lines.",
            "**Autosquash**: `git commit --fixup=<sha>` creates `fixup! <subject>`. Later `git rebase -i --autosquash main` moves it under its target and marks it `fixup` automatically. Set `rebase.autoSquash=true` to make it the default.",
            "`git rebase --onto new-base old-base branch` moves only part of a branch, for example when a feature was started from the wrong branch.",
            "`--update-refs` (Git 2.38+) also moves other branches that point into the rebased range, which helps with **stacked PRs**."
          ],
          table: {
            title: "Merge vs rebase",
            head: ["", "Merge", "Rebase"],
            rows: [
              ["History", "True, non-linear, shows when branches joined", "Linear, as if written on top of latest main"],
              ["Commits", "Existing commits kept; adds a merge commit", "Commits rewritten with new ids"],
              ["Safe on shared branches?", "Yes", "No (golden rule)"],
              ["Conflicts", "Resolved once, in the merge commit", "Possibly once per replayed commit"],
              ["Bisect / log", "Merge bubbles can be noisy", "Easy to read and bisect"],
              ["Undo", "`git revert -m 1 <merge>` or reset", "Reflog: `git reset --hard ORIG_HEAD`"]
            ]
          },
          code: {
            src: `git switch feature
git fetch origin
git rebase origin/main            # replay my commits on the latest main
# conflict? fix files, then:
git add . && git rebase --continue   # or --skip / --abort

# clean up before opening the PR
git rebase -i origin/main
# pick   a1b2c3 Add login form
# fixup  d4e5f6 fix typo
# reword 0718aa Add validation
# drop   9c9c9c debug logging

# autosquash workflow
git commit --fixup=a1b2c3         # creates "fixup! Add login form"
git rebase -i --autosquash origin/main

# moved my branch from the wrong base: replay only commits after old-base
git rebase --onto main old-base feature
git push --force-with-lease       # my own branch only`
          },
          tips: [
            "If a rebase went wrong, `git reset --hard ORIG_HEAD` (right after) or find the old tip in `git reflog`.",
            "`git pull --rebase` rebases your **unpushed local commits** on top of the remote ones. That is safe and avoids pointless merge commits.",
            "`git commit --fixup=amend:<sha>` and `--fixup=reword:<sha>` also change the target's message during autosquash."
          ],
          qa: [
            ["What is the difference between merge and rebase?", "Both integrate changes from one branch into another. **Merge** keeps history as it happened and adds a merge commit with two parents. It is non-destructive and safe for shared branches. **Rebase** re-applies your commits on top of the other branch, creating new commits and a **linear history**, but it rewrites history. I rebase my local feature branch to stay current and clean it up, and I merge (or squash-merge) into shared branches."],
            ["What is the golden rule of rebasing and why?", "**Do not rebase public commits** that others have pulled. Rebase replaces commits with new ids. Teammates still have the old ones, so when they pull, Git sees two divergent versions of the same work. That leads to duplicate commits, confusing conflicts, and possible lost work if someone force-pushes over another person's commits."],
            ["Squash vs fixup in interactive rebase?", "Both meld a commit into the one above it. **squash** opens the editor with **both messages** combined so you can write a new one. **fixup** keeps only the earlier commit's message and throws this one away. Use fixup for \"oops\" commits like typo fixes. With `--fixup` commits and `--autosquash`, Git sets this up for you."],
            ["Your feature branch was created from `develop` by mistake but should be based on `main`. How do you fix it?", "Use **`git rebase --onto main develop feature`**. It takes the commits on `feature` that are not on `develop` and replays only those onto `main`. Then force-push your branch with `--force-with-lease` if it was already pushed."]
          ],
          hood: {
            impl: "Rebase computes the commits in `upstream..HEAD`, resets to the new base, and cherry-picks each one, so every replayed commit gets a new parent and a new id.",
            diagram: `before:      C3 ─ C4               feature
            /
     C1 ─ C2 ─ M1 ─ M2              main

git rebase main (on feature):

     C1 ─ C2 ─ M1 ─ M2 ─ C3' ─ C4'  feature
                    │
                   main   (old C3, C4 still exist; reachable
                           only via reflog / ORIG_HEAD)`,
            points: [
              "C3' has the same change as C3 but a different parent, so its id differs.",
              "Git skips commits whose patch is already upstream (same patch-id), for example if a cherry-pick already landed.",
              "`ORIG_HEAD` is set to the old tip before the rebase starts, so there is always an easy undo."
            ]
          }
        },
        {
          id: "cherry-pick", t: "Cherry-pick", level: "mid",
          tldr: "`git cherry-pick <sha>` copies the change from one commit onto your current branch as a new commit.",
          points: [
            "Typical uses: **backport a hotfix** to a release branch, rescue one commit from an abandoned branch, or move a commit made on the wrong branch.",
            "The new commit has the same diff and message but a **different id** (different parent).",
            "`-x` appends \"(cherry picked from commit ...)\" to the message, which is good for traceability on release branches.",
            "Ranges: `git cherry-pick A..B` picks commits after A up to B (A excluded). Use `A^..B` to include A.",
            "Picking a merge commit needs `-m 1` to choose which parent the diff is taken against.",
            "Downsides: duplicate commits on two branches can cause confusing conflicts later. Prefer merging the fix into both branches when the history allows it."
          ],
          code: {
            src: `git switch release/2.4
git cherry-pick -x 7f3c9e1          # backport the fix
git cherry-pick a1b2c3^..d4e5f6     # a range, inclusive
git cherry-pick --no-commit 7f3c9e1 # apply to index only, then edit
# conflict:
git add . && git cherry-pick --continue   # or --abort / --skip`
          },
          tips: [
            "If you cherry-pick and later merge the source branch, Git usually handles it because the change is identical, but conflicts can still happen nearby.",
            "`git log --cherry-pick --oneline main...release` hides commits whose patch already exists on the other side."
          ],
          qa: [
            ["What is `git cherry-pick` and when would you use it?", "It takes the **change introduced by one commit** and applies it as a new commit on the current branch. I use it to backport a production fix from `main` to a release branch, or to move a commit I made on the wrong branch. I add `-x` so the release commit references the original."],
            ["What are the risks of cherry-picking a lot?", "You get **duplicate commits** with different ids carrying the same change. History becomes harder to follow, merging the branches later can conflict, and it is easy to forget a dependency commit the picked one relied on. If you need many commits, merging or rebasing the branch is usually better."]
          ]
        }
      ]
    },
    {
      g: "Undoing & recovery",
      items: [
        {
          id: "reset-revert", t: "reset vs revert vs restore vs checkout/switch", level: "mid",
          tldr: "`reset` moves the branch pointer (rewrites history), `revert` adds a new commit that undoes one (safe when shared), `restore` changes files, and `switch` changes branches.",
          points: [
            "`git reset --soft <c>`: move the branch to `<c>`. Index and working tree unchanged, so the undone commits' changes stay **staged**. Good for re-committing as one.",
            "`git reset --mixed <c>` (default): also reset the index. Changes stay in the working tree but are **unstaged**.",
            "`git reset --hard <c>`: also overwrite the working tree. Uncommitted changes are **lost** (committed ones are still recoverable via reflog).",
            "`git revert <c>` creates a new commit with the **inverse change**. History is kept, so it is the right tool for anything already pushed. For a merge commit use `git revert -m 1 <merge>`.",
            "`git restore <file>` discards working-tree edits. `git restore --staged <file>` unstages. `git restore --source=HEAD~2 <file>` brings back an old version of the file.",
            "`git checkout` used to do both jobs (switch branches and restore files). Since 2.23, `switch` and `restore` split those jobs and make mistakes less likely."
          ],
          table: {
            title: "reset modes",
            head: ["Command", "Branch/HEAD", "Index", "Working tree", "Use for"],
            rows: [
              ["`reset --soft HEAD~1`", "Moves", "Kept", "Kept", "Redo last commit, squash local commits"],
              ["`reset --mixed HEAD~1` (default)", "Moves", "Reset", "Kept", "Uncommit and re-stage differently"],
              ["`reset --hard HEAD~1`", "Moves", "Reset", "Reset", "Throw commits and edits away"],
              ["`reset <file>`", "No", "That file reset", "Kept", "Unstage (old way, now `restore --staged`)"],
              ["`revert <c>`", "New commit added", "-", "-", "Undo a pushed commit safely"]
            ]
          },
          code: {
            src: `# undo the last commit but keep the work staged
git reset --soft HEAD~1

# squash my last 3 local commits into one
git reset --soft HEAD~3 && git commit -m "Add search API"

# undo a commit that is already on main (shared)
git revert 4f9a2c1                 # new commit, opens editor
git revert -m 1 8e7d6c5            # revert a merge, keep parent 1 (main)

# file-level
git restore src/app.ts             # discard local edits
git restore --staged src/app.ts    # unstage
git restore --source=v1.2.0 -- docs/api.md   # old version of one file`
          },
          tips: [
            "Reverting a merge and later re-merging the same branch brings in **nothing**, because Git thinks those commits are already merged. Revert the revert first.",
            "`git reset --hard` with uncommitted work is the one truly unrecoverable mistake. Stash or commit first. Blobs you had staged can sometimes be found with `git fsck --lost-found`."
          ],
          qa: [
            ["Difference between `git reset` and `git revert`?", "**reset** moves the branch pointer back, removing commits from the branch: it **rewrites history**, so it is fine locally but needs a force-push if those commits were shared. **revert** keeps history and adds a **new commit that applies the inverse change**. Revert is the safe choice for public branches like main."],
            ["Explain `--soft`, `--mixed` and `--hard`.", "All three move the current branch to the target commit. **--soft** stops there, so the changes stay staged. **--mixed** (default) also resets the index, so the changes stay as unstaged edits. **--hard** also resets the working tree, so the changes are discarded. Think of it as how many of the three areas (repo, index, working tree) get reset: 1, 2 or 3."],
            ["Difference between `git checkout`, `git switch` and `git restore`?", "`checkout` is the old multi-purpose command: it switches branches **and** restores files, which made it easy to overwrite files by accident. Git 2.23 split it: **`switch`** only changes branches (`-c` creates one, `--detach` for commits) and **`restore`** only changes file contents in the working tree or index. `checkout` still works for backward compatibility."],
            ["How do you undo a merge that was already pushed to main?", "Use **`git revert -m 1 <merge-sha>`**. `-m 1` says main (the first parent) is the line to keep, so the revert undoes everything the feature brought in. Do not reset a shared branch. Later, if the feature is fixed, you must **revert the revert** before re-merging, or Git will consider the old commits already merged."]
          ]
        },
        {
          id: "reflog", t: "Reflog & recovering lost commits", level: "adv",
          tldr: "The reflog is a local log of every position HEAD and each branch has had. It is the safety net that makes almost any Git mistake recoverable.",
          points: [
            "Every time HEAD or a branch moves (commit, reset, rebase, checkout, merge, amend), Git appends an entry to `.git/logs/`. View it with `git reflog` or `git reflog show feature`.",
            "Syntax: `HEAD@{2}` (two moves ago), `main@{1}`, `main@{yesterday}`, `@{-1}` (previously checked-out branch).",
            "Recover: find the entry before the mistake, then `git reset --hard HEAD@{n}`, or safer `git branch rescue <sha>`.",
            "Reflog is **local only**. It is never pushed, and a fresh clone has an empty reflog.",
            "Entries expire: by default **90 days** for reachable entries (`gc.reflogExpire`) and **30 days** for unreachable ones (`gc.reflogExpireUnreachable`). After that, `git gc` may prune the objects (after `gc.pruneExpire`, 2 weeks by default).",
            "No reflog entry (deleted repo's reflog, or a dropped stash)? `git fsck --lost-found` / `--unreachable` lists dangling commits and blobs."
          ],
          code: {
            src: `git reset --hard HEAD~3            # oops, threw away 3 commits
git reflog
# 1a2b3c4 (HEAD -> main) HEAD@{0}: reset: moving to HEAD~3
# 9f8e7d6 HEAD@{1}: commit: Add export button
# 5c4b3a2 HEAD@{2}: commit: Add CSV writer
git reset --hard HEAD@{1}          # back to before the reset
# or, without moving anything:
git branch rescue 9f8e7d6

# deleted a branch that was never merged
git branch -D feature/x            # prints "Deleted branch feature/x (was 77aa12e)"
git branch feature/x 77aa12e       # bring it back

# dropped a stash by accident
git fsck --unreachable | grep commit   # look for the stash commit, then:
git stash apply <sha>`
          },
          tips: [
            "Right after a rebase, merge or reset, `ORIG_HEAD` holds the previous tip, so `git reset --hard ORIG_HEAD` is the quickest undo.",
            "Uncommitted changes never enter the reflog. Commit early, even as WIP, and you can always get it back."
          ],
          qa: [
            ["What is the reflog and how is it different from `git log`?", "`git log` walks the **commit graph** from a ref through parents, so it shows ancestry. **`git reflog`** shows the **history of where a ref pointed over time** in your local repo, including commits no longer reachable from any branch (after reset, amend or rebase). It is local, not shared, and expires after a while."],
            ["You ran `git reset --hard` and lost commits. How do you get them back?", "Run `git reflog`, find the entry just before the reset (for example `HEAD@{1}`), and run `git reset --hard HEAD@{1}` or create a branch at that id. The commits still exist as objects until garbage collection prunes them, which by default does not happen for weeks. Only **uncommitted** work wiped by `--hard` is truly gone."],
            ["Can you recover a deleted branch?", "Yes, if its commits still exist. `git branch -D` prints the tip id, or find it in `git reflog` (HEAD's log shows when you were on it). Then `git branch name <sha>`. If it was pushed, `origin/name` or a teammate's clone also has it. As a last resort, `git fsck --lost-found` lists dangling commits."]
          ],
          hood: {
            impl: "Each ref has an append-only log file of old-id → new-id moves; objects that no ref or reflog points to become 'unreachable' and are pruned by gc.",
            diagram: `  .git/logs/HEAD  (append-only)
  ┌────────────────────────────────────────────────┐
  │ 000000 → 5c4b3a  commit (initial): init        │
  │ 5c4b3a → 9f8e7d  commit: Add export button     │
  │ 9f8e7d → 1a2b3c  reset: moving to HEAD~3       │ ◀ HEAD@{0}
  └────────────────────────────────────────────────┘
                 │ keeps 9f8e7d reachable
                 ▼
  objects:  1a2b3c ◀─ ... ◀─ 5c4b3a ◀─ 9f8e7d   (not on any branch)

  git gc: unreachable from refs AND reflogs → prune after expiry`,
            points: [
              "Reflog entries count as references for gc, which is why \"lost\" commits survive for weeks.",
              "`git gc --prune=now` together with `git reflog expire --expire=now --all` really deletes them. That is part of scrubbing a leaked secret locally."
            ]
          }
        },
        {
          id: "stash-worktrees", t: "Stash & worktrees: switching context", level: "mid",
          tldr: "Stash parks uncommitted changes so you can switch branches. A worktree gives you a second checked-out branch in another folder, with no stashing at all.",
          points: [
            "`git stash` (= `git stash push`) saves tracked staged and unstaged changes and cleans the working tree. `-u` includes untracked files, `-a` also ignored ones.",
            "`git stash pop` applies and drops the entry. `git stash apply` keeps it in the list. If there is a conflict, `pop` does **not** drop it.",
            "`git stash push -m \"msg\" -- path/` stashes only some paths. `git stash list`, `show -p stash@{1}`, `drop`, `clear`.",
            "`git stash branch new-branch` creates a branch at the commit where you stashed and applies the stash there. This avoids conflicts when main has moved.",
            "**Worktrees**: `git worktree add ../app-hotfix -b hotfix main` checks out another branch in a sibling folder that shares the same `.git` objects. Great for reviewing a PR or a hotfix while a long build runs.",
            "The same branch cannot be checked out in two worktrees at once. Clean up with `git worktree remove` and `git worktree prune`."
          ],
          table: {
            head: ["Need", "Stash", "Worktree", "WIP commit"],
            rows: [
              ["Quick switch for a few minutes", "Best", "Overkill", "Fine"],
              ["Work on 2 branches in parallel", "Painful", "Best", "Painful"],
              ["Keep editor/build state per branch", "No", "Yes", "No"],
              ["Shared with others", "No (local)", "No (local)", "Yes if pushed"],
              ["Easy to forget about", "Yes", "Somewhat", "No"]
            ]
          },
          code: {
            src: `git stash push -u -m "half-done filters"
git switch main && git pull
git switch -          # back to feature
git stash list
# stash@{0}: On feature: half-done filters
git stash pop

# parallel work without stashing
git worktree add ../app-hotfix -b hotfix/login origin/main
cd ../app-hotfix && npm test
git worktree list
# /code/app         a1b2c3d [feature/search]
# /code/app-hotfix  7e8f9a0 [hotfix/login]
git worktree remove ../app-hotfix`
          },
          tips: [
            "Stashes are easy to forget and are not backed up remotely. For anything longer than an hour, a WIP commit on a branch is safer.",
            "`git stash --staged` (Git 2.35+) stashes only what is staged."
          ],
          qa: [
            ["What is `git stash` and what is the difference between `pop` and `apply`?", "**Stash** saves your uncommitted changes on a stack and resets the working tree to HEAD, so you can switch branches cleanly. **pop** applies the latest stash and removes it from the list. **apply** applies it but keeps it, which is useful to apply the same changes on several branches. If `pop` hits conflicts, the stash is kept so nothing is lost."],
            ["Does `git stash` save untracked files?", "Not by default. Only tracked files (staged and unstaged) are saved. Use `git stash -u` to include untracked files, or `-a` to also include ignored ones."],
            ["What is a Git worktree and when would you use it?", "A **worktree** is an extra working directory linked to the same repository, with a different branch checked out. All worktrees share objects and refs, so it is cheaper than a second clone. I use it to fix an urgent bug or review a PR without disturbing my current branch, my stash, or a running dev server. It is also popular for running several AI coding agents in parallel on separate branches."]
          ]
        },
        {
          id: "undo-scenarios", t: "Undo scenarios cheat table", level: "mid",
          tldr: "Most \"I broke Git\" questions come down to: was it pushed? If not, rewrite freely. If yes, add new commits (revert) or coordinate a force-push.",
          points: [
            "First question to ask: **is it pushed or shared?** Local → reset, amend or rebase. Shared → revert, or tell the team before any force-push.",
            "Second question: **is it committed?** Committed work is almost always recoverable through the reflog. Uncommitted work wiped by `reset --hard` or `restore` usually is not.",
            "Before anything risky, create a backup pointer: `git branch backup-before-fix`. It costs nothing.",
            "For leaked secrets, the order is: **revoke/rotate**, then clean history, then force-push, and ask GitHub support to purge cached views if needed. History rewriting alone is never enough.",
            "Use `git filter-repo` (recommended by Git docs) or BFG to remove files from all history. `git filter-branch` is slow and discouraged."
          ],
          table: {
            title: "\"I need to undo...\"",
            head: ["Situation", "Not pushed yet", "Already pushed"],
            rows: [
              ["Typo in last commit message", "`git commit --amend -m \"...\"`", "Leave it, or amend + `push --force-with-lease` on your own branch"],
              ["Forgot a file in last commit", "`git add f && git commit --amend --no-edit`", "New commit"],
              ["Committed to the wrong branch (main)", "`git branch feat` then `git reset --hard HEAD~1` on main, `git switch feat`", "Revert on main, cherry-pick onto the correct branch"],
              ["Undo last commit, keep changes", "`git reset --soft HEAD~1`", "`git revert HEAD`"],
              ["A bad commit deep in history", "`git rebase -i` and drop/edit it", "`git revert <sha>`"],
              ["Merged the wrong branch", "`git reset --hard ORIG_HEAD`", "`git revert -m 1 <merge>`"],
              ["Lost commits after reset/rebase", "`git reflog` + `git reset --hard HEAD@{n}`", "Same; remote copy may also have them"],
              ["Deleted an unmerged branch", "`git branch name <sha>` (sha from reflog)", "`git switch name` from `origin/name`"],
              ["Pushed a secret (key, password)", "Amend/reset before pushing", "**Rotate it now**, then `git filter-repo`, force-push, notify team"],
              ["Committed a huge binary", "`reset --soft` and recommit without it", "`git filter-repo` or `git lfs migrate import`, force-push"],
              ["Someone force-pushed over my commits", "-", "Find old tip in your reflog or `origin/x@{1}`, push it back"]
            ]
          },
          code: {
            title: "Committed to main instead of a feature branch (not pushed)",
            src: `git switch main
git branch feature/report      # new branch points at my commits
git reset --hard origin/main   # move main back to match the remote
git switch feature/report      # my commits are here, continue working

# leaked .env with an API key (after rotating the key!)
pip install git-filter-repo
git filter-repo --invert-paths --path .env
git push --force --all && git push --force --tags`
          },
          tips: [
            "GitHub **push protection** blocks many known secret formats at push time. Enable it, plus pre-commit secret scanners like gitleaks.",
            "After history rewriting, every collaborator must re-clone or hard-reset. Old clones and forks still contain the secret, which is why rotation comes first."
          ],
          qa: [
            ["You committed to `main` by mistake and have not pushed. How do you move the commit to a new branch?", "Create a branch at the current commit with `git branch feature-x`, which keeps the work. Then move main back with `git reset --hard origin/main` (or `HEAD~n`), and `git switch feature-x`. Nothing is copied: we just put a new label on the commits and moved the old label back."],
            ["You pushed a commit containing an AWS key. What do you do?", "**Revoke and rotate the key immediately**. Assume it is compromised, because bots scan public pushes within minutes. Check logs for misuse. Then remove it from history with **`git filter-repo`** (or BFG), force-push all branches and tags, ask collaborators to re-clone, and contact GitHub support to clear cached views or PR refs. Finally add prevention: `.gitignore` for env files, secret scanning, push protection and a pre-commit hook."],
            ["A teammate force-pushed and your commits disappeared from the remote branch. How do you recover?", "My local clone still has them. `git reflog` or `git reflog show origin/feature` shows the old remote-tracking position. Create a branch at the old tip, merge or rebase the teammate's new commits on top, and push normally. To prevent this, use **`--force-with-lease`** and protect shared branches from force-pushes."]
          ]
        }
      ]
    },
    {
      g: "Remotes & team workflow",
      items: [
        {
          id: "remotes", t: "Remotes: fetch, pull, push", level: "basic",
          tldr: "`fetch` downloads new commits and updates `origin/*`. `pull` is fetch plus merge or rebase. `push` uploads commits and moves the remote branch, but only by fast-forward unless forced.",
          points: [
            "`git fetch` is always safe. It updates remote-tracking refs (`origin/main`) and never touches your branches or files. `--prune` removes refs for deleted remote branches.",
            "`git pull` = `fetch` + integrate into the current branch. Default is merge. `pull --rebase` (or `pull.rebase=true`) rebases your local commits on top. `pull.ff=only` refuses to create merges.",
            "**Upstream** (tracking) branch: `git push -u origin feature` sets it, then plain `git push`/`git pull` know where to go. `git status` shows ahead/behind.",
            "Push is rejected (non-fast-forward) when the remote has commits you do not have. Fetch and integrate first. **Do not** force-push to solve it on shared branches.",
            "`--force-with-lease` only overwrites if the remote is still where your `origin/x` says. If someone pushed in between, it fails instead of deleting their work. Add `--force-if-includes` (2.30+) to protect against a background fetch updating `origin/x` behind your back.",
            "**Forks**: `origin` = your fork, `upstream` = the original repo. Sync with `git fetch upstream && git rebase upstream/main`."
          ],
          table: {
            head: ["Command", "Changes local branch?", "Changes working tree?", "Network?"],
            rows: [
              ["`git fetch`", "No (only `origin/*`)", "No", "Yes"],
              ["`git pull`", "Yes (merge or rebase)", "Yes", "Yes"],
              ["`git push`", "No (moves remote branch)", "No", "Yes"],
              ["`git merge origin/main`", "Yes", "Yes", "No"]
            ]
          },
          code: {
            src: `git remote add upstream https://github.com/org/app.git
git fetch --all --prune
git status -sb
# ## feature...origin/feature [ahead 2, behind 1]

git pull --rebase                       # replay my 2 commits on top of theirs
git push -u origin feature              # first push: set upstream
git push --force-with-lease             # after rebasing my own branch
git push --force-with-lease --force-if-includes
git push origin --delete old-branch     # delete a remote branch
git log --oneline HEAD..origin/main     # what's new upstream that I don't have`
          },
          tips: [
            "Prefer `fetch` + inspect + `merge`/`rebase` when unsure. `pull` hides two steps.",
            "Plain `git push --force` on `main` is how people lose a day of team work. Protect the branch on the server so it cannot happen."
          ],
          qa: [
            ["Difference between `git fetch` and `git pull`?", "**fetch** downloads new objects and updates remote-tracking branches like `origin/main`, without touching your local branches or working files. It is always safe. **pull** runs fetch and then **merges** (or rebases, with `--rebase`) the upstream into your current branch, so it changes your work."],
            ["What is `--force-with-lease` and why is it safer than `--force`?", "`--force` overwrites the remote branch no matter what. **`--force-with-lease`** checks that the remote branch is still at the commit you last fetched. If a teammate pushed since then, it refuses, so you do not silently delete their commits. It is the right way to push after rebasing your own feature branch."],
            ["Why was my push rejected with \"non-fast-forward\"?", "The remote branch has commits that your local branch does not contain, so updating it to your tip would drop them. **Fetch and integrate** (`git pull --rebase` or merge), resolve conflicts, then push again. Only force-push if it is your own branch and you intend to replace it."],
            ["Should `git pull` merge or rebase?", "For local commits that are not pushed yet, **rebase** keeps history clean and avoids \"Merge branch 'main' of origin\" noise, so many teams set `pull.rebase=true`. Merge is fine when you want to record the integration. Either way, choose explicitly; recent Git versions warn if you have not configured it."]
          ]
        },
        {
          id: "strategies-pr", t: "Branching strategies & PR workflow", level: "mid",
          tldr: "Git Flow uses long-lived develop and release branches, GitHub Flow uses main plus short PR branches, and trunk-based development uses very short branches and feature flags with continuous deployment.",
          points: [
            "**Git Flow**: `main` (released), `develop` (integration), `feature/*`, `release/*`, `hotfix/*`. Fits versioned, scheduled releases (mobile apps, on-prem software). Heavy for web apps that deploy daily.",
            "**GitHub Flow**: `main` is always deployable. Branch → commits → PR → review + CI → merge → deploy. Simple and the default for most SaaS teams.",
            "**Trunk-based development**: everyone integrates into trunk at least daily. Branches live hours, not weeks. Unfinished work hides behind **feature flags**. Needs strong CI and is what DORA research ties to high performance.",
            "**PR workflow**: small focused PRs, a clear description (what, why, how tested), CI must pass, required reviewers via **CODEOWNERS**, branch protection or rulesets on main (no direct push, no force-push, status checks, signed commits).",
            "Good **code review**: check correctness, design, tests, security and naming. Be specific and kind, separate blocking from nit comments, and review within hours, since slow reviews kill flow.",
            "A **merge queue** tests each PR against the latest main plus PRs ahead of it, which avoids \"green PR, red main\" on busy repos."
          ],
          table: {
            title: "Branching strategies",
            head: ["", "Git Flow", "GitHub Flow", "Trunk-based"],
            rows: [
              ["Long-lived branches", "main + develop (+ release)", "main only", "main/trunk only"],
              ["Feature branch life", "Days to weeks", "Days", "Hours to ~1-2 days"],
              ["Release style", "Scheduled, versioned", "Continuous on merge", "Continuous, flags decouple release"],
              ["Hotfix path", "hotfix/* from main → main + develop", "Normal PR", "Fix on trunk (cherry-pick to release if any)"],
              ["Merge conflicts", "Frequent, large", "Moderate", "Small, frequent"],
              ["Best for", "Mobile, desktop, multiple supported versions", "Web apps, small/medium teams", "High-velocity teams with strong CI"]
            ]
          },
          code: {
            title: "GitHub Flow with the gh CLI",
            src: `git switch -c feat/csv-export
# ...work, small commits...
git push -u origin feat/csv-export
gh pr create --fill --reviewer team/backend
gh pr checks                 # CI status
gh pr merge --squash --delete-branch

# .github/CODEOWNERS
# /payments/   @org/payments-team
# *.tf         @org/platform`
          },
          tips: [
            "Long-lived feature branches are the root of most merge pain. If a feature is big, merge it in small slices behind a flag.",
            "Interview trap: \"Which strategy is best?\" The answer depends on release cadence, team size and how many versions you support. Give the trade-off."
          ],
          qa: [
            ["Compare Git Flow, GitHub Flow and trunk-based development.", "**Git Flow** has develop, feature, release and hotfix branches around main. It is structured and good for scheduled releases and supporting several versions, but it means long-lived branches and big merges. **GitHub Flow** is just main plus short-lived PR branches, with main always deployable. **Trunk-based** pushes this further: tiny branches merged at least daily, **feature flags** for incomplete work, continuous delivery. For a SaaS web app I would choose GitHub Flow or trunk-based. For a mobile app with versioned store releases, something closer to Git Flow or release branches."],
            ["What makes a good pull request?", "**Small and focused** (one concern, ideally under a few hundred lines), a description of what and why plus how it was tested, linked ticket, passing CI, and screenshots for UI. Commits that tell a story, or a squash-merge if not. As the author, I review my own diff first and point reviewers to the risky parts."],
            ["How do you enforce quality on the main branch?", "With **branch protection / rulesets**: no direct pushes or force-pushes, PRs required with at least one approval (CODEOWNERS for sensitive paths), required status checks (build, tests, lint, security scans), up-to-date branch or a **merge queue**, optional signed commits and linear history. Plus local hooks for fast feedback."],
            ["How does trunk-based development handle unfinished features?", "With **feature flags** (toggles). Code is merged to trunk and deployed but kept off for users until it is ready, so deploy and release are separate. Other techniques are branch by abstraction for big refactors, and dark launches. Flags need cleanup, or they turn into technical debt."]
          ]
        },
        {
          id: "tags-releases", t: "Tags, Conventional Commits & SemVer", level: "basic",
          tldr: "Tags mark release points. Conventional Commit messages (`feat:`, `fix:`, `!`) let tools compute the next SemVer version and changelog automatically.",
          points: [
            "**Lightweight tag**: `git tag v1.2.0`, just a ref to a commit, like a branch that never moves. **Annotated tag**: `git tag -a v1.2.0 -m \"...\"`, a full tag object with tagger, date and message, which can be signed (`-s`).",
            "Tags are **not pushed by default**: `git push origin v1.2.0`, `git push --tags` (all), or `git push --follow-tags` (annotated tags reachable from pushed commits).",
            "`git describe` uses the nearest annotated tag: `v1.2.0-5-g3f2a1b9` means 5 commits after v1.2.0 at commit 3f2a1b9. Handy for build version strings.",
            "**SemVer** `MAJOR.MINOR.PATCH`: MAJOR for breaking API changes, MINOR for backward-compatible features, PATCH for backward-compatible fixes. Pre-releases: `2.0.0-rc.1`. In `0.y.z`, anything may change.",
            "**Conventional Commits**: `type(scope)!: subject`. `fix` → patch, `feat` → minor, `!` or a `BREAKING CHANGE:` footer → major. Other types (`docs`, `chore`, `refactor`, `test`, `ci`) do not bump by default.",
            "Tooling: **commitlint** (validate messages in a commit-msg hook or CI), **semantic-release** / **release-please** (bump version, tag, changelog, GitHub release)."
          ],
          code: [
            {
              title: "Next version from commit messages",
              lang: "js",
              src: `// Decide the next version from Conventional Commit messages (what semantic-release does).
const BUMP = { none: 0, patch: 1, minor: 2, major: 3 };
const RE = /^(\\w+)(\\([\\w-]+\\))?(!)?: .+/;

function bumpFor(msg) {
  const m = RE.exec(msg);
  if (!m) return 'none';                                  // not conventional
  if (m[3] || /\\nBREAKING CHANGE: /.test(msg)) return 'major';
  if (m[1] === 'feat') return 'minor';
  if (m[1] === 'fix' || m[1] === 'perf') return 'patch';
  return 'none';                                          // docs, chore, ci, test...
}
function next(version, msgs) {
  const level = msgs.map(bumpFor).reduce((a, b) => (BUMP[b] > BUMP[a] ? b : a), 'none');
  let [maj, min, pat] = version.split('.').map(Number);
  if (level === 'major') return \`\${maj + 1}.0.0\`;
  if (level === 'minor') return \`\${maj}.\${min + 1}.0\`;
  if (level === 'patch') return \`\${maj}.\${min}.\${pat + 1}\`;
  return version;
}

console.log(bumpFor('fix(auth): handle expired token'));
console.log(bumpFor('feat(api)!: drop v1 endpoints'));
console.log(bumpFor('refactor: split service\\n\\nBREAKING CHANGE: config key renamed'));
console.log(next('1.4.2', ['docs: readme', 'chore: bump deps']));
console.log(next('1.4.2', ['fix: typo in error', 'docs: readme']));
console.log(next('1.4.2', ['fix: null check', 'feat(ui): dark mode']));
console.log(next('1.4.2', ['feat: x', 'feat!: new auth flow']));`,
              out: `patch
major
major
1.4.2
1.4.3
1.5.0
2.0.0`
            },
            {
              title: "Tagging a release",
              src: `git tag -a v1.5.0 -m "Release 1.5.0: dark mode"
git tag -s v1.5.0 -m "..."        # signed annotated tag
git push origin v1.5.0            # or: git push --follow-tags
git tag -l "v1.*"                 # list
git show v1.5.0                   # tagger, date, message, then the commit
git describe --tags
# v1.5.0-3-g9a8b7c6
git tag -d v1.5.0 && git push origin --delete v1.5.0   # remove a wrong tag`
            }
          ],
          tips: [
            "Do not move a published tag. Other people and caches have the old one. Make a new version instead.",
            "`perf:` bumping patch is a semantic-release default, not part of the Conventional Commits spec itself."
          ],
          qa: [
            ["Lightweight vs annotated tags?", "A **lightweight tag** is just a ref pointing to a commit. No metadata. An **annotated tag** is a real Git object with the tagger's name, date, a message and an optional GPG/SSH signature. Use annotated (ideally signed) tags for releases. `git describe` and `--follow-tags` only consider annotated tags by default."],
            ["What are Conventional Commits and why use them?", "A message convention: `type(scope)!: description`, where type is `feat`, `fix`, `docs`, `chore` and so on, and `!` or a `BREAKING CHANGE:` footer marks breaking changes. Because it is machine-readable, tools can **generate changelogs and choose the SemVer bump** automatically (fix → patch, feat → minor, breaking → major), and history is easier to scan."],
            ["Explain Semantic Versioning.", "**MAJOR.MINOR.PATCH.** Increase MAJOR for incompatible API changes, MINOR for new backward-compatible functionality, PATCH for backward-compatible bug fixes, and reset lower numbers on each bump. Pre-release labels like `-rc.1` sort before the release. Versions `0.y.z` signal an unstable API. It is a promise to consumers, so `^1.4.0` ranges in package managers can upgrade safely."]
          ]
        }
      ]
    },
    {
      g: "Debugging history & extending Git",
      items: [
        {
          id: "bisect-blame", t: "bisect, blame & searching history", level: "mid",
          tldr: "`git bisect` finds the commit that introduced a bug by binary search. `git blame` shows who last changed each line. `git log -S` finds when a string appeared or disappeared.",
          points: [
            "Bisect: `git bisect start`, `git bisect bad` (current), `git bisect good v1.4.0`. Git checks out the midpoint, you test and mark good/bad, and repeat. About **log2(N)** steps: 1000 commits ≈ 10 tests.",
            "Automate with `git bisect run ./test.sh`: exit 0 = good, 1–127 = bad, **125 = skip** (cannot test this commit). Finish with `git bisect reset`.",
            "`git bisect skip` for commits that do not build. `git bisect terms --term-old=fast --term-new=slow` for non-bug hunts like performance regressions.",
            "`git blame file` shows commit, author and date per line. `-w` ignores whitespace, `-M`/`-C` follow moved or copied lines, `-L 40,60` limits lines. List formatting commits in `.git-blame-ignore-revs` and set `blame.ignoreRevsFile`.",
            "Search history: `git log -S \"apiKey\"` (pickaxe: commits that add or remove that string), `git log -G regex`, `git log -L :funcName:file.py` (history of one function), `git log --author`, `--since`, `-- path`.",
            "`git grep` searches tracked files fast, and can search any commit: `git grep TODO v1.0`."
          ],
          code: [
            {
              title: "Why bisect is fast: binary search over commits",
              lang: "py",
              src: `import math

# 1000 commits between a known good and a known bad commit; the bug entered at #637.
commits = list(range(1, 1001))
FIRST_BAD = 637

def is_bad(c):              # what you (or \`git bisect run\`) answer at each step
    return c >= FIRST_BAD

good, bad = 0, len(commits)  # indices: commits[good-1] is good, commits[bad-1] is bad
steps = 0
while bad - good > 1:
    mid = (good + bad) // 2
    steps += 1
    verdict = "bad" if is_bad(commits[mid - 1]) else "good"
    if steps <= 3:
        print(f"step {steps}: test commit {commits[mid - 1]} -> {verdict}")
    if verdict == "bad":
        bad = mid
    else:
        good = mid

print(f"first bad commit: {commits[bad - 1]} after {steps} steps")
print("worst case ~ log2(1000) =", math.ceil(math.log2(1000)))`,
              out: `step 1: test commit 500 -> good
step 2: test commit 750 -> bad
step 3: test commit 625 -> good
first bad commit: 637 after 10 steps
worst case ~ log2(1000) = 10`
            },
            {
              title: "Real commands",
              src: `git bisect start
git bisect bad                 # HEAD is broken
git bisect good v1.4.0         # this release worked
# Bisecting: 499 revisions left to test after this (roughly 9 steps)
git bisect run npm test -- --testPathPattern=checkout
# 3f2a1b9 is the first bad commit
git bisect reset               # back to where you started

git blame -w -C -L 120,140 src/cart.ts
git log -S "MAX_RETRIES" --oneline     # when was it added/removed?
git log -L :calculateTotal:src/cart.ts # evolution of one function
git log --oneline --since="2 weeks" --author="asha" -- src/payments/`
            }
          ],
          tips: [
            "Bisect works best when every commit builds and passes tests, which is another argument for clean, atomic commits.",
            "Blame tells you *who touched* a line, not who is to blame. Read the commit and PR to learn **why**."
          ],
          qa: [
            ["How would you find which commit introduced a bug among 500 commits?", "Use **`git bisect`**. Mark the current commit as bad and a known-good commit (an old release tag) as good. Git binary-searches, so about 9 tests for 500 commits. Better still, write a small script that reproduces the bug and run `git bisect run ./repro.sh`, which marks each commit automatically (exit 125 to skip untestable ones). Then read the culprit commit's diff."],
            ["What does `git blame` do and what are its pitfalls?", "It annotates each line with the **last commit that changed it**, plus author and date. Pitfalls: reformatting or moving code makes the formatter commit the \"author\", so use `-w`, `-M`, `-C` and a `.git-blame-ignore-revs` file. Also, the last change is not always the origin of a bug, so follow history further with `git log -L` or blame on the parent commit."],
            ["How do you find the commit that removed a specific function call?", "The pickaxe: **`git log -S \"functionName(\" -p`** lists commits where the number of occurrences of that string changed, so it finds both addition and removal. `-G` takes a regex and matches any changed line containing it."]
          ]
        },
        {
          id: "submodules-subtrees", t: "Submodules vs subtrees", level: "adv",
          tldr: "A submodule is a pointer to a specific commit of another repo. A subtree copies the other repo's files into a folder of yours. Submodules are precise but awkward; subtrees are simple for users but harder to sync back.",
          points: [
            "**Submodule**: `git submodule add <url> libs/x` writes `.gitmodules` (path + URL) and a special **gitlink** entry (mode 160000) in the tree that pins an exact commit.",
            "Clone with `git clone --recurse-submodules`, or afterwards `git submodule update --init --recursive`. Updating the pin: go into the submodule, check out a newer commit, then commit the new pointer in the parent repo.",
            "Common pain: people forget `--recurse-submodules`, end up in detached HEAD inside the submodule, or forget to push the submodule commit the parent points to.",
            "**Subtree** (`git subtree add --prefix=libs/x <url> main --squash`): the files become normal files in your repo. Cloning needs nothing special. `git subtree pull` / `push` syncs with upstream.",
            "Alternatives that are often better: a **package manager** (npm, Maven, Go modules) with versioned releases, or a **monorepo**."
          ],
          table: {
            head: ["", "Submodule", "Subtree", "Package dependency"],
            rows: [
              ["What's stored", "Pointer to commit + URL", "Full copy of files (and optionally history)", "Version in a manifest"],
              ["Clone experience", "Needs `--recurse-submodules`", "Normal clone", "Normal clone + install"],
              ["Pin exact version", "Yes, by commit", "Implicit (whatever was merged)", "Yes, by version/lock file"],
              ["Edit the dependency in place", "Possible but fiddly", "Easy (it's just files)", "No (publish a new version)"],
              ["Push changes upstream", "Commit + push inside submodule", "`git subtree push` (slow on big history)", "Separate repo/release"],
              ["Good for", "Vendored repos you must pin exactly", "Small shared code, simple consumers", "Most library sharing"]
            ]
          },
          code: {
            src: `# submodule
git submodule add https://github.com/org/design-tokens.git libs/tokens
cat .gitmodules
# [submodule "libs/tokens"]
#     path = libs/tokens
#     url = https://github.com/org/design-tokens.git
git clone --recurse-submodules https://github.com/org/app.git
git submodule update --remote libs/tokens   # move pin to latest of tracked branch
git add libs/tokens && git commit -m "Bump design tokens"

# subtree
git subtree add  --prefix=libs/tokens https://github.com/org/design-tokens.git main --squash
git subtree pull --prefix=libs/tokens https://github.com/org/design-tokens.git main --squash`
          },
          tips: [
            "Set `git config --global submodule.recurse true` so checkout, pull and switch update submodules automatically.",
            "CI must check out submodules explicitly (for example `submodules: recursive` in actions/checkout)."
          ],
          qa: [
            ["Submodules vs subtrees: which would you choose?", "**Submodules** keep the other repo separate and pin an **exact commit**, which is good when you need strict versioning or the dependency is large. The cost is extra commands and easy-to-make mistakes for every developer and CI job. **Subtrees** copy the code in, so consumers need no special steps and can edit it directly, but syncing changes back upstream is clunkier. If the shared code can be published as a versioned package, I usually prefer that over both."],
            ["Why does `git status` show a submodule as modified when you did not change anything?", "The parent repo records a specific **commit** for the submodule. If the submodule's checked-out commit differs (you pulled inside it, or ran `submodule update --remote`), the parent sees a changed gitlink. Either commit the new pointer in the parent, or run `git submodule update` to go back to the pinned commit."]
          ]
        },
        {
          id: "hooks-signing", t: "Hooks & signing commits", level: "adv",
          tldr: "Hooks are scripts Git runs at certain events (pre-commit, commit-msg, pre-push) to automate checks. Signing commits and tags proves who created them.",
          points: [
            "Client hooks live in `.git/hooks/` and are **not versioned or shared**. Teams share them via `core.hooksPath` (a tracked folder) or tools like **pre-commit**, **Husky** + lint-staged, or Lefthook.",
            "**pre-commit**: runs before the commit is created (lint, format, secret scan, tests on staged files). A non-zero exit aborts the commit. **commit-msg**: gets the message file path as `$1`, which is used to enforce Conventional Commits. **pre-push**: slower checks before pushing.",
            "Server-side hooks (`pre-receive`, `update`, `post-receive`) run on the server. On GitHub you use branch rules, required checks and push protection instead.",
            "Hooks are **advisory**: `git commit --no-verify` skips pre-commit and commit-msg. Always enforce the same rules again in CI.",
            "**Signing**: Git records any name and email you configure, so authorship can be faked. Signing with **GPG, SSH** (Git 2.34+) or **X.509** (gitsign/Sigstore) proves the key holder made the commit. GitHub shows a **Verified** badge, and rulesets can require signed commits.",
            "Sign with `git commit -S` / `git tag -s`, or always with `commit.gpgsign=true`. Verify with `git log --show-signature` or `git verify-commit`."
          ],
          code: [
            {
              title: "commit-msg hook enforcing Conventional Commits",
              src: `#!/usr/bin/env bash
# .githooks/commit-msg   (enable with: git config core.hooksPath .githooks)
msg_file="$1"
pattern='^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\\([a-z0-9-]+\\))?!?: .{1,72}$'
if ! head -n1 "$msg_file" | grep -Eq "$pattern"; then
  echo "✖ Commit message must look like: feat(scope): add thing" >&2
  exit 1
fi`
            },
            {
              title: "pre-commit with the pre-commit framework",
              lang: "yaml",
              src: `# .pre-commit-config.yaml   (pip install pre-commit && pre-commit install)
repos:
  - repo: https://github.com/pre-commit/pre-commit-hooks
    rev: v5.0.0
    hooks:
      - id: trailing-whitespace
      - id: check-merge-conflict
      - id: check-added-large-files
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.21.2
    hooks:
      - id: gitleaks`
            },
            {
              title: "Signing commits with an SSH key",
              src: `git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/id_ed25519.pub
git config --global commit.gpgsign true
git config --global tag.gpgsign true
# local verification needs an allowed-signers file
echo "asha@example.com $(cat ~/.ssh/id_ed25519.pub)" >> ~/.ssh/allowed_signers
git config --global gpg.ssh.allowedSignersFile ~/.ssh/allowed_signers
git log --show-signature -1
# Good "git" signature for asha@example.com with ED25519 key SHA256:...`
            }
          ],
          tips: [
            "Keep pre-commit hooks **fast** (only staged files, a few seconds). Slow hooks get bypassed with `--no-verify`.",
            "Upload the SSH key to GitHub as a **signing key** (not only an authentication key), or commits will show as Unverified."
          ],
          qa: [
            ["What are Git hooks? Give examples.", "Scripts Git runs automatically at points in its workflow. A non-zero exit from a \"pre\" hook aborts the action. Examples: **pre-commit** (lint, format, block secrets or large files), **commit-msg** (validate message format), **pre-push** (run tests), and server-side **pre-receive** (reject pushes that break policy). They live in `.git/hooks`, so teams share them with `core.hooksPath` or frameworks like pre-commit or Husky."],
            ["Can you rely on hooks to enforce rules?", "No. Client-side hooks are not cloned automatically and can be skipped with **`--no-verify`**. They are for fast local feedback. The real enforcement must be server-side: CI checks marked required, branch protection or rulesets, and push protection for secrets."],
            ["Why sign commits, and how?", "`user.name` and `user.email` are just config, so anyone can create a commit that **claims** to be from you. A signature proves the commit was made with your private key. Configure GPG, or more simply an **SSH key** (`gpg.format=ssh`, `user.signingkey`, `commit.gpgsign=true`), upload it to GitHub as a signing key, and GitHub marks commits **Verified**. Orgs can require signed commits on protected branches. Signed tags matter for releases and supply-chain security."]
          ]
        }
      ]
    },
    {
      g: "Scale: large files & monorepos",
      items: [
        {
          id: "lfs-monorepo", t: "Large files (LFS) & monorepo performance", level: "adv",
          tldr: "Git is built for text and full history on every clone. For big binaries use Git LFS. For huge repos use partial clone, sparse checkout and background maintenance.",
          points: [
            "Every version of every file lives in history forever, and every clone downloads it. Large binaries (videos, models, PSDs) make clones slow and bloat the repo. GitHub warns above 50 MB and **blocks files over 100 MB**.",
            "**Git LFS**: `git lfs track \"*.psd\"` writes a rule to `.gitattributes`. The repo stores a small **pointer file** (oid sha256 + size), while the real content goes to an LFS server and is downloaded on checkout. Convert existing history with `git lfs migrate import --include=\"*.psd\"`.",
            "**Shallow clone** `--depth 1`: only recent commits. Good for CI builds, but limits log, blame and merge-base.",
            "**Partial clone** `--filter=blob:none`: all commits and trees, but blobs are fetched on demand. Keeps full history usable. `--filter=tree:0` is even lighter (good for CI that only needs one checkout).",
            "**Sparse checkout** `git sparse-checkout set --cone services/api libs/common`: only those folders are in the working tree. Combine with partial clone for big monorepos.",
            "Performance helpers: `git maintenance start` (background prefetch, commit-graph, repack), `core.fsmonitor=true` (file-system watcher speeds up status), the commit-graph file, and `scalar` (bundles these settings for large repos)."
          ],
          table: {
            title: "Cutting clone size",
            head: ["Technique", "History", "Files on disk", "Trade-off"],
            rows: [
              ["Full clone", "All", "All", "Slow for huge repos"],
              ["Shallow `--depth 1`", "Last commit only", "All", "No real log/blame; deepen with `--unshallow`"],
              ["Partial `--filter=blob:none`", "All commits/trees", "Blobs on demand", "Needs network for old file contents"],
              ["Sparse checkout", "Unchanged", "Only chosen dirs", "Must pick directories; tools may expect full tree"],
              ["Git LFS", "Pointers only", "Binaries fetched on checkout", "Separate storage, bandwidth quotas"]
            ]
          },
          code: {
            src: `# LFS for design assets
git lfs install
git lfs track "*.psd" "*.mp4"
git add .gitattributes && git commit -m "Track media with LFS"
cat .gitattributes
# *.psd filter=lfs diff=lfs merge=lfs -text
git show HEAD:assets/hero.psd     # what Git actually stores:
# version https://git-lfs.github.com/spec/v1
# oid sha256:4d7a...
# size 48213997

# Working in one corner of a big monorepo
git clone --filter=blob:none --sparse https://github.com/org/monorepo.git
cd monorepo
git sparse-checkout set --cone services/checkout libs/ui
git maintenance start
git config core.fsmonitor true`
          },
          tips: [
            "Adding LFS later does not shrink old history. You must rewrite it with `git lfs migrate import` and force-push, which affects everyone.",
            "Monorepo tips beyond Git: CODEOWNERS per folder, build tools that only build what changed (Nx, Turborepo, Bazel), and CI path filters."
          ],
          qa: [
            ["How do you handle large binary files in Git?", "Keep them out of normal history. Use **Git LFS** so the repo stores small pointer files and the binaries live in LFS storage, downloaded only for the commit you check out. Set it up with `git lfs track` before adding files. If big files are already in history, migrate with `git lfs migrate import` (or remove them with `git filter-repo`) and force-push. For truly huge artifacts, use an artifact store or object storage instead of Git."],
            ["Shallow clone vs partial clone vs sparse checkout?", "**Shallow** (`--depth`) cuts **history**: you get only the latest commits, so blame, log and merges are limited. **Partial clone** (`--filter=blob:none`) keeps all history metadata but downloads **file contents lazily**. **Sparse checkout** limits which **directories appear in your working tree**. For a big monorepo, partial clone plus sparse cone mode gives full history with a small, fast checkout."],
            ["Your monorepo's `git status` takes 10 seconds. What can you do?", "Turn on **`core.fsmonitor`** so Git asks a file watcher what changed instead of scanning every file, and `core.untrackedCache`. Use **sparse checkout** to reduce files in the working tree, and run `git maintenance start` to keep the commit-graph and packfiles optimized. `scalar` configures all of this in one go. Also check for huge untracked directories that should be in `.gitignore`."]
          ],
          hood: {
            impl: "LFS uses Git's clean/smudge filters: on add, the clean filter swaps file content for a pointer; on checkout, the smudge filter downloads the real file.",
            diagram: `  git add hero.psd                         git checkout
 ┌──────────────┐  clean filter  ┌───────────────────┐
 │ hero.psd     │───────────────▶│ pointer blob      │
 │ (48 MB)      │                │ oid sha256:4d7a.. │
 └──────┬───────┘                │ size 48213997     │
        │ upload on push         └─────────┬─────────┘
        ▼                                  │ smudge filter
 ┌──────────────┐   download by oid        ▼
 │ LFS server   │──────────────────▶ hero.psd (48 MB)
 └──────────────┘                    in working tree`,
            points: [
              "The Git history only contains ~130-byte pointers, so clone and fetch stay fast.",
              "`.gitattributes` decides which paths go through the filter, so commit it before adding the files.",
              "Partial clone uses a similar on-demand idea, but it is built into Git and works for every blob, not just tracked patterns."
            ]
          }
        }
      ]
    }
  ]
});
