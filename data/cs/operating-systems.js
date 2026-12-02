/* Dev Recall — Operating Systems interview cheat sheet.
   Sources consulted: Operating System Concepts (Silberschatz et al.), OSTEP (Arpaci-Dusseau),
   docs.kernel.org (CFS and EEVDF scheduler docs, memory management docs), man7.org Linux man pages
   (fork, execve, pipe, signal, futex, mmap), and common question lists (GeeksforGeeks, InterviewBit).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. */
DR.register({
  id: "operating-systems",
  module: "cs",
  title: "Operating Systems",
  sub: "Processes, threads, scheduling, sync, deadlock, memory, files and I/O",
  lang: "text",
  intro: "OS rounds check that you understand **what really happens below your code**: how processes and threads are created and scheduled, why shared data needs locks, how deadlock happens, how virtual memory and paging work, and how files and I/O reach the disk. Expect numeric questions too (waiting times, page faults, Banker's algorithm, address translation). The simulations below are runnable, so use them to check your hand calculations. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "The OS is a **resource manager** and a **set of abstractions**: processes (CPU), virtual memory (RAM), files (disk) and sockets (network). The **kernel** is the part that runs in privileged mode.",
    "**Monolithic** kernel (Linux): all services in kernel space, fast but a bug can crash everything. **Microkernel** (seL4, QNX, MINIX 3): only IPC, scheduling and basic memory in the kernel. **Hybrid**: Windows NT, macOS XNU.",
    "User mode cannot touch hardware. A **system call** is a controlled trap into kernel mode (`syscall` on x86-64). Interrupts are asynchronous (from devices), traps and exceptions are synchronous (from the running instruction).",
    "**Process** = program in execution with its own address space. **Thread** = unit of scheduling inside a process; threads share heap, code and open files but each has its own stack, registers and PC.",
    "The **PCB** stores PID, state, saved registers, PC, scheduling info, page-table pointer and open files. A **context switch** saves one PCB and loads another; it is pure overhead.",
    "States: **new → ready → running → waiting (blocked) → ready … → terminated**. Only ready processes compete for the CPU.",
    "`fork()` returns 0 in the child and the child PID in the parent. `exec()` replaces the program image and keeps the PID. **Zombie** = exited but not yet reaped by `wait()`; **orphan** = parent died, adopted by init.",
    "Scheduling metrics: waiting time = turnaround − burst, turnaround = completion − arrival, response = first run − arrival. **SJF/SRTF** minimise average waiting time; **RR** gives good response time.",
    "Linux used **CFS** (red-black tree ordered by virtual runtime) from 2.6.23; since 6.6 the fair class moved to **EEVDF** (earliest eligible virtual deadline first).",
    "A **race condition** happens when the result depends on thread timing. A **critical section** needs mutual exclusion, progress and bounded waiting.",
    "**Mutex** = lock with an owner. **Semaphore** = counter with wait/signal, no owner. **Monitor** = lock + condition variables bundled with the data. Always wait on a condition in a `while` loop.",
    "Deadlock needs all four **Coffman conditions**: mutual exclusion, hold and wait, no preemption, circular wait. Break any one to prevent it; Banker's algorithm avoids it by refusing unsafe states.",
    "**Paging** splits memory into fixed pages and frames, so there is no external fragmentation. Address = page number + offset. The **TLB** caches recent translations.",
    "A **page fault** loads a missing page from disk. FIFO can show **Belady's anomaly** (more frames, more faults); LRU and Optimal cannot. Too little memory for the working set causes **thrashing**.",
    "`fork()` uses **copy-on-write**: parent and child share pages read-only until one writes, then only that page is copied.",
    "An **inode** holds file metadata and block pointers but not the name. **Journaling** writes intent to a log first so a crash cannot leave the file system inconsistent. **DMA** lets devices copy data to RAM without the CPU."
  ],
  groups: [
    {
      g: "OS foundations",
      items: [
        {
          id: "os-kernel", t: "What an OS does & kernel types", level: "basic",
          tldr: "The OS shares hardware safely between programs; the kernel design decides how much code runs with full privilege.",
          points: [
            "Two views of an OS: a **resource manager** (CPU time, memory, disk, devices) and an **extended machine** that hides hardware behind clean abstractions such as processes, files and sockets.",
            "Core jobs: process and thread management, CPU scheduling, memory management, file systems, device drivers and I/O, protection and security, networking.",
            "The **kernel** is the always-resident core that runs in privileged mode. Shells, compilers and system utilities are user programs, not part of the kernel.",
            "**Monolithic** kernels put drivers, file systems and networking in one kernel address space. Calls are plain function calls, so they are fast, but one buggy driver can crash the machine. Linux is monolithic but supports **loadable kernel modules**.",
            "**Microkernels** keep only IPC, basic scheduling and address-space management in kernel mode. Drivers and file systems run as user-space servers, which isolates faults but costs extra IPC and context switches.",
            "**Hybrid** kernels mix both: Windows NT and macOS XNU (Mach + BSD) are structured like microkernels but run most services in kernel space for speed."
          ],
          table: {
            title: "Kernel architectures",
            head: ["", "Monolithic", "Microkernel", "Hybrid"],
            rows: [
              ["In kernel space", "Everything: drivers, FS, network, scheduler", "IPC, scheduling, basic memory", "Most services, with a modular design"],
              ["Performance", "Fastest (direct calls)", "Slower (message passing)", "Close to monolithic"],
              ["Fault isolation", "Poor: a driver bug can panic the kernel", "Good: a crashed server can restart", "Medium"],
              ["Code size in kernel", "Large", "Very small (easier to verify)", "Large"],
              ["Examples", "Linux, traditional Unix", "seL4, QNX, MINIX 3", "Windows NT, macOS XNU"]
            ]
          },
          tips: [
            "Do not call Linux a microkernel because it has modules. Modules are loaded **into** kernel space and run with full privilege.",
            "Be ready to name OS types too: batch, multiprogramming, time-sharing, real-time (hard vs soft), distributed and embedded."
          ],
          qa: [
            ["What is an operating system and what does it do?", "An **operating system** is the software layer between applications and hardware. It **manages resources** (CPU, memory, storage, devices) so many programs can share them safely, and it offers **abstractions** like processes, virtual memory, files and sockets so programs do not deal with raw hardware.\nIt also enforces protection: one program cannot read another's memory or take the CPU forever."],
            ["Difference between a monolithic kernel and a microkernel?", "In a **monolithic kernel** all OS services (drivers, file systems, networking) run in one privileged address space and call each other directly. It is fast but a bug anywhere can crash the system.\nA **microkernel** keeps only the minimum (IPC, scheduling, address spaces) in kernel mode and runs other services as user processes that talk through messages. It is more robust and easier to verify, but every service call costs extra IPC and context switches."],
            ["What is multiprogramming vs multitasking vs multiprocessing?", "**Multiprogramming** keeps several jobs in memory so the CPU switches to another job when one waits for I/O, which raises CPU utilisation. **Multitasking (time-sharing)** adds a timer so each job gets short slices, which gives interactive response. **Multiprocessing** means more than one CPU or core actually running in parallel."]
          ]
        },
        {
          id: "modes-syscalls", t: "User vs kernel mode, system calls & interrupts", level: "basic",
          tldr: "The CPU has a privileged mode for the kernel; programs enter it only through system calls, interrupts and exceptions.",
          points: [
            "A **mode bit** in the CPU decides what is allowed. In **kernel mode** any instruction and any memory is allowed. In **user mode**, privileged instructions (I/O, changing page tables, disabling interrupts) cause a fault.",
            "x86 has rings 0 to 3; Linux and Windows use only ring 0 (kernel) and ring 3 (user). ARM uses exception levels EL0 (user) and EL1 (kernel).",
            "A **system call** is the official door into the kernel. Library wrappers like `read()` put the syscall number and arguments in registers and run a trap instruction (`syscall` on x86-64, `svc` on ARM64).",
            "Categories of system calls: process control (`fork`, `exit`, `wait`), file (`open`, `read`, `write`), device (`ioctl`), information (`getpid`), communication (`pipe`, `socket`, `mmap`).",
            "**Interrupts** are asynchronous signals from hardware (timer, NIC, disk). **Traps/exceptions** are synchronous and caused by the current instruction (syscall, page fault, divide by zero).",
            "The CPU uses an **interrupt vector table** (IDT on x86) to jump to the right handler. Linux splits handling into a fast **top half** and deferred **bottom halves** (softirqs, tasklets, workqueues)."
          ],
          table: {
            title: "Ways to enter the kernel",
            head: ["Event", "Source", "Sync?", "Example"],
            rows: [
              ["System call", "Program asks on purpose", "Synchronous", "`write(1, buf, n)`"],
              ["Exception / fault", "Current instruction fails", "Synchronous", "Page fault, divide by zero"],
              ["Hardware interrupt", "Device or timer", "Asynchronous", "Disk finished a read, timer tick"],
              ["Signal (to user space)", "Kernel to a process", "Either", "`SIGSEGV`, `SIGINT` from Ctrl+C"]
            ]
          },
          code: {
            title: "Watching system calls (Linux)",
            lang: "bash",
            src: `# Count syscalls made by a command
strace -c ls > /dev/null

# Show only file-related calls, following child processes
strace -f -e trace=openat,read,write cat /etc/hostname

# Which syscalls does a running process make? (needs permission)
strace -p <pid>`
          },
          tips: [
            "A syscall is not a full context switch. The same process keeps running, only the mode changes. A context switch happens only if the kernel then decides to run another task.",
            "Some calls like `clock_gettime` usually avoid the trap altogether through the **vDSO**, a small kernel-provided library mapped into every process."
          ],
          qa: [
            ["Why do we need user mode and kernel mode?", "For **protection**. If any program could run privileged instructions it could overwrite other processes, talk to devices directly or turn off the timer and never give up the CPU.\nWith a **mode bit**, only the kernel can do these things, and user code must ask through system calls, which the kernel can check."],
            ["What happens during a system call?", "1. The library wrapper puts the syscall number and arguments in registers.\n2. It runs the trap instruction (`syscall`). The CPU switches to kernel mode and jumps to the kernel entry point.\n3. The kernel saves user registers, looks up the handler in the **syscall table**, checks arguments (for example that user pointers are valid) and does the work.\n4. It puts the result in a register and returns with `sysret`, which drops back to user mode. A negative result becomes `-1` plus `errno` in C."],
            ["Difference between an interrupt and a trap?", "An **interrupt** comes from hardware outside the current instruction stream (timer, keyboard, NIC) and can arrive at any time, so it is **asynchronous**.\nA **trap** or exception is caused by the instruction currently running (a syscall, page fault or illegal instruction), so it is **synchronous** and reproducible."],
          ],
          hood: {
            impl: "A `read()` call goes from the C library through a trap into the kernel's syscall table and back.",
            diagram: `User mode                        Kernel mode
┌──────────────────────┐        ┌──────────────────────────────┐
│ app: n = read(fd,…)  │        │ entry_SYSCALL_64             │
│        │             │        │   save user registers        │
│        ▼             │        │   sys_call_table[rax]        │
│ libc wrapper         │        │        │                     │
│  rax = 0 (read)      │ trap   │        ▼                     │
│  rdi,rsi,rdx = args  ├───────►│ ksys_read → VFS → FS/driver  │
│  syscall             │        │   (may block: task sleeps)   │
│        ▲             │ sysret │        │                     │
│ n = rax / errno      │◄───────┤ rax = bytes read or -errno   │
└──────────────────────┘        └──────────────────────────────┘`,
            points: [
              "If the data is not ready, the task is put on a **wait queue** and the scheduler runs something else. A disk interrupt later wakes it up.",
              "Arguments that are user pointers are copied with helpers like `copy_to_user`, which handle bad addresses safely instead of crashing the kernel."
            ]
          }
        }
      ]
    },
    {
      g: "Processes & threads",
      items: [
        {
          id: "process-thread", t: "Process vs thread & the PCB", level: "basic",
          tldr: "A process owns resources; a thread is a path of execution inside it. The kernel tracks each one in a control block.",
          points: [
            "A **process** is a program in execution: code, data, heap, stack, open files and its own **virtual address space**. Processes are isolated from each other.",
            "A **thread** is the unit the scheduler runs. Threads of one process share code, heap, globals and file descriptors, but each has its own **stack, registers, program counter and thread-local storage**.",
            "The **Process Control Block (PCB)** holds: PID and parent PID, state, saved registers and PC, scheduling info (priority, time used), memory info (page-table pointer), open file table, signal info and accounting.",
            "Linux uses one structure, `task_struct`, for both. A thread is just a task created with `clone()` that shares the address space and file table with its parent.",
            "Threads are cheaper to create and switch between because there is no address-space change. The price is less isolation: one thread's bad write or crash can kill the whole process."
          ],
          table: {
            title: "Process vs thread",
            head: ["", "Process", "Thread"],
            rows: [
              ["Address space", "Own, isolated", "Shared with other threads of the process"],
              ["Shares", "Nothing by default (only via IPC)", "Code, heap, globals, open files, signal handlers"],
              ["Own", "Everything", "Stack, registers, PC, TLS, thread ID"],
              ["Creation cost", "Higher (`fork`, new page tables)", "Lower (`pthread_create`)"],
              ["Context switch", "Slower: change page tables, TLB may flush", "Faster: same address space"],
              ["Communication", "IPC: pipes, sockets, shared memory", "Directly through shared memory (needs locks)"],
              ["Failure impact", "Crash stays inside the process", "One thread crashing kills the whole process"]
            ]
          },
          tips: [
            "Chrome uses **processes** per site for isolation and security; a web server like Nginx uses a few worker processes; Java servers use many **threads**. Mention the trade-off when asked which to use.",
            "A program is passive (a file on disk). A process is active. One program can run as many processes."
          ],
          qa: [
            ["What is the difference between a process and a thread?", "A **process** is an independent program in execution with its own address space and resources. A **thread** is a lightweight unit of execution inside a process.\nThreads share the process's memory and open files but each has its own stack, registers and program counter. So threads are cheaper to create and communicate easily, while processes give stronger isolation."],
            ["What is a PCB and what does it contain?", "The **Process Control Block** is the kernel's record of a process. It contains the PID, process state, saved CPU registers and program counter, scheduling data such as priority, memory-management data such as the page-table base, the list of open files, and accounting info.\nOn a context switch the kernel saves the current registers into the PCB and restores the next process's registers from its PCB."],
            ["When would you choose multiple processes over multiple threads?", "Choose **processes** when you need isolation: untrusted code, crash containment (browser tabs), different privilege levels, or to avoid a global lock such as Python's GIL for CPU work.\nChoose **threads** when tasks share a lot of data and need cheap communication, such as a server handling many requests on shared caches."]
          ]
        },
        {
          id: "process-states", t: "Process states & context switching", level: "basic",
          tldr: "A process moves between ready, running and waiting; the kernel switches between them by saving and restoring CPU state.",
          points: [
            "**New**: being created. **Ready**: waiting for a CPU. **Running**: on a CPU. **Waiting/Blocked**: waiting for an event such as I/O. **Terminated**: finished, waiting for the parent to collect its status.",
            "Running → ready happens on **preemption** (time slice over, higher-priority task woke up). Running → waiting happens when the process **blocks** on I/O, a lock or `sleep`.",
            "Waiting never goes straight to running. When the event happens the process becomes **ready** and waits for the scheduler.",
            "Some textbooks add **suspended ready** and **suspended blocked** for processes swapped out to disk.",
            "A **context switch** saves registers, PC and stack pointer of the old task into its PCB, picks the next task, switches the page tables if the process differs, and restores its registers.",
            "Direct cost is a few microseconds. The bigger hidden cost is **cold caches and TLB**. Tagged TLBs (PCID on x86, ASID on ARM) avoid a full TLB flush."
          ],
          tips: [
            "Linux `ps` shows `R` (running or runnable), `S` (interruptible sleep), `D` (uninterruptible sleep, usually disk I/O), `T` (stopped), `Z` (zombie).",
            "Too many threads means more context switches and less useful work. That is one reason event loops and thread pools exist."
          ],
          qa: [
            ["Explain the process state diagram.", "A process is created (**new**) and admitted to the **ready** queue. The scheduler dispatches it to **running**. From running it can go back to ready if preempted, to **waiting** if it requests I/O or a lock, or to **terminated** when it exits. When the awaited event happens a waiting process goes back to ready, not directly to running."],
            ["What is a context switch and why is it expensive?", "A **context switch** is when the kernel stops one task and starts another: it saves the CPU state of the old task into its PCB and loads the state of the new one, switching page tables if they are different processes.\nThe direct work is small, but the new task starts with **cold CPU caches, branch predictors and TLB entries**, so it runs slower for a while. That indirect cost usually dominates."],
            ["Difference between a context switch and a mode switch?", "A **mode switch** changes the CPU from user to kernel mode and back (for a syscall or interrupt) while the same task stays current. A **context switch** changes which task runs. A syscall always causes a mode switch but only sometimes a context switch, for example when it blocks."]
          ],
          hood: {
            impl: "The classic five-state model; the scheduler moves tasks between the ready queue and the CPU.",
            diagram: `            admitted              exit
  ┌─────┐ ─────────► ┌───────┐  dispatch  ┌─────────┐ ─────► ┌────────────┐
  │ New │            │ Ready │ ─────────► │ Running │        │ Terminated │
  └─────┘            └───────┘ ◄───────── └─────────┘        └────────────┘
                         ▲     preempted /     │
                         │     time slice      │ I/O or event wait
                         │                     ▼
                         │   I/O done    ┌───────────┐
                         └────────────── │  Waiting  │
                                         └───────────┘`,
            points: [
              "The **ready queue** and each device's **wait queue** are linked lists (or trees) of PCBs. Moving a process between states means moving its PCB between queues.",
              "In Linux the per-CPU run queue keeps runnable tasks. Blocked tasks sit on wait queues attached to the resource they wait for."
            ]
          }
        },
        {
          id: "fork-exec", t: "fork, exec, wait & copy-on-write", level: "mid",
          tldr: "Unix creates processes in two steps: `fork()` clones the caller cheaply with copy-on-write, and `exec()` loads a new program.",
          points: [
            "`fork()` creates a child that is a copy of the parent. It returns **0 in the child**, the **child's PID in the parent**, and **-1** on failure.",
            "`exec()` family (`execve`, `execvp`, …) **replaces** the current program image with a new one. The PID stays the same, and open file descriptors stay open unless marked close-on-exec. It returns only on error.",
            "`wait()`/`waitpid()` lets the parent block until a child exits and read its exit status. This also frees the child's last kernel entry.",
            "**Zombie**: a child that has exited but whose parent has not called `wait()` yet; it keeps a process-table slot. **Orphan**: a child whose parent died; it is adopted by `init` (PID 1) or a subreaper, which reaps it.",
            "**Copy-on-write (COW)**: after `fork()` both processes map the same physical pages marked read-only. The first write to a page causes a fault, and the kernel copies only that page. So `fork()` + `exec()` copies almost nothing.",
            "`posix_spawn()` and `vfork()` are cheaper alternatives when you only want to start a new program."
          ],
          code: {
            title: "fork + exec + wait in C (POSIX)",
            src: `#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    pid_t pid = fork();
    if (pid < 0) { perror("fork"); return 1; }
    if (pid == 0) {                       /* child */
        execlp("ls", "ls", "-l", NULL);   /* only returns on error */
        perror("exec");
        _exit(127);
    }
    int status;                           /* parent */
    waitpid(pid, &status, 0);             /* reap child, no zombie */
    if (WIFEXITED(status))
        printf("child %d exited with %d\\n", pid, WEXITSTATUS(status));
    return 0;
}`
          },
          tips: [
            "Classic puzzle: `fork(); fork(); fork();` creates **2^3 = 8** processes in total (7 new ones). Each `fork` doubles the number of running processes.",
            "Zombies use no memory or CPU, only a PID slot. Lots of them mean the parent forgot to `wait()` or ignore `SIGCHLD`. Kill the parent and `init` reaps them.",
            "Forking a multithreaded program copies **only the calling thread**. Locks held by other threads stay locked forever in the child, so only call async-signal-safe functions before `exec`."
          ],
          qa: [
            ["What does `fork()` return and why?", "It returns **twice**: `0` in the child and the **child's PID** in the parent (or `-1` on error with no child). The different return values let the same code branch so the child and parent do different work. The child can find its parent with `getppid()`."],
            ["Difference between `fork()` and `exec()`?", "`fork()` **creates a new process** that is a copy of the caller. `exec()` **does not create a process**; it replaces the program running in the current process with a new one, keeping the same PID. A shell runs a command by forking, then calling exec in the child and `wait` in the parent."],
            ["What are zombie and orphan processes?", "A **zombie** has finished but its parent has not read its exit status with `wait()`, so its entry stays in the process table. An **orphan** is still running but its parent has exited; the kernel reparents it to `init` or a subreaper, which will reap it when it exits.\nFix zombies by calling `waitpid` (for example in a `SIGCHLD` handler)."],
            ["How does copy-on-write make `fork()` fast?", "Instead of copying the parent's memory, the kernel copies only the **page tables** and marks shared pages **read-only** in both processes. When either one writes, the CPU raises a page fault, the kernel copies just that page and makes it writable. Since most children call `exec()` immediately, almost no pages are ever copied."]
          ]
        },
        {
          id: "ipc", t: "Inter-process communication (IPC)", level: "mid",
          tldr: "Processes are isolated, so the kernel provides pipes, shared memory, message queues, sockets and signals to let them talk.",
          points: [
            "**Pipe**: one-way byte stream between related processes (`ls | wc`). Created with `pipe()` before `fork()`. A **named pipe (FIFO)** lives in the file system so unrelated processes can use it.",
            "**Shared memory** (`shm_open` + `mmap`, or System V `shmget`): the fastest IPC because data is not copied through the kernel, but you must synchronise access yourself (semaphores, mutexes).",
            "**Message queues** (POSIX `mq_open`, System V `msgget`): the kernel keeps discrete messages with optional priorities; easier than shared memory, slower than it.",
            "**Sockets**: bidirectional, work across machines (TCP/UDP) or locally (**Unix domain sockets**, used by Docker and databases). Unix sockets can also pass file descriptors.",
            "**Signals**: tiny asynchronous notifications (`SIGINT`, `SIGTERM`, `SIGCHLD`). `SIGKILL` and `SIGSTOP` cannot be caught or ignored.",
            "Two models: **shared memory** (fast, manual sync) vs **message passing** (simpler, kernel copies the data, works across machines)."
          ],
          table: {
            title: "IPC mechanisms compared",
            head: ["Mechanism", "Direction", "Related only?", "Speed", "Typical use"],
            rows: [
              ["Anonymous pipe", "One-way", "Yes (parent/child)", "Fast", "Shell pipelines"],
              ["Named pipe (FIFO)", "One-way", "No", "Fast", "Simple local producer/consumer"],
              ["Shared memory", "Both", "No", "Fastest (no copy)", "Large data, databases, video"],
              ["Message queue", "Both", "No", "Medium", "Structured messages with priority"],
              ["Unix socket", "Both", "No", "Fast", "Local client/server (Docker, PostgreSQL)"],
              ["TCP/UDP socket", "Both", "No (any host)", "Network bound", "Distributed systems"],
              ["Signal", "One-way", "No", "Tiny payload", "Notifications: stop, reload, child exited"]
            ]
          },
          code: {
            title: "IPC from the shell",
            lang: "bash",
            src: `# Anonymous pipe: stdout of one process is stdin of the next
ps aux | grep nginx | wc -l

# Named pipe: works between unrelated processes
mkfifo /tmp/events
cat /tmp/events &          # reader blocks until a writer opens it
echo "deploy done" > /tmp/events

# Signals
kill -TERM 1234            # polite: process can clean up
kill -HUP  1234            # many daemons reload config on SIGHUP
kill -KILL 1234            # cannot be caught; last resort`
          },
          tips: [
            "A pipe has a limited kernel buffer (64 KiB by default on Linux). A writer blocks when it is full, and a reader gets EOF only after **all** write ends are closed. Forgetting to close unused ends causes hangs.",
            "Signal handlers may only call **async-signal-safe** functions. A common pattern is to set a flag and handle it in the main loop."
          ],
          qa: [
            ["What IPC mechanisms do you know and when would you use each?", "**Pipes** for streaming between parent and child, **FIFOs** for simple local streams between unrelated processes, **shared memory** when you move large data and need speed, **message queues** for discrete prioritised messages, **sockets** for client/server and anything across machines, and **signals** for simple notifications like shutdown or reload."],
            ["Why is shared memory the fastest IPC?", "After setup, both processes map the **same physical pages**, so reads and writes are plain memory accesses with no system call and no copy through the kernel. The trade-off is that you must add your own **synchronisation**, otherwise you get race conditions."],
            ["Difference between `SIGTERM` and `SIGKILL`?", "`SIGTERM` asks a process to stop. It can be **caught**, so the process can flush data and exit cleanly. `SIGKILL` cannot be caught, blocked or ignored; the kernel kills the process immediately. Send TERM first and KILL only if it does not exit (this is what Docker and Kubernetes do)."]
          ]
        },
        {
          id: "thread-models", t: "User vs kernel threads & threading models", level: "mid",
          tldr: "Threads can be managed by a user-space library, by the kernel, or a mix; the mapping decides blocking and parallelism.",
          points: [
            "**Kernel threads** are known to and scheduled by the OS. They can run on different cores in parallel and one blocking does not block the others.",
            "**User threads** (green threads) are managed by a runtime library in user space. Creating and switching them is very cheap, but the kernel sees only the underlying kernel thread.",
            "**Many-to-one (M:1)**: many user threads on one kernel thread. No parallelism, and one blocking syscall blocks all of them. Old green threads worked like this.",
            "**One-to-one (1:1)**: each user thread is a kernel thread. Used by Linux NPTL pthreads, Windows and Java platform threads. Real parallelism, but each thread costs kernel memory and scheduling.",
            "**Many-to-many (M:N)**: many user threads multiplexed over a pool of kernel threads. Go goroutines and Java 21 **virtual threads** use this; the runtime parks a user thread on blocking I/O and runs another one.",
            "Separately, **kernel threads** in the Linux sense (`kthreadd`, `kworker`) are tasks that run only in kernel mode with no user address space."
          ],
          table: {
            title: "Threading models",
            head: ["Model", "Parallel on cores?", "Blocking call blocks…", "Examples"],
            rows: [
              ["Many-to-one", "No", "All threads of the process", "Early Java green threads, GNU Portable Threads"],
              ["One-to-one", "Yes", "Only that thread", "Linux NPTL, Windows threads, Java platform threads"],
              ["Many-to-many", "Yes", "Only that user thread (runtime reschedules)", "Go goroutines, Java virtual threads, Erlang processes"]
            ]
          },
          tips: [
            "M:N is harder to build: the runtime must handle blocking syscalls, preemption and fairness. Java virtual threads can still **pin** a carrier thread in some cases (for example blocking inside native code).",
            "Many threads do not help CPU-bound work beyond the number of cores. They help I/O-bound work because blocked threads do not use the CPU."
          ],
          qa: [
            ["Difference between user-level and kernel-level threads?", "**User-level threads** are created and scheduled by a library in user space; switching is a few function calls and needs no syscall, but the kernel cannot run them on several cores unless they are mapped to several kernel threads. **Kernel-level threads** are scheduled by the OS, can run in parallel and block independently, but creating and switching them involves the kernel and costs more."],
            ["Which threading model does Linux use?", "Linux pthreads (NPTL) use the **one-to-one** model: every `pthread_create` makes a kernel task with `clone()`, sharing memory and files with the other threads. Language runtimes like Go then build an **M:N** scheduler on top of these kernel threads."],
            ["Why can a server handle a million goroutines but not a million OS threads?", "An OS thread reserves a large stack (often 8 MiB of virtual memory on Linux) and kernel structures, and every switch goes through the kernel scheduler. A goroutine starts with a few KiB of growable stack and is switched by the Go runtime in user space. So goroutines cost much less memory and switching time, and the runtime parks them cheaply during I/O."]
          ]
        }
      ]
    },
    {
      g: "CPU scheduling",
      items: [
        {
          id: "sched-basics", t: "Scheduling algorithms: FCFS, SJF, SRTF, priority, RR", level: "basic",
          tldr: "The scheduler picks which ready task runs next; each algorithm trades throughput, waiting time, response time and fairness.",
          points: [
            "**Non-preemptive**: a task keeps the CPU until it blocks or finishes. **Preemptive**: the OS can take the CPU away (timer, higher-priority arrival).",
            "Metrics: **turnaround = completion − arrival**, **waiting = turnaround − burst**, **response = first run − arrival**. Also CPU utilisation and throughput (jobs per unit time).",
            "**FCFS**: simple queue. Suffers the **convoy effect**: short jobs wait behind one long job.",
            "**SJF** (non-preemptive) and **SRTF** (preemptive, shortest remaining time first) are provably optimal for **average waiting time**, but need burst lengths, which are usually estimated with an exponential average of past bursts. Long jobs can starve.",
            "**Priority** scheduling runs the highest priority first. Low-priority tasks can **starve**; fix with **aging** (raise priority over time).",
            "**Round Robin (RR)**: FCFS with a time quantum. Great response time for interactive work. A huge quantum turns it into FCFS; a tiny one wastes time on context switches."
          ],
          table: {
            title: "Algorithms at a glance",
            head: ["Algorithm", "Preemptive?", "Strength", "Weakness"],
            rows: [
              ["FCFS", "No", "Simple, no starvation", "Convoy effect, poor average wait"],
              ["SJF", "No", "Minimum average waiting time (non-preemptive)", "Needs burst estimate, long jobs starve"],
              ["SRTF", "Yes", "Minimum average waiting time overall", "More switches, starvation"],
              ["Priority", "Either", "Important work first", "Starvation (fix with aging)"],
              ["Round Robin", "Yes", "Fair, good response time", "Higher turnaround, quantum tuning"],
              ["MLFQ", "Yes", "Learns job type without knowing bursts", "Complex tuning, gaming risk"]
            ]
          },
          code: {
            title: "Simulating FCFS, SJF, SRTF and RR (q=4)",
            lang: "py",
            src: `# Each job: (name, arrival, burst). Prints waiting time (WT) and turnaround (TAT).
jobs = [("P1", 0, 8), ("P2", 1, 4), ("P3", 2, 9), ("P4", 3, 5)]

def report(name, finish):
    wt = {p: finish[p] - a - b for p, a, b in jobs}
    tat = {p: finish[p] - a for p, a, b in jobs}
    print(f"{name:5} WT={wt}  avgWT={sum(wt.values())/len(jobs):.2f}  avgTAT={sum(tat.values())/len(jobs):.2f}")

def fcfs():
    t, fin = 0, {}
    for p, a, b in sorted(jobs, key=lambda j: j[1]):
        t = max(t, a) + b
        fin[p] = t
    return fin

def sjf():  # non-preemptive: pick shortest burst among arrived jobs
    t, fin, left = 0, {}, list(jobs)
    while left:
        ready = [j for j in left if j[1] <= t] or [min(left, key=lambda j: j[1])]
        p, a, b = min(ready, key=lambda j: (j[2], j[1]))
        t = max(t, a) + b
        fin[p] = t
        left.remove((p, a, b))
    return fin

def srtf():  # preemptive SJF, simulated 1 time unit at a time
    rem = {p: b for p, a, b in jobs}
    t, fin = 0, {}
    while rem:
        ready = [p for p, a, b in jobs if a <= t and p in rem]
        if not ready:
            t += 1
            continue
        p = min(ready, key=lambda x: rem[x])
        rem[p] -= 1
        t += 1
        if rem[p] == 0:
            del rem[p]
            fin[p] = t
    return fin

def rr(q):
    from collections import deque
    rem = {p: b for p, a, b in jobs}
    order = sorted(jobs, key=lambda j: j[1])
    t, i, fin, rq = 0, 0, {}, deque()
    while len(fin) < len(jobs):
        while i < len(order) and order[i][1] <= t:
            rq.append(order[i][0]); i += 1
        if not rq:
            t = order[i][1]; continue
        p = rq.popleft()
        run = min(q, rem[p])
        t += run
        rem[p] -= run
        while i < len(order) and order[i][1] <= t:   # arrivals join before the preempted job
            rq.append(order[i][0]); i += 1
        if rem[p]:
            rq.append(p)
        else:
            fin[p] = t
    return fin

report("FCFS", fcfs())
report("SJF", sjf())
report("SRTF", srtf())
report("RR4", rr(4))`,
            out: `FCFS  WT={'P1': 0, 'P2': 7, 'P3': 10, 'P4': 18}  avgWT=8.75  avgTAT=15.25
SJF   WT={'P1': 0, 'P2': 7, 'P3': 15, 'P4': 9}  avgWT=7.75  avgTAT=14.25
SRTF  WT={'P1': 9, 'P2': 0, 'P3': 15, 'P4': 2}  avgWT=6.50  avgTAT=13.00
RR4   WT={'P1': 12, 'P2': 3, 'P3': 15, 'P4': 17}  avgWT=11.75  avgTAT=18.25`
          },
          tips: [
            "Draw a **Gantt chart** first in numeric questions. SRTF here: P1 0–1, P2 1–5, P4 5–10, P1 10–17, P3 17–26.",
            "RR tie rule matters: most textbooks put a newly arrived process in the queue **before** the process that was just preempted at the same instant. Say which rule you use.",
            "RR has a worse average waiting time than SJF but a much better **response time**, which is what users feel."
          ],
          qa: [
            ["Difference between preemptive and non-preemptive scheduling?", "In **non-preemptive** scheduling a running task keeps the CPU until it finishes or blocks (FCFS, SJF). In **preemptive** scheduling the OS can interrupt it, usually on a timer tick or when a higher-priority task becomes ready (RR, SRTF, preemptive priority). All modern general-purpose OSes are preemptive, which needs care with shared kernel data."],
            ["Why is SJF optimal, and why is it not used directly?", "Running shorter jobs first moves the short waits to the front, so the **sum of waiting times** is minimal; swapping any long job ahead of a shorter one only increases the total.\nIn practice the OS **does not know** the next CPU burst. It can predict it with an exponential average, τ(n+1) = α·t(n) + (1−α)·τ(n), and long jobs can starve, so real schedulers use priority-based or fair-share designs instead."],
            ["What is the convoy effect?", "In **FCFS**, one long CPU-bound job holds the CPU while many short I/O-bound jobs wait behind it, then those jobs finish quickly and wait for I/O while the CPU sits idle. Both CPU and device utilisation drop. Preemption or shortest-job-first breaks the convoy."],
            ["How do you choose the time quantum in Round Robin?", "Make it large compared with the **context-switch time** (otherwise overhead dominates) but small enough for good interactive response. A common rule of thumb is that about 80% of CPU bursts should finish within one quantum. If the quantum is very large, RR behaves like FCFS."]
          ]
        },
        {
          id: "sched-advanced", t: "MLFQ, Linux CFS/EEVDF & multicore scheduling", level: "adv",
          tldr: "Real schedulers learn task behaviour (MLFQ) or share CPU fairly by virtual runtime (Linux CFS, now EEVDF), across many cores.",
          points: [
            "**Multilevel queue**: separate queues (system, interactive, batch) with fixed priorities. **Multilevel feedback queue (MLFQ)** lets tasks move between queues based on behaviour.",
            "MLFQ rules (OSTEP): new jobs start at the top; a job that uses its full slice moves **down**; a job that gives up the CPU early (I/O) keeps its level; **periodically boost** all jobs to the top to stop starvation; account total time used at a level so jobs cannot game it by yielding just before the slice ends.",
            "**Linux CFS** (2.6.23 to 6.5) tracks each task's **vruntime** (CPU time scaled by weight from its nice value) and always runs the task with the smallest vruntime, kept in a **red-black tree**.",
            "**EEVDF** became the fair scheduler starting in Linux **6.6**. It still tracks virtual runtime but computes **lag** (how much CPU a task is owed). Among eligible tasks (lag ≥ 0) it runs the one with the earliest **virtual deadline**, so tasks asking for shorter slices get lower latency.",
            "Linux also has real-time classes `SCHED_FIFO` and `SCHED_RR` (static priorities 1–99) and `SCHED_DEADLINE` (EDF), which all run before normal tasks.",
            "Multicore: per-CPU run queues, **load balancing** between them, and **processor affinity** to keep a task on a core with warm caches. NUMA-aware placement keeps tasks near their memory."
          ],
          table: {
            title: "Linux scheduling classes (highest first)",
            head: ["Class", "Policies", "How it picks"],
            rows: [
              ["Stop", "internal", "Per-CPU stopper for migration and hotplug"],
              ["Deadline", "`SCHED_DEADLINE`", "Earliest deadline first with runtime/period budgets"],
              ["Real-time", "`SCHED_FIFO`, `SCHED_RR`", "Highest static priority; RR adds a time slice"],
              ["Fair", "`SCHED_OTHER` (`SCHED_NORMAL`), `SCHED_BATCH`, `SCHED_IDLE`", "CFS before 6.6, EEVDF from 6.6; weights from nice -20..19"],
              ["Idle", "internal", "Runs the idle task when nothing else is runnable"]
            ]
          },
          tips: [
            "Each nice step changes the CPU share by roughly 10% relative to another task (weights differ by about 1.25x). nice -20 is the most favoured, 19 the least.",
            "A runaway `SCHED_FIFO` task can starve the system. Linux keeps a little time for normal tasks by default (`sched_rt_runtime_us`).",
            "Do not claim CFS is still the current Linux fair scheduler without the caveat: newer kernels use EEVDF, though many docs and interviewers still say CFS."
          ],
          qa: [
            ["How does a multilevel feedback queue work?", "There are several queues with different priorities and usually larger quanta at lower levels. New jobs enter the **top** queue. If a job uses its whole quantum it is probably CPU-bound and is **demoted**; if it blocks for I/O early it stays high, so interactive jobs get fast response.\nTo avoid starvation all jobs are **periodically boosted** back to the top, and time used at a level is accounted so a job cannot stay high by yielding just before the quantum ends."],
            ["How does Linux CFS decide which task to run?", "CFS gives each task a **virtual runtime**: real CPU time divided by its weight, so higher-priority (lower nice) tasks accumulate vruntime more slowly. Runnable tasks are kept in a **red-black tree** ordered by vruntime, and CFS always picks the leftmost task (smallest vruntime), in O(1) via a cached pointer. Sleeping tasks get their vruntime clamped when they wake so they cannot build up a huge credit."],
            ["What is EEVDF and why did Linux switch to it?", "**EEVDF (Earliest Eligible Virtual Deadline First)** replaced CFS as the fair scheduler from Linux 6.6. Each task has a **lag**, the difference between the CPU time it should have had and what it got. Only tasks with non-negative lag are eligible, and among them the one with the earliest **virtual deadline** runs. Because the deadline depends on the requested slice, latency-sensitive tasks can ask for short slices and get scheduled sooner, which CFS handled with many heuristics."]
          ]
        }
      ]
    },
    {
      g: "Synchronisation & deadlock",
      items: [
        {
          id: "race-cs", t: "Race conditions, critical sections & Peterson", level: "mid",
          tldr: "When threads update shared data without coordination, results depend on timing; a critical-section protocol makes the update atomic.",
          points: [
            "A **race condition** occurs when two or more threads access shared data, at least one writes, and the result depends on the interleaving. `count++` is really load, add, store, so two threads can lose an update.",
            "A **critical section** is the code that touches shared state. A correct solution needs **mutual exclusion** (one at a time), **progress** (if nobody is inside, someone waiting can enter) and **bounded waiting** (no one waits forever).",
            "**Peterson's solution** for two threads uses `flag[i]` (I want to enter) and `turn` (who yields). It is a classic software solution but needs **memory barriers** on modern CPUs, which reorder loads and stores.",
            "Hardware gives **atomic instructions**: test-and-set, compare-and-swap (CAS), fetch-and-add. Locks and lock-free structures are built on them.",
            "Disabling interrupts works only on a single CPU and only in the kernel; it does not stop other cores."
          ],
          code: [
            {
              title: "Peterson's algorithm (pseudocode, thread i, other = j)",
              src: `shared bool flag[2] = {false, false};
shared int  turn;

entry(i):
    flag[i] = true          // I want to enter
    turn = j                // but you go first if you also want to
    while (flag[j] && turn == j)
        ;                   // busy wait
    // ---- critical section ----

exit(i):
    flag[i] = false`
            },
            {
              title: "Fixing a lost-update race with a mutex and an atomic",
              lang: "go",
              src: `package main

import (
	"fmt"
	"sync"
	"sync/atomic"
)

func main() {
	const workers, iters = 8, 100000
	var wg sync.WaitGroup

	// counter++ is read-modify-write: without protection updates get lost.
	var mu sync.Mutex
	locked := 0
	var atomicCount int64

	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := 0; i < iters; i++ {
				mu.Lock() // critical section: only one goroutine at a time
				locked++
				mu.Unlock()
				atomic.AddInt64(&atomicCount, 1) // single hardware atomic instruction
			}
		}()
	}
	wg.Wait()
	fmt.Println("expected:", workers*iters)
	fmt.Println("mutex:   ", locked)
	fmt.Println("atomic:  ", atomic.LoadInt64(&atomicCount))
}`,
              out: `expected: 800000
mutex:    800000
atomic:   800000`
            }
          ],
          tips: [
            "Without the mutex, the same loop usually prints a number below 800000 and different on each run. That non-determinism is the signature of a race.",
            "`volatile` (Java) or plain flags give visibility, not atomicity. `x++` on a volatile is still a race.",
            "Use race detectors: `go run -race`, ThreadSanitizer for C/C++."
          ],
          qa: [
            ["What is a race condition? Give an example.", "A **race condition** is a bug where the outcome depends on the timing of threads accessing shared data. Example: two threads run `balance = balance + 100`. Both read 500, both compute 600, both write 600, so one deposit is lost.\nThe fix is to make the read-modify-write **atomic**, with a lock or an atomic instruction."],
            ["What are the requirements for a solution to the critical-section problem?", "**Mutual exclusion**: at most one thread is in the critical section. **Progress**: if no thread is inside, the choice of who enters next cannot be postponed forever and only involves threads that want to enter. **Bounded waiting**: after a thread asks to enter, there is a limit on how many times others can enter first, so no starvation."],
            ["How does Peterson's algorithm work, and does it work on modern hardware?", "Each thread sets `flag[i] = true` to show intent, then sets `turn = other` to be polite, and waits while the other wants in **and** it is the other's turn. Whoever wrote `turn` last waits, so only one enters, and the other's flag going false lets the waiter in.\nIt is correct under **sequential consistency**, but modern CPUs and compilers reorder memory operations, so it needs memory fences to work. In practice we use hardware atomics instead."]
          ]
        },
        {
          id: "sync-primitives", t: "Mutex vs semaphore vs monitor, spinlocks & condition variables", level: "mid",
          tldr: "Mutexes give exclusive ownership, semaphores count permits, monitors bundle a lock with condition variables, and spinlocks busy-wait.",
          points: [
            "**Mutex**: a lock with an **owner**. Only the thread that locked it should unlock it. Blocking mutexes put waiters to sleep; on Linux they are built on **futex**, which avoids a syscall when there is no contention.",
            "**Semaphore** (Dijkstra): an integer with `wait()`/P (decrement, block if it would go below zero) and `signal()`/V (increment, wake a waiter). A **counting semaphore** limits access to N resources; a **binary semaphore** has values 0 and 1 but no owner.",
            "**Spinlock**: waits by looping on an atomic flag. Good only when the lock is held for a very short time on multicore systems, shorter than a context switch. Used heavily inside kernels, for example where sleeping is not allowed.",
            "**Condition variable**: lets a thread sleep until some condition about shared state becomes true. Always used with a mutex: `lock; while (!cond) wait(cv, m); … unlock`.",
            "**Monitor**: a language-level construct where the data, a lock and condition variables are bundled; only one thread runs inside at a time. Java `synchronized` + `wait/notify` is a monitor.",
            "**Read-write lock**: many readers or one writer. Helps read-heavy data; can starve writers depending on policy."
          ],
          table: {
            title: "Choosing a primitive",
            head: ["Primitive", "Ownership", "Waiting style", "Use it for"],
            rows: [
              ["Mutex", "Yes", "Sleep (often spin briefly first)", "Protecting shared data"],
              ["Binary semaphore", "No", "Sleep", "Signalling between threads"],
              ["Counting semaphore", "No", "Sleep", "Limiting to N resources (pool, buffer slots)"],
              ["Spinlock", "Yes", "Busy-wait", "Very short sections, interrupt context, multicore"],
              ["Condition variable", "Paired with a mutex", "Sleep until notified", "Waiting for a state change (queue not empty)"],
              ["Monitor", "Implicit", "Sleep", "Language-level safe objects (Java synchronized)"],
              ["Read-write lock", "Yes", "Sleep", "Read-mostly data"]
            ]
          },
          code: {
            title: "Condition variable pattern (pseudocode)",
            src: `lock(m)
while (queue is empty)        // while, not if: spurious wakeups and
    wait(notEmpty, m)         // another consumer may have taken the item
item = queue.pop()
unlock(m)

// producer
lock(m)
queue.push(item)
signal(notEmpty)              // wake one waiter
unlock(m)`
          },
          tips: [
            "A binary semaphore is **not** a mutex: anyone can signal it, there is no ownership, so no priority inheritance and no detection of unlock by the wrong thread.",
            "Spinning on a single-core machine is pure waste: the lock holder cannot run while you spin.",
            "Mesa semantics (used by pthreads and Java): `signal` only makes the waiter ready, the state can change before it runs, so re-check in a `while` loop."
          ],
          qa: [
            ["Difference between a mutex and a semaphore?", "A **mutex** is a locking mechanism with **ownership**: the thread that locks it must unlock it, and it allows exactly one holder. A **semaphore** is a signalling mechanism: a counter that any thread can increment or decrement, allowing up to N holders and no ownership.\nUse a mutex to protect data; use a counting semaphore to limit access to a pool or to signal events between threads."],
            ["When would you use a spinlock instead of a mutex?", "When the critical section is **very short**, you are on a **multicore** machine, and the expected wait is less than the cost of sleeping and waking (a context switch). Also in kernel code that **cannot sleep**, like interrupt handlers. Never hold a spinlock across anything that can block."],
            ["Why must a condition variable wait be in a while loop?", "Because waking up does not guarantee the condition is true. With **Mesa semantics** another thread may grab the lock first and change the state, and implementations are allowed **spurious wakeups**. The `while` loop re-checks the condition after every wake-up."]
          ]
        },
        {
          id: "classic-problems", t: "Classic problems: producer-consumer, readers-writers, dining philosophers", level: "mid",
          tldr: "Three standard puzzles test whether you can combine locks and semaphores without races, deadlock or starvation.",
          points: [
            "**Producer-consumer (bounded buffer)**: semaphores `empty = N`, `full = 0`, `mutex = 1`. Producer: wait(empty), wait(mutex), add, signal(mutex), signal(full). Consumer is the mirror image.",
            "Order matters: if the producer takes `mutex` **before** `empty` and the buffer is full, it sleeps holding the mutex and the consumer can never get in. Deadlock.",
            "**Readers-writers**: many readers may read together, writers need exclusive access. The first variant favours readers (writers can starve); the second favours writers (readers can starve). Fair versions queue both.",
            "**Dining philosophers**: five philosophers, five forks, each needs both neighbours' forks. If all pick up the left fork at once, everyone waits forever (**circular wait**).",
            "Dining fixes: **resource ordering** (always pick the lower-numbered fork first), allow at most four at the table (a semaphore of 4), pick up both forks atomically, or an asymmetric rule (odd philosophers take left first, even take right first)."
          ],
          code: [
            {
              title: "Bounded buffer with semaphores",
              lang: "java",
              src: `import java.util.*;
import java.util.concurrent.Semaphore;

public class Main {
    static final int N = 5;                          // buffer slots
    static final int[] buf = new int[N];
    static int in = 0, out = 0;
    static final Semaphore empty = new Semaphore(N); // free slots
    static final Semaphore full = new Semaphore(0);  // filled slots
    static final Semaphore mutex = new Semaphore(1); // protects buf/in/out
    static long sum = 0;

    static void produce(int item) throws InterruptedException {
        empty.acquire();             // wait(empty)  - block if buffer is full
        mutex.acquire();             // wait(mutex)
        buf[in] = item; in = (in + 1) % N;
        mutex.release();             // signal(mutex)
        full.release();              // signal(full) - one more item to take
    }

    static int consume() throws InterruptedException {
        full.acquire();              // block if buffer is empty
        mutex.acquire();
        int item = buf[out]; out = (out + 1) % N;
        mutex.release();
        empty.release();             // one more free slot
        return item;
    }

    public static void main(String[] args) throws Exception {
        List<Thread> ts = new ArrayList<>();
        for (int p = 0; p < 2; p++) {
            final int base = p * 50;
            ts.add(new Thread(() -> {
                try { for (int i = 1; i <= 50; i++) produce(base + i); }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }));
        }
        for (int c = 0; c < 2; c++) {
            ts.add(new Thread(() -> {
                try {
                    for (int i = 0; i < 50; i++) {
                        int x = consume();
                        synchronized (Main.class) { sum += x; }
                    }
                } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            }));
        }
        for (Thread t : ts) t.start();
        for (Thread t : ts) t.join();
        System.out.println("consumed sum = " + sum + " (expected " + (100 * 101 / 2) + ")");
        System.out.println("free slots = " + empty.availablePermits() + ", items left = " + full.availablePermits());
    }
}`,
              out: `consumed sum = 5050 (expected 5050)
free slots = 5, items left = 0`
            },
            {
              title: "Dining philosophers without deadlock (resource ordering)",
              lang: "go",
              src: `package main

import (
	"fmt"
	"sync"
)

func main() {
	const n, meals = 5, 1000
	forks := make([]sync.Mutex, n)
	eaten := make([]int, n)
	var wg sync.WaitGroup

	for p := 0; p < n; p++ {
		wg.Add(1)
		go func(p int) {
			defer wg.Done()
			left, right := p, (p+1)%n
			// Resource ordering: always lock the lower-numbered fork first.
			// This breaks circular wait, so deadlock is impossible.
			first, second := left, right
			if second < first {
				first, second = second, first
			}
			for i := 0; i < meals; i++ {
				forks[first].Lock()
				forks[second].Lock()
				eaten[p]++
				forks[second].Unlock()
				forks[first].Unlock()
			}
		}(p)
	}
	wg.Wait()
	fmt.Println("meals per philosopher:", eaten)
}`,
              out: `meals per philosopher: [1000 1000 1000 1000 1000]`
            }
          ],
          tips: [
            "In real code use a ready-made bounded queue (`BlockingQueue`, Go buffered channel). Interviewers still want the semaphore version on a whiteboard.",
            "Resource ordering prevents deadlock but not necessarily starvation; a philosopher can still be unlucky. Fair locks or a waiter/arbiter help."
          ],
          qa: [
            ["Solve producer-consumer with semaphores.", "Use three semaphores: `empty` starts at N (free slots), `full` starts at 0 (filled slots), `mutex` starts at 1.\nProducer: `wait(empty); wait(mutex); put item; signal(mutex); signal(full)`.\nConsumer: `wait(full); wait(mutex); take item; signal(mutex); signal(empty)`.\n`empty` and `full` handle the counting and blocking; `mutex` protects the buffer indices. Always wait on the counting semaphore **before** the mutex."],
            ["What goes wrong if you swap `wait(empty)` and `wait(mutex)` in the producer?", "When the buffer is full the producer takes the mutex and then blocks on `empty` **while holding the mutex**. The consumer needs the mutex to remove an item and signal `empty`, so it blocks too. Both wait forever: a **deadlock**."],
            ["How do you prevent deadlock in the dining philosophers problem?", "Break **circular wait**. The simplest is **resource ordering**: number the forks and always pick up the lower-numbered one first, so the last philosopher reaches for fork 0 first and the cycle cannot form. Alternatives: allow only N−1 philosophers to sit at once, take both forks atomically under a lock, or use an asymmetric left/right rule."],
            ["Explain the readers-writers problem and its variants.", "Several readers can safely read shared data at once, but a writer needs exclusive access. In the **readers-preference** version a reader enters whenever no writer is writing, so a steady stream of readers starves writers. In the **writers-preference** version, once a writer is waiting new readers are held back, which can starve readers. Fair solutions serve requests in arrival order. Libraries expose this as a **read-write lock**."]
          ]
        },
        {
          id: "deadlock", t: "Deadlock: conditions, prevention, Banker's, detection, recovery", level: "adv",
          tldr: "Deadlock is a cycle of tasks each waiting for a resource held by the next; you prevent, avoid, or detect and recover.",
          points: [
            "**Coffman conditions**, all four must hold: **mutual exclusion** (resource is non-shareable), **hold and wait** (hold one, wait for another), **no preemption** (cannot take a resource away), **circular wait** (a cycle in the wait-for graph).",
            "**Resource-allocation graph**: edges from process to requested resource and from resource to holder. With single-instance resources, a **cycle means deadlock**; with multiple instances a cycle means only possible deadlock.",
            "**Prevention** breaks a condition by design: request all resources at once (no hold-and-wait), allow preemption, or use a **global lock order** (no circular wait, the most practical one).",
            "**Avoidance** checks each request at run time. **Banker's algorithm** grants a request only if the system stays in a **safe state**, one where some order lets every process finish. Needs each process's maximum demand in advance.",
            "**Detection** lets deadlocks happen, periodically looks for cycles (or runs a Banker-like detection algorithm), then **recovers**: kill processes, roll back to a checkpoint, or preempt resources. Databases do this and abort one transaction.",
            "**Ignore it** (ostrich algorithm): most general-purpose OSes do not prevent application deadlocks; developers avoid them."
          ],
          table: {
            title: "Deadlock handling strategies",
            head: ["Strategy", "Idea", "Cost", "Where used"],
            rows: [
              ["Prevention", "Make one Coffman condition impossible", "Lower resource utilisation, rigid rules", "Lock ordering in kernels and apps"],
              ["Avoidance", "Refuse requests that lead to an unsafe state", "Needs max demand up front, O(n²·m) per check", "Mostly textbooks, some embedded systems"],
              ["Detection + recovery", "Allow, find cycles, break them", "Detection overhead, lost work on abort", "Databases (abort a victim transaction)"],
              ["Ignore", "Assume it is rare; reboot or kill", "Occasional hangs", "General-purpose OSes for user locks"]
            ]
          },
          code: {
            title: "Banker's algorithm: safety check and requests",
            lang: "java",
            src: `import java.util.*;

public class Main {
    static int[][] max = {{7,5,3},{3,2,2},{9,0,2},{2,2,2},{4,3,3}};
    static int[][] alloc = {{0,1,0},{2,0,0},{3,0,2},{2,1,1},{0,0,2}};
    static int[] avail = {3,3,2};

    // Safety algorithm: returns a safe order, or null if the state is unsafe.
    static List<String> safeOrder(int[] avail, int[][] alloc) {
        int n = alloc.length, m = avail.length;
        int[] work = avail.clone();
        boolean[] done = new boolean[n];
        List<String> order = new ArrayList<>();
        boolean progress = true;
        while (progress) {
            progress = false;
            for (int i = 0; i < n; i++) {
                if (done[i]) continue;
                boolean fits = true;
                for (int j = 0; j < m; j++)
                    if (max[i][j] - alloc[i][j] > work[j]) { fits = false; break; }
                if (fits) {                       // pretend Pi finishes and returns everything
                    for (int j = 0; j < m; j++) work[j] += alloc[i][j];
                    done[i] = true; order.add("P" + i); progress = true;
                }
            }
        }
        return order.size() == n ? order : null;
    }

    // Resource-request algorithm: grant only if the resulting state is still safe.
    static String request(int p, int[] req) {
        for (int j = 0; j < req.length; j++) {
            if (req[j] > max[p][j] - alloc[p][j]) return "error: exceeds declared max";
            if (req[j] > avail[j]) return "wait: not enough available";
        }
        int[] a = avail.clone();
        int[][] al = Arrays.stream(alloc).map(int[]::clone).toArray(int[][]::new);
        for (int j = 0; j < req.length; j++) { a[j] -= req[j]; al[p][j] += req[j]; }
        List<String> order = safeOrder(a, al);
        if (order == null) return "deny: would be unsafe";
        avail = a; alloc = al;
        return "grant, safe order " + order;
    }

    public static void main(String[] args) {
        System.out.println("Initial safe order: " + safeOrder(avail, alloc));
        System.out.println("P1 asks [1,0,2] -> " + request(1, new int[]{1,0,2}));
        System.out.println("P4 asks [3,3,0] -> " + request(4, new int[]{3,3,0}));
        System.out.println("P0 asks [0,2,0] -> " + request(0, new int[]{0,2,0}));
        System.out.println("Available now: " + Arrays.toString(avail));
    }
}`,
            out: `Initial safe order: [P1, P3, P4, P0, P2]
P1 asks [1,0,2] -> grant, safe order [P1, P3, P4, P0, P2]
P4 asks [3,3,0] -> wait: not enough available
P0 asks [0,2,0] -> deny: would be unsafe
Available now: [2, 3, 0]`
          },
          tips: [
            "Compute **Need = Max − Allocation** first in exam questions. Here Need is P0 [7,4,3], P1 [1,2,2], P2 [6,0,0], P3 [0,1,1], P4 [4,3,1].",
            "An **unsafe** state is not yet a deadlock; it only means the OS can no longer guarantee that one will not happen.",
            "Use `tryLock` with a timeout to recover from potential deadlocks in application code, and always acquire locks in a documented order."
          ],
          qa: [
            ["What are the four necessary conditions for deadlock?", "The **Coffman conditions**: **mutual exclusion** (at least one resource cannot be shared), **hold and wait** (a process holds one resource while waiting for another), **no preemption** (resources are released only voluntarily), and **circular wait** (a cycle P1 → P2 → … → P1 of processes each waiting on the next). All four must hold at once; removing any one prevents deadlock."],
            ["Difference between deadlock prevention and deadlock avoidance?", "**Prevention** designs the system so one of the four conditions can never hold, for example a fixed lock order. It needs no run-time information but can waste resources.\n**Avoidance** allows all four conditions in principle but checks every request at run time and grants it only if the system stays in a **safe state** (Banker's algorithm). It needs each process's maximum demand in advance."],
            ["Explain Banker's algorithm.", "Each process declares its **maximum** need. The OS tracks **Available**, **Allocation** and **Need = Max − Allocation**. On a request it first checks the request is within Need and Available, then pretends to grant it and runs the **safety algorithm**: repeatedly find a process whose Need fits in Work, assume it finishes and add its Allocation back to Work. If every process can finish, the state is safe and the request is granted; otherwise the process waits."],
            ["How would you detect and recover from a deadlock?", "**Detect** by building a wait-for graph and looking for a cycle (single instances) or running a detection algorithm similar to Banker's safety check (multiple instances), either periodically or when CPU utilisation drops.\n**Recover** by aborting one or more processes (picking a cheap victim by priority, work done and resources held), or by **preempting** resources and rolling a process back to a checkpoint. Track how often a victim is chosen so it does not starve."],
            ["You see two services hang under load. How do you check for a deadlock?", "Take **thread dumps** (`jstack`, `kill -3`, or a Go goroutine dump via SIGQUIT) and look for threads **BLOCKED** waiting on a lock held by another blocked thread; the JVM even reports Java-level deadlocks. In a database, check the lock-wait views or the deadlock log. Then fix it by enforcing a single lock order, shrinking lock scope, or using timeouts."]
          ]
        },
        {
          id: "starvation-inversion", t: "Starvation, livelock & priority inversion", level: "adv",
          tldr: "Besides deadlock, tasks can wait forever because others are always chosen, keep reacting without progress, or be blocked by lower priorities.",
          points: [
            "**Starvation**: a task is ready but never gets the resource because others are always preferred (low priority, long jobs in SJF, writers in readers-preference locks). Fix with **aging** or fair (FIFO) queues.",
            "**Livelock**: tasks are not blocked but keep changing state in response to each other without progress, like two people stepping aside in a corridor in sync. Fix with randomised back-off.",
            "**Priority inversion**: a high-priority task H waits for a lock held by low-priority L, and a medium task M preempts L, so H effectively waits for M.",
            "**Priority inheritance**: L temporarily inherits H's priority while holding the lock, so M cannot preempt it. **Priority ceiling**: a lock carries the priority of its highest possible user, and the holder runs at that priority.",
            "Famous case: the **Mars Pathfinder** (1997) kept resetting due to priority inversion in VxWorks; it was fixed by enabling priority inheritance on the mutex remotely."
          ],
          table: {
            title: "Deadlock vs livelock vs starvation",
            head: ["", "Deadlock", "Livelock", "Starvation"],
            rows: [
              ["Tasks state", "Blocked, waiting", "Running, changing state", "Ready but never chosen"],
              ["Progress", "None for the involved tasks", "None", "Others progress, victim does not"],
              ["Cause", "Circular wait on resources", "Over-polite retry logic", "Unfair scheduling or lock policy"],
              ["Fix", "Lock ordering, avoidance, detection", "Random back-off, arbitration", "Aging, fair queues"]
            ]
          },
          tips: [
            "POSIX supports inheritance through `pthread_mutexattr_setprotocol(PTHREAD_PRIO_INHERIT)`. Linux real-time mutexes (rt_mutex) implement it in the kernel.",
            "Deadlock implies starvation of the involved tasks, but starvation does not imply deadlock."
          ],
          qa: [
            ["What is priority inversion and how is it solved?", "**Priority inversion** happens when a high-priority task waits for a lock held by a low-priority task, and a medium-priority task preempts the low one, so the high-priority task is delayed by unrelated medium work.\nSolutions: **priority inheritance** (the lock holder temporarily runs at the waiter's priority), **priority ceiling** (the holder runs at the highest priority of any task that may use the lock), or avoiding shared locks between priority levels."],
            ["Difference between deadlock and starvation?", "In **deadlock** a set of tasks wait for each other in a cycle and **none** can ever proceed. In **starvation** the system as a whole makes progress, but one task keeps being passed over. Deadlock needs circular wait; starvation comes from unfair policies and is fixed with aging or fair queues."],
            ["What is a livelock? Give an example.", "In a **livelock** tasks keep running and responding to each other but make no progress. Example: two threads each take lock A or B, see the other lock is busy, release theirs to be polite, and retry at exactly the same moment, forever. Random back-off or a fixed lock order breaks the symmetry."]
          ]
        }
      ]
    },
    {
      g: "Memory management",
      items: [
        {
          id: "memory-basics", t: "Address spaces, MMU, contiguous allocation & fragmentation", level: "basic",
          tldr: "Programs use logical addresses; the MMU maps them to physical memory, and the allocation scheme decides how memory fragments.",
          points: [
            "A **logical (virtual) address** is generated by the CPU for a program. A **physical address** is the real location in RAM. The **MMU** (memory management unit) translates one to the other on every access.",
            "Address binding can happen at compile time, load time or **execution time**. Execution-time binding, done by the MMU, lets the OS move processes around.",
            "Simplest MMU: **base (relocation) and limit registers**. Physical = base + logical, and any logical address ≥ limit traps. This gives protection between processes.",
            "**Contiguous allocation** gives each process one block. Placement strategies: **first fit** (fast), **best fit** (smallest hole that fits, leaves tiny holes), **worst fit** (largest hole).",
            "**External fragmentation**: enough total free memory exists but not in one contiguous piece. Fixed by **compaction** or by paging.",
            "**Internal fragmentation**: space wasted **inside** an allocated block, for example the unused end of the last page or a fixed partition larger than needed."
          ],
          table: {
            title: "Internal vs external fragmentation",
            head: ["", "Internal", "External"],
            rows: [
              ["Where is the waste?", "Inside allocated blocks", "Between allocated blocks"],
              ["Caused by", "Fixed-size units (pages, partitions, size classes)", "Variable-size allocation (contiguous, segmentation)"],
              ["Example", "13 KiB process in 4 KiB pages wastes 3 KiB", "3 free holes of 10 MiB cannot fit a 20 MiB process"],
              ["Fix", "Smaller units (but bigger tables)", "Compaction, paging, buddy allocators"]
            ]
          },
          tips: [
            "50-percent rule (first fit): for N allocated blocks, about 0.5N blocks are lost to fragmentation, so up to a third of memory may be unusable.",
            "Swapping moves a **whole process** to disk; paging moves **individual pages**. Modern OSes page."
          ],
          qa: [
            ["Difference between logical and physical address?", "A **logical address** is what the program and CPU see, relative to the process's own address space. A **physical address** is the actual RAM location. The **MMU** translates logical to physical at run time, which gives each process an isolated view of memory and lets the OS place it anywhere."],
            ["Difference between internal and external fragmentation?", "**Internal fragmentation** is wasted space inside an allocated unit because the unit is bigger than the request, typical with fixed-size pages or partitions. **External fragmentation** is free memory split into small non-contiguous holes so a large request fails even though the total free space is enough, typical with variable-size contiguous allocation. Paging removes external fragmentation at the price of a little internal fragmentation."],
            ["Compare first fit, best fit and worst fit.", "**First fit** takes the first hole big enough; it is fastest and in practice performs about as well as best fit. **Best fit** takes the smallest hole that fits, which saves big holes but leaves many tiny unusable ones and needs a full search (or sorted list). **Worst fit** takes the largest hole so the leftover is usable, but simulations show it is generally worse at keeping memory available."]
          ]
        },
        {
          id: "paging", t: "Paging, page tables, TLB & segmentation", level: "mid",
          tldr: "Paging maps fixed-size virtual pages to physical frames through page tables, and the TLB makes that fast.",
          points: [
            "Virtual memory is split into **pages**, physical memory into **frames** of the same size (usually 4 KiB). Any page can go in any frame, so there is **no external fragmentation**.",
            "An address splits into **page number** (index into the page table) and **offset** (position inside the page). With 4 KiB pages the low 12 bits are the offset.",
            "A **page table entry (PTE)** holds the frame number plus bits: **present/valid**, **read/write**, **user/supervisor**, **accessed (reference)**, **dirty**, and no-execute.",
            "A flat table for a 32-bit space with 4 KiB pages has 2^20 entries (4 MiB per process). **Multi-level page tables** only allocate the parts in use. x86-64 uses 4 levels for 48-bit addresses (5 levels for 57-bit with LA57).",
            "The **TLB** is a small, fast cache of recent translations. A hit avoids walking the page table; a miss costs several memory accesses. **Huge pages** (2 MiB, 1 GiB) cover more memory per TLB entry.",
            "**Segmentation** splits the address space into variable-size logical units (code, data, stack) with base and limit each. It matches the programmer's view but causes external fragmentation. x86-64 mostly disables it in favour of paging."
          ],
          table: {
            title: "Paging vs segmentation",
            head: ["", "Paging", "Segmentation"],
            rows: [
              ["Unit size", "Fixed (pages)", "Variable (segments)"],
              ["Visible to programmer?", "No", "Yes (code, data, stack)"],
              ["Fragmentation", "Internal only", "External"],
              ["Address", "Page number + offset", "Segment number + offset"],
              ["Table", "Page table (often multi-level)", "Segment table (base, limit)"],
              ["Sharing and protection", "Per page", "Per logical segment, more natural"]
            ]
          },
          code: {
            title: "Address translation math",
            lang: "py",
            src: `PAGE = 4096                      # 4 KiB pages -> 12 offset bits
OFFSET_BITS = PAGE.bit_length() - 1
page_table = {0: 5, 1: 9, 2: 1}  # virtual page number -> physical frame number

def translate(va):
    vpn, off = va >> OFFSET_BITS, va & (PAGE - 1)   # same as divmod(va, PAGE)
    if vpn not in page_table:
        return f"VA {va:#07x}: vpn={vpn} -> PAGE FAULT"
    pa = (page_table[vpn] << OFFSET_BITS) | off
    return f"VA {va:#07x}: vpn={vpn} off={off:#05x} -> frame {page_table[vpn]} PA {pa:#07x}"

for va in (0x0123, 0x1ABC, 0x2FFF, 0x3000):
    print(translate(va))

# x86-64 4-level paging: 48-bit VA = 9+9+9+9 index bits + 12 offset bits
va = 0x00007F1234567ABC
parts = [(va >> s) & 0x1FF for s in (39, 30, 21, 12)]
print("PML4/PDPT/PD/PT indices:", parts, "offset:", hex(va & 0xFFF))

# Single-level table size for 32-bit VA, 4 KiB pages, 4-byte entries
entries = 2 ** (32 - OFFSET_BITS)
print("32-bit flat table:", entries, "entries =", entries * 4 // 2**20, "MiB per process")

# Effective access time with a TLB (memory 100 ns, TLB 0 ns, 1 extra lookup on miss)
for hit in (0.80, 0.99):
    eat = hit * 100 + (1 - hit) * 200
    print(f"TLB hit {hit:.0%}: EAT = {eat:.0f} ns")`,
            out: `VA 0x00123: vpn=0 off=0x123 -> frame 5 PA 0x05123
VA 0x01abc: vpn=1 off=0xabc -> frame 9 PA 0x09abc
VA 0x02fff: vpn=2 off=0xfff -> frame 1 PA 0x01fff
VA 0x03000: vpn=3 -> PAGE FAULT
PML4/PDPT/PD/PT indices: [254, 72, 418, 359] offset: 0xabc
32-bit flat table: 1048576 entries = 4 MiB per process
TLB hit 80%: EAT = 120 ns
TLB hit 99%: EAT = 101 ns`
          },
          tips: [
            "Formula to remember: **offset bits = log2(page size)**, **number of pages = 2^(VA bits − offset bits)**, **table size = pages × PTE size**.",
            "EAT with TLB = hit × (TLB + mem) + miss × (TLB + levels × mem + mem). Questions vary in whether TLB time is counted; state your assumption.",
            "On a context switch the TLB either flushes or uses **ASID/PCID** tags so entries of different processes can coexist."
          ],
          qa: [
            ["How does paging translate a virtual address?", "The MMU splits the virtual address into a **page number** and an **offset**. It looks up the page number in the **TLB**; on a miss it walks the **page table** (pointed to by a register such as CR3) to find the frame number and caches it in the TLB. The physical address is **frame number × page size + offset**. If the PTE's present bit is 0, the CPU raises a **page fault**."],
            ["Why use multi-level page tables?", "A flat table needs an entry for every possible page, even unused ones: 4 MiB per process for 32-bit, and impossibly large for 64-bit. A **multi-level** (hierarchical) table only allocates lower-level tables for regions actually in use, so sparse address spaces are cheap. The cost is more memory accesses per TLB miss, which the TLB and page-walk caches hide."],
            ["What is a TLB and what happens on a TLB miss?", "The **Translation Lookaside Buffer** is a small associative cache in the CPU holding recent page-number to frame translations. On a hit, translation is nearly free. On a **miss**, the hardware page walker (on x86 and ARM) or the OS (on some RISC designs) walks the page table, loads the entry into the TLB and retries. A TLB miss is not a page fault; the page may still be in RAM."],
            ["Calculate: 32-bit addresses, 4 KiB pages, 4-byte PTEs. How big is a single-level page table?", "Offset = log2(4096) = **12 bits**, so the page number has 20 bits and there are **2^20 = 1,048,576 pages**. At 4 bytes each the table is **4 MiB per process**. That is why 32-bit x86 used a two-level table of 10 + 10 bits."]
          ],
          hood: {
            impl: "x86-64 four-level walk: CR3 points to the top table, each 9-bit slice of the address indexes one level.",
            diagram: `48-bit virtual address
┌─────────┬─────────┬─────────┬─────────┬──────────────┐
│ PML4 (9)│ PDPT (9)│  PD (9) │  PT (9) │ offset (12)  │
└────┬────┴────┬────┴────┬────┴────┬────┴──────┬───────┘
     │         │         │         │           │
CR3 ─┴─► PML4 ─┴─► PDPT ─┴─► PD ───┴─► PT ─► frame + offset
          ▲                                    = physical address
          │  TLB hit skips the whole walk
┌─────────┴──────────────────────────────────┐
│ TLB: (ASID, VPN) → frame, perms   ~1 cycle │
└────────────────────────────────────────────┘`,
            points: [
              "Each table is one 4 KiB page with 512 entries of 8 bytes, which is why each level uses 9 bits.",
              "If a PD entry has the page-size bit set, it maps a 2 MiB huge page directly and the PT level is skipped."
            ]
          }
        },
        {
          id: "virtual-memory", t: "Virtual memory: demand paging, page replacement & thrashing", level: "adv",
          tldr: "Only the pages a process touches are kept in RAM; on a page fault the OS loads the page and may evict another one.",
          points: [
            "**Virtual memory** lets a process use more address space than physical RAM and gives each process an isolated view. Pages live in RAM or on disk (swap or the file they map).",
            "**Demand paging**: a page is loaded only when first accessed. **Pure demand paging** starts a process with zero pages in memory.",
            "**Page fault** steps: trap to the kernel; check the address is valid (else `SIGSEGV`); find a free frame or evict one; read the page from disk; update the PTE; restart the instruction.",
            "**Minor fault**: the page is already in RAM (page cache, COW), only the mapping is missing. **Major fault**: disk I/O is needed, millions of times slower than a memory access.",
            "Replacement algorithms: **FIFO** (oldest), **Optimal/OPT** (page used farthest in future, a benchmark only), **LRU** (least recently used), **Clock/second chance** (LRU approximation using the reference bit), LFU/MFU.",
            "**Thrashing**: the total working sets exceed RAM, so processes fault constantly and the CPU sits idle waiting for disk. Fix by reducing the degree of multiprogramming, using the **working-set model** or **page-fault frequency** control, or adding RAM."
          ],
          table: {
            title: "Page replacement algorithms",
            head: ["Algorithm", "Evicts", "Belady's anomaly?", "Practical?"],
            rows: [
              ["FIFO", "Page loaded earliest", "Yes", "Simple, but evicts hot pages"],
              ["Optimal (OPT/MIN)", "Page used farthest in future", "No", "No (needs the future); a benchmark"],
              ["LRU", "Page unused for the longest time", "No (stack algorithm)", "Exact LRU is costly in hardware"],
              ["Clock / second chance", "First page with reference bit 0", "Can occur in theory", "Yes, basis of real OS designs"],
              ["LFU", "Least frequently used", "Can occur", "Rarely alone; old hot pages linger"]
            ]
          },
          code: {
            title: "Counting page faults: FIFO vs LRU vs Optimal, and Belady's anomaly",
            lang: "py",
            src: `from collections import OrderedDict, deque

def fifo(refs, frames):
    mem, q, faults = set(), deque(), 0
    for p in refs:
        if p in mem:
            continue
        faults += 1
        if len(mem) == frames:
            mem.discard(q.popleft())      # evict the oldest loaded page
        mem.add(p); q.append(p)
    return faults

def lru(refs, frames):
    mem, faults = OrderedDict(), 0
    for p in refs:
        if p in mem:
            mem.move_to_end(p)            # mark as most recently used
            continue
        faults += 1
        if len(mem) == frames:
            mem.popitem(last=False)       # evict least recently used
        mem[p] = True
    return faults

def optimal(refs, frames):
    mem, faults = [], 0
    for i, p in enumerate(refs):
        if p in mem:
            continue
        faults += 1
        if len(mem) == frames:
            future = refs[i + 1:]
            # evict the page used farthest in the future (or never again)
            victim = max(mem, key=lambda x: future.index(x) if x in future else len(future))
            mem.remove(victim)
        mem.append(p)
    return faults

refs = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1]
print("3 frames  FIFO:", fifo(refs, 3), " LRU:", lru(refs, 3), " OPT:", optimal(refs, 3))

belady = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
for f in (3, 4):
    print(f"Belady {f} frames  FIFO:", fifo(belady, f), " LRU:", lru(belady, f))`,
            out: `3 frames  FIFO: 15  LRU: 12  OPT: 9
Belady 3 frames  FIFO: 9  LRU: 10
Belady 4 frames  FIFO: 10  LRU: 8`
          },
          tips: [
            "**Belady's anomaly**: with FIFO, the string 1 2 3 4 1 2 5 1 2 3 4 5 gives 9 faults with 3 frames but 10 with 4. LRU and OPT are **stack algorithms**, so more frames never hurt them.",
            "Linux approximates LRU with active/inactive lists; since 6.1 it also offers **multi-gen LRU (MGLRU)**. Under extreme pressure the **OOM killer** picks a process to kill.",
            "Watch `vmstat` columns `si`/`so` (swap in/out) and major faults (`ps -o maj_flt`) to spot thrashing."
          ],
          qa: [
            ["What is virtual memory and why is it useful?", "**Virtual memory** gives each process its own large, contiguous address space that the OS maps onto physical RAM and disk. Benefits: **isolation** between processes, programs **larger than RAM**, only the needed pages loaded (faster start), easy **sharing** (shared libraries, COW after fork), and memory-mapped files."],
            ["What happens on a page fault?", "1. The MMU finds the PTE not present and traps to the kernel.\n2. The kernel checks the address is in a valid region with the right permissions; if not, the process gets `SIGSEGV`.\n3. It finds a free frame, evicting a victim if needed (writing it back first if dirty).\n4. It schedules disk I/O to read the page; the process blocks meanwhile.\n5. It updates the PTE to present and points it to the frame.\n6. It restarts the faulting instruction, which now succeeds."],
            ["What is Belady's anomaly?", "**Belady's anomaly** is when giving a process **more frames causes more page faults**. It happens with **FIFO**: for 1 2 3 4 1 2 5 1 2 3 4 5, 3 frames give 9 faults and 4 frames give 10. LRU and Optimal are **stack algorithms** (the pages kept with n frames are always a subset of those kept with n+1), so they cannot show it."],
            ["What is thrashing and how do you fix it?", "**Thrashing** is when processes spend more time paging than executing because their combined **working sets** do not fit in RAM. CPU utilisation drops, and a naive scheduler may add more processes, making it worse.\nFix by lowering the degree of multiprogramming (suspend or swap out processes), allocating frames by **working set** or **page-fault frequency**, using better locality in code, or adding memory."],
          ],
          hood: {
            impl: "A major page fault: trap, validate, get a frame, read from disk, fix the PTE, restart.",
            diagram: `  CPU: load [VA]          Kernel                           Disk
┌──────────────────┐   ┌────────────────────────────┐   ┌──────────┐
│ MMU: PTE.present │   │ 1 valid VMA? no → SIGSEGV  │   │ swap or  │
│      = 0         ├──►│ 2 free frame? else evict   │   │ file     │
│   page fault     │   │   (write back if dirty)    │   │          │
└──────────────────┘   │ 3 start read ──────────────┼──►│ page     │
          ▲            │   task sleeps; others run  │   │          │
          │            │ 4 I/O done ◄───────────────┼───┤          │
          │ restart    │ 5 PTE = frame, present=1   │   └──────────┘
          └────────────┤ 6 return from fault        │
                       └────────────────────────────┘`,
            points: [
              "The kernel's **VMA** list (Linux `vm_area_struct`) describes which address ranges are valid and what backs them: a file, swap or zero-filled anonymous memory.",
              "Reading a few neighbouring pages at once (**readahead** / prepaging) reduces later faults for sequential access."
            ]
          }
        }
      ]
    },
    {
      g: "Storage & I/O",
      items: [
        {
          id: "file-systems", t: "File systems: inodes, allocation methods & journaling", level: "mid",
          tldr: "A file system maps names to inodes and inodes to disk blocks, and journaling keeps that mapping consistent after a crash.",
          points: [
            "An **inode** stores a file's metadata: type, permissions, owner, size, timestamps, link count and pointers to data blocks. It does **not** store the file name.",
            "A **directory** is a special file mapping names to inode numbers. So a **hard link** is just another name for the same inode; a **symbolic link** is a separate file whose content is a path.",
            "Allocation methods: **contiguous** (fast, external fragmentation, hard to grow), **linked** (no fragmentation, slow random access; FAT keeps the links in a table), **indexed** (an index block lists all blocks; Unix inodes use direct + single/double/triple indirect pointers). ext4 uses **extents** (start block + length).",
            "Free space is tracked with **bitmaps**, free lists or extent trees.",
            "**Journaling**: before changing metadata, the file system writes the planned changes to a **journal**; after a crash it replays or discards incomplete transactions instead of running a full `fsck`. ext4's default is **ordered** mode (metadata journaled, data written before its metadata commits).",
            "**Copy-on-write** file systems (ZFS, Btrfs, APFS) never overwrite live blocks; they write new blocks and switch a pointer atomically, which also makes snapshots cheap."
          ],
          table: {
            title: "Hard link vs soft (symbolic) link",
            head: ["", "Hard link", "Symbolic link"],
            rows: [
              ["Points to", "The inode directly", "A path name"],
              ["Own inode?", "No, shares the target's inode", "Yes"],
              ["Across file systems?", "No", "Yes"],
              ["To directories?", "Not allowed for users", "Yes"],
              ["Target deleted", "Data stays until link count is 0", "Link dangles (broken)"]
            ]
          },
          code: {
            title: "Inodes and links in the shell",
            lang: "bash",
            src: `echo hello > a.txt
ln a.txt hard.txt          # hard link: same inode
ln -s a.txt soft.txt       # symlink: new inode containing "a.txt"
ls -li a.txt hard.txt soft.txt   # first column is the inode number
stat a.txt                 # shows Links: 2
rm a.txt
cat hard.txt               # still prints hello
cat soft.txt               # error: No such file or directory
df -i                      # inode usage: you can run out of inodes before space`
          },
          tips: [
            "Deleting an open file only removes the name. The space is freed when the link count is 0 **and** no process has it open. That is why `df` can show a full disk after you delete a big log a process still writes.",
            "Journaling protects file-system **consistency**, not your data's latest writes. Apps still need `fsync()` for durability."
          ],
          qa: [
            ["What is an inode?", "An **inode** is the on-disk structure describing a file: type, permissions, owner, size, timestamps, number of hard links and the pointers (or extents) to its data blocks. The file **name** lives in the directory entry, which maps the name to the inode number. That separation is what makes hard links possible."],
            ["Compare contiguous, linked and indexed allocation.", "**Contiguous**: each file occupies consecutive blocks. Sequential and random access are fast, but it suffers external fragmentation and files are hard to grow.\n**Linked**: each block points to the next. No external fragmentation, but random access must follow the chain and one bad pointer loses the rest. FAT stores the chain in a table.\n**Indexed**: an index block lists all block addresses, giving fast random access and no external fragmentation, at the cost of index overhead. Unix inodes use multi-level indexes; ext4 uses extents."],
            ["What is journaling and why is it needed?", "An operation like creating a file updates several structures (bitmap, inode, directory). A crash in the middle leaves them **inconsistent**. A **journaling** file system first writes the whole set of changes to a log and a commit record, then applies them. On reboot it replays committed transactions and ignores incomplete ones, so recovery takes seconds instead of a full disk scan."],
            ["Difference between a hard link and a soft link?", "A **hard link** is an extra directory entry pointing to the **same inode**, so both names are equal and the data lives until the last link is removed. It cannot cross file systems or point to directories. A **soft link** is a small file containing a **path**; it can point anywhere, including directories and other file systems, but breaks if the target is moved or deleted."]
          ],
          hood: {
            impl: "Classic Unix inode with 12 direct pointers and three levels of indirection (ext2/ext3 layout).",
            diagram: `directory "notes.txt" → inode #4711
┌──────────────────────────┐
│ mode, uid, size, times   │
│ links = 1                │
├──────────────────────────┤
│ direct[0..11] ───────────┼──► data blocks (first 48 KiB at 4 KiB)
│ single indirect ─────────┼──► [1024 ptrs] ──► data
│ double indirect ─────────┼──► [ptrs] ──► [ptrs] ──► data
│ triple indirect ─────────┼──► [ptrs] ──► [ptrs] ──► [ptrs] ──► data
└──────────────────────────┘`,
            points: [
              "With 4 KiB blocks and 4-byte pointers, one indirect block holds 1024 pointers, so the single indirect level adds 4 MiB and the double level adds 4 GiB.",
              "Small files need no extra lookups, which suits the common case. ext4 replaced this with **extent trees** to describe large contiguous runs in a few entries."
            ]
          }
        },
        {
          id: "disk-scheduling", t: "Disk scheduling: FCFS, SSTF, SCAN, C-SCAN, LOOK", level: "mid",
          tldr: "On spinning disks, seek time dominates, so the OS reorders requests to reduce head movement without starving anyone.",
          points: [
            "HDD access time = **seek time** (move the arm) + **rotational latency** (wait for the sector) + transfer time. Scheduling mainly reduces seek distance.",
            "**FCFS**: fair, no reordering, lots of back-and-forth movement.",
            "**SSTF** (shortest seek time first): serve the closest request. Much less movement but can **starve** far requests, like SJF.",
            "**SCAN (elevator)**: move in one direction to the end of the disk serving requests, then reverse. **LOOK** reverses at the last request instead of the edge.",
            "**C-SCAN**: serve in one direction only, then jump back to the start without serving. Gives more **uniform wait times**. **C-LOOK** jumps back only as far as the lowest request.",
            "SSDs have no seek, so heavy reordering is pointless. Linux block layer (blk-mq) offers `mq-deadline`, `bfq`, `kyber` and `none`; NVMe drives often use `none`."
          ],
          table: {
            title: "Disk scheduling summary",
            head: ["Algorithm", "Head movement", "Starvation?", "Wait-time variance"],
            rows: [
              ["FCFS", "High", "No", "Low but slow overall"],
              ["SSTF", "Low", "Yes (far requests)", "High"],
              ["SCAN / LOOK", "Low", "No", "Medium (ends wait longer)"],
              ["C-SCAN / C-LOOK", "Low to medium", "No", "Low (most uniform)"]
            ]
          },
          code: {
            title: "Total head movement: queue 98 183 37 122 14 124 65 67, head at 53",
            lang: "go",
            src: `package main

import (
	"fmt"
	"sort"
)

func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}

func total(start int, order []int) int {
	sum, pos := 0, start
	for _, c := range order {
		sum += abs(c - pos)
		pos = c
	}
	return sum
}

func sstf(start int, req []int) []int {
	left := append([]int(nil), req...)
	var order []int
	pos := start
	for len(left) > 0 {
		best := 0
		for i := range left {
			if abs(left[i]-pos) < abs(left[best]-pos) {
				best = i
			}
		}
		pos = left[best]
		order = append(order, pos)
		left = append(left[:best], left[best+1:]...)
	}
	return order
}

// split returns requests below and at-or-above the head, both sorted ascending.
func split(start int, req []int) (lo, hi []int) {
	s := append([]int(nil), req...)
	sort.Ints(s)
	for _, c := range s {
		if c < start {
			lo = append(lo, c)
		} else {
			hi = append(hi, c)
		}
	}
	return
}

func main() {
	req := []int{98, 183, 37, 122, 14, 124, 65, 67}
	start, maxCyl := 53, 199

	fmt.Println("FCFS  :", total(start, req))
	fmt.Println("SSTF  :", total(start, sstf(start, req)), sstf(start, req))

	lo, hi := split(start, req)
	// SCAN moving toward 0: serve lower requests descending, touch 0, then go up.
	var scan []int
	for i := len(lo) - 1; i >= 0; i-- {
		scan = append(scan, lo[i])
	}
	scan = append(append(scan, 0), hi...)
	fmt.Println("SCAN  :", total(start, scan), "(toward 0)")

	// C-SCAN moving up: serve upper requests, go to the end, jump to 0, continue up.
	cscan := append(append(append([]int(nil), hi...), maxCyl, 0), lo...)
	fmt.Println("C-SCAN:", total(start, cscan), "(jump counted)")
	// LOOK: like SCAN but turn at the last request instead of the disk edge.
	look := append(append([]int(nil), scan[:len(lo)]...), hi...)
	fmt.Println("LOOK  :", total(start, look), "(toward 0)")
}`,
            out: `FCFS  : 640
SSTF  : 236 [65 67 37 14 98 122 124 183]
SCAN  : 236 (toward 0)
C-SCAN: 382 (jump counted)
LOOK  : 208 (toward 0)`
          },
          tips: [
            "Textbooks differ on whether the C-SCAN return jump counts as head movement. Here it is counted (146 + 199 + 37 = 382); without it the answer is 183. State your convention.",
            "Always check the given direction of the head in SCAN questions; it changes the answer."
          ],
          qa: [
            ["Difference between SCAN and C-SCAN?", "**SCAN** moves the head across the disk serving requests in one direction, then reverses and serves requests on the way back, like an elevator. **C-SCAN** serves only in one direction; at the end it jumps back to the start without serving and sweeps again. C-SCAN gives more **uniform waiting times**, because in SCAN the cylinders near the middle get visited twice as often as those at the edges."],
            ["Why can SSTF cause starvation?", "SSTF always picks the request **closest to the head**. If new requests keep arriving near the current position, a request at the far edge can keep losing and wait indefinitely, the same problem as SJF with long jobs."],
            ["Does disk scheduling matter for SSDs?", "Much less. SSDs have **no moving head**, so access time hardly depends on position, and modern NVMe drives have deep internal queues and their own controllers. Linux typically uses the `none` or `mq-deadline` scheduler for them; the main goals become fairness, merging and latency control rather than seek reduction."]
          ]
        },
        {
          id: "io-caching", t: "I/O: polling, interrupts, DMA, buffering & caching", level: "basic",
          tldr: "The CPU can wait for devices by polling or interrupts, let DMA move the data, and smooth speed gaps with buffers and caches.",
          points: [
            "**Polling (programmed I/O)**: the CPU repeatedly checks a device status register. Wasteful for slow devices, but the lowest latency for very fast ones (NVMe and network busy-polling).",
            "**Interrupt-driven I/O**: the device raises an interrupt when ready, so the CPU does other work meanwhile. Too many interrupts (an **interrupt storm**) hurt, so NICs use coalescing or switch to polling (Linux NAPI).",
            "**DMA (direct memory access)**: the CPU programs a DMA controller with source, destination and length; the device copies the whole block to RAM itself and interrupts **once** at the end. Essential for disks and NICs. An **IOMMU** restricts what memory a device may touch.",
            "**Buffering** holds data in memory while moving between producer and consumer of different speeds or sizes: single, **double** (one fills while the other drains) and circular buffers.",
            "**Caching** keeps a copy of data in faster storage for reuse. Linux keeps file data in the **page cache**, so repeated reads hit RAM and writes are **write-back** (flushed later, or on `fsync`).",
            "**Spooling** queues output for a device that can serve one job at a time, like a printer."
          ],
          table: {
            title: "Polling vs interrupts vs DMA",
            head: ["", "Polling", "Interrupts", "DMA"],
            rows: [
              ["CPU involvement", "Busy checking", "Only on each event", "Setup and one completion interrupt"],
              ["Best for", "Very fast devices, short waits", "Slow or unpredictable devices", "Bulk transfers (disk, network)"],
              ["Weakness", "Wastes cycles while waiting", "Overhead per interrupt, storms", "Setup cost, cache coherence concerns"]
            ]
          },
          tips: [
            "Buffering vs caching: a **buffer** may hold the **only** copy of data in transit; a **cache** holds a **copy** of data that also lives elsewhere.",
            "`O_DIRECT` bypasses the page cache (databases do their own caching). `io_uring` on Linux submits and completes I/O through shared ring buffers to cut syscall overhead."
          ],
          qa: [
            ["Difference between polling and interrupts?", "With **polling** the CPU keeps asking the device whether it is ready, which wastes CPU time if the device is slow but reacts very fast if it is quick. With **interrupts** the device notifies the CPU when it is ready, so the CPU can do other work, but each interrupt has handling overhead. High-throughput drivers mix them: interrupt to wake up, then poll while traffic is heavy."],
            ["What is DMA and why is it useful?", "**Direct Memory Access** lets a device transfer a block of data straight between itself and RAM without the CPU copying each byte. The CPU only sets up the transfer and handles one interrupt when it finishes, so it is free for other work and large transfers are much faster."],
            ["Why might `write()` return before data is on disk, and how do you make it durable?", "By default `write()` copies data into the **page cache** and returns; the kernel flushes dirty pages later (**write-back caching**), which is fast but lost on a power cut. To make it durable call `fsync()` (or `fdatasync()`), open with `O_SYNC`, and also fsync the directory after creating or renaming a file."]
          ]
        }
      ]
    }
  ]
});
