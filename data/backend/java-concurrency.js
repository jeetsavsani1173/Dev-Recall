/* Dev Recall — Java Multithreading interview cheat sheet.
   Sources consulted: Oracle Java SE 21 API docs (java.lang.Thread, java.util.concurrent),
   the Java Language Specification ch. 17 (memory model), OpenJDK JEPs 444, 491, 505 and 525,
   Java Concurrency in Practice, and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. */
DR.register({
  id: "java-concurrency",
  module: "backend",
  title: "Java Multithreading",
  sub: "Threads, locks, the memory model, executors, CompletableFuture and virtual threads",
  lang: "java",
  intro: "Java backend interviews almost always include a concurrency round. Interviewers check that you can **explain why code is or is not thread-safe**: race conditions, `synchronized`, `volatile`, the memory model, locks and atomics. Then they move to the tools you use daily: executors, thread pool tuning, `CompletableFuture`, concurrent collections and virtual threads. Read the 15-minute revision first, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "A **process** has its own memory; its **threads** share the heap but each has its own stack and program counter. Threads are cheaper to create and switch, but shared memory needs synchronization.",
    "Create threads with `Thread` + `Runnable` (no result) or submit a `Callable` (returns a value, can throw checked exceptions) to an `ExecutorService`. Prefer executors over raw threads.",
    "`start()` creates a new thread that calls `run()`. Calling `run()` directly just runs it on the current thread. Starting a thread twice throws `IllegalThreadStateException`.",
    "6 states: `NEW`, `RUNNABLE`, `BLOCKED` (waiting for a monitor), `WAITING`, `TIMED_WAITING`, `TERMINATED`. `sleep` keeps locks; `wait` releases the monitor.",
    "Interruption is **cooperative**: `interrupt()` sets a flag, and blocking calls throw `InterruptedException` and clear it. Restore it with `Thread.currentThread().interrupt()` if you can't handle it.",
    "A **race condition** is when the result depends on thread timing. `count++` is read-modify-write, so it is not atomic.",
    "`synchronized` gives **mutual exclusion + visibility**. It is reentrant and locks on `this`, the `Class` object (static) or a given object.",
    "`volatile` gives **visibility and ordering** but not atomicity. Good for flags and safe publication, not for counters.",
    "**Happens-before**: unlock → later lock of the same monitor, volatile write → later read, `start()` → thread body, thread body → `join()` return.",
    "Atomics (`AtomicInteger`, `LongAdder`) use **CAS** (compare-and-swap) in a retry loop, so they need no lock. `LongAdder` wins under heavy write contention.",
    "`ReentrantLock` adds `tryLock`, timeouts, interruptible locking, fairness and multiple `Condition`s. Always `unlock()` in `finally`.",
    "Deadlock needs 4 conditions (mutual exclusion, hold-and-wait, no preemption, circular wait). Break one, usually by **global lock ordering** or `tryLock` with timeout.",
    "`ThreadPoolExecutor` order: core threads → queue → extra threads up to max → **rejection policy** (default `AbortPolicy`). An unbounded queue means max size is never used.",
    "`CompletableFuture`: `thenApply` maps, `thenCompose` flattens, `thenCombine` joins two, `allOf` waits for many; handle errors with `exceptionally` / `handle`.",
    "`ConcurrentHashMap` (Java 8+): CAS for empty bins, `synchronized` on the bin head otherwise, bins turn into trees at 8 entries. No `null` keys or values.",
    "**Virtual threads** (final in Java 21) are cheap JVM-managed threads for blocking I/O. Don't pool them. In 21–23, `synchronized` blocking pins them to the carrier; JDK 24 fixed that. Structured concurrency is still a **preview** API."
  ],
  groups: [
    {
      g: "Thread basics",
      items: [
        {
          id: "process-vs-thread", t: "Process vs thread, concurrency vs parallelism", level: "basic",
          tldr: "A process is an isolated program with its own memory. Threads are paths of execution inside a process that share its heap.",
          points: [
            "A **process** has its own address space, file handles and at least one thread. Processes talk through IPC (pipes, sockets, files).",
            "A **thread** shares the heap, static fields and open resources of its process. Each thread has its own **stack**, program counter and local variables.",
            "Thread creation and context switching are cheaper than for processes, but one crashing thread (e.g. `OutOfMemoryError`) can affect the whole JVM.",
            "**Concurrency** means several tasks make progress in overlapping time (possibly on one core). **Parallelism** means they actually run at the same instant on several cores.",
            "Every Java platform thread maps 1:1 to an OS thread. A JVM process starts with `main` plus JVM threads (GC, JIT compiler, finalizer/reference handler)."
          ],
          table: {
            title: "Process vs thread",
            head: ["Aspect", "Process", "Thread"],
            rows: [
              ["Memory", "Own address space", "Shares heap with sibling threads; own stack"],
              ["Creation cost", "High (new address space)", "Lower (~1 MB stack reserved per platform thread by default on 64-bit)"],
              ["Communication", "IPC: sockets, pipes, shared files", "Shared objects in the heap"],
              ["Failure isolation", "Crash stays in that process", "Can corrupt shared state or kill the JVM"],
              ["Context switch", "Expensive (TLB/page tables)", "Cheaper (same address space)"]
            ]
          },
          tips: [
            "Thread stack size is configurable with `-Xss`. Running out of native threads gives `OutOfMemoryError: unable to create native thread`.",
            "Shared mutable state is the root of every concurrency bug. Local variables are thread-confined, so they are always safe."
          ],
          qa: [
            ["What is the difference between a process and a thread?", "A **process** is a running program with its own memory space. A **thread** is a unit of execution inside a process. Threads of the same process share the heap and resources, but each has its own stack and program counter.\nSo threads are cheaper to create and communicate through shared objects, while processes are isolated and communicate through IPC."],
            ["Concurrency vs parallelism?", "**Concurrency** is about structure: many tasks are in progress at once and their steps interleave, even on one core. **Parallelism** is about execution: tasks literally run at the same time on multiple cores. A web server handling 1,000 connections on 4 cores is concurrent and partly parallel."],
            ["Which memory areas are shared between threads?", "The **heap** (all objects and arrays) and the method area / metaspace (class data, static fields) are shared. Each thread has its own **JVM stack** (frames with local variables and operand stacks), its own program counter and native stack. That is why local primitives and references are thread-safe, but the objects they point to may not be."]
          ]
        },
        {
          id: "creating-threads", t: "Creating threads: Thread, Runnable, Callable", level: "basic",
          tldr: "Pass a `Runnable` (no result) to a `Thread`, or submit a `Callable` (returns a value) to an executor and get a `Future`.",
          points: [
            "Extend `Thread` and override `run()`: simple, but you use up your single inheritance and mix the task with the runner.",
            "Implement `Runnable` (usually a lambda) and pass it to `new Thread(r)`: separates **what to run** from **how it runs**. Preferred.",
            "`Callable<V>` has `V call() throws Exception`, so it can return a value and throw checked exceptions. It runs through an `ExecutorService` and returns a `Future<V>`.",
            "Java 21 adds builders: `Thread.ofPlatform().name(\"x\").start(r)` and `Thread.ofVirtual().start(r)`, plus `Thread.startVirtualThread(r)`.",
            "In real code use an **ExecutorService** instead of creating threads by hand: it reuses threads, bounds concurrency and handles results."
          ],
          table: {
            title: "Runnable vs Callable",
            head: ["", "Runnable", "Callable<V>"],
            rows: [
              ["Method", "`void run()`", "`V call() throws Exception`"],
              ["Returns a value", "No", "Yes, via `Future<V>`"],
              ["Checked exceptions", "Must catch inside", "Can throw; wrapped in `ExecutionException`"],
              ["Run by", "`Thread`, `execute()`, `submit()`", "`submit()`, `invokeAll()`, `invokeAny()`"],
              ["Since", "Java 1.0", "Java 5"]
            ]
          },
          code: {
            src: `import java.util.concurrent.*;

public class Main {
    static class Worker extends Thread {
        Worker() { super("worker-1"); }
        @Override public void run() {
            System.out.println("Thread subclass on " + getName());
        }
    }

    public static void main(String[] args) throws Exception {
        Thread t1 = new Worker();
        t1.start();
        t1.join();

        Runnable task = () -> System.out.println("Runnable on " + Thread.currentThread().getName());
        Thread t2 = new Thread(task, "worker-2");
        t2.start();
        t2.join();

        Callable<Integer> answer = () -> 20 + 22;
        try (ExecutorService pool = Executors.newSingleThreadExecutor()) {  // AutoCloseable since 19
            Future<Integer> f = pool.submit(answer);
            System.out.println("Callable result " + f.get());
        }

        Thread t3 = Thread.ofPlatform().name("built").start(task);         // Java 21 builder
        t3.join();
    }
}`,
            out: `Thread subclass on worker-1
Runnable on worker-2
Callable result 42
Runnable on built`
          },
          tips: [
            "An exception thrown inside `run()` kills only that thread and goes to its `UncaughtExceptionHandler`. With `submit()`, it is stored in the `Future` and is **silently lost** if nobody calls `get()`.",
            "Always name your threads (or use a `ThreadFactory`). Thread dumps full of `pool-3-thread-7` are hard to debug."
          ],
          qa: [
            ["What are the ways to create a thread in Java?", "Extend `Thread` and override `run()`, pass a **`Runnable`** to a `Thread` constructor, submit a `Runnable` or **`Callable`** to an `ExecutorService`, or (Java 21) use the `Thread.ofPlatform()` / `Thread.ofVirtual()` builders. Under the hood there is only one kind of thread object; the options differ in how you supply the task."],
            ["Runnable vs Callable?", "`Runnable.run()` returns nothing and cannot throw checked exceptions. `Callable.call()` **returns a value** and can throw `Exception`. You get the value or the exception (wrapped in `ExecutionException`) from the `Future` returned by `submit()`."],
            ["Why is implementing Runnable preferred to extending Thread?", "It keeps the **task separate from the execution mechanism**, so the same task can run on a thread, a pool or a virtual thread. It also leaves your class free to extend something else, and you are not inheriting dozens of `Thread` methods you don't need."]
          ]
        },
        {
          id: "lifecycle", t: "Lifecycle, start vs run, join / sleep / yield", level: "basic",
          tldr: "A thread goes NEW → RUNNABLE → (BLOCKED / WAITING / TIMED_WAITING) → TERMINATED, and `start()` is the only way to leave NEW.",
          points: [
            "`Thread.State` has 6 values. `RUNNABLE` covers both running and ready-to-run; Java does not separate them (and a thread blocked in socket I/O also shows as RUNNABLE).",
            "`BLOCKED` = waiting to enter a `synchronized` block. `WAITING` = `wait()`, `join()`, `LockSupport.park()` with no timeout. `TIMED_WAITING` = the same with a timeout, or `sleep`.",
            "`start()` asks the JVM to create a new thread, which then calls `run()`. Calling `run()` yourself is a normal method call on the **current** thread.",
            "`join()` waits for another thread to finish, and everything it did becomes visible to you. `join(ms)` waits at most that long.",
            "`sleep(ms)` pauses the current thread and **keeps any locks** it holds. `yield()` is just a hint to the scheduler and is rarely useful."
          ],
          table: {
            title: "sleep vs wait vs join vs yield",
            head: ["Method", "Called on", "Releases monitor?", "Wakes up when"],
            rows: [
              ["`Thread.sleep(ms)`", "Current thread (static)", "No", "Time passes or interrupted"],
              ["`obj.wait()`", "A monitor you hold", "Yes", "`notify`/`notifyAll`, interrupt, timeout or spurious wake-up"],
              ["`t.join()`", "Another thread", "No (it uses `wait` on `t` internally)", "`t` terminates or interrupted"],
              ["`Thread.yield()`", "Current thread (static)", "No", "Immediately eligible again; a hint only"]
            ]
          },
          code: [
            {
              title: "Observing every state",
              src: `public class Main {
    static void await(Thread t, Thread.State s) throws InterruptedException {
        while (t.getState() != s) Thread.sleep(1);
    }

    public static void main(String[] args) throws Exception {
        Object lock = new Object();
        Thread sleeper = new Thread(() -> {
            try { Thread.sleep(300); } catch (InterruptedException ignored) { }
        });
        System.out.println("1 " + sleeper.getState());
        sleeper.start();
        System.out.println("2 " + Thread.currentThread().getState());
        await(sleeper, Thread.State.TIMED_WAITING);
        System.out.println("3 " + sleeper.getState());

        Thread waiter = new Thread(() -> {
            synchronized (lock) {
                try { lock.wait(); } catch (InterruptedException ignored) { }
            }
        });
        waiter.start();
        await(waiter, Thread.State.WAITING);
        System.out.println("4 " + waiter.getState());

        Thread blocked;
        synchronized (lock) {
            blocked = new Thread(() -> { synchronized (lock) { } });
            blocked.start();
            await(blocked, Thread.State.BLOCKED);
            System.out.println("5 " + blocked.getState());
            lock.notifyAll();
        }
        waiter.join(); blocked.join(); sleeper.join();
        System.out.println("6 " + sleeper.getState());
    }
}`,
              out: `1 NEW
2 RUNNABLE
3 TIMED_WAITING
4 WAITING
5 BLOCKED
6 TERMINATED`
            },
            {
              title: "start() vs run()",
              src: `public class Main {
    public static void main(String[] args) throws Exception {
        Runnable r = () -> System.out.println("running in " + Thread.currentThread().getName());
        Thread t = new Thread(r, "worker");
        t.run();                 // plain call: runs on main
        t.start();               // new thread
        t.join();
        try {
            t.start();           // a thread can start only once
        } catch (IllegalThreadStateException e) {
            System.out.println("second start: " + e.getClass().getSimpleName());
        }
    }
}`,
              out: `running in main
running in worker
second start: IllegalThreadStateException`
            }
          ],
          tips: [
            "There is no RUNNING state in `Thread.State`. Saying 'Running' in an interview is fine for the OS view, but name the 6 Java states if asked precisely.",
            "Don't use `sleep` to wait for another thread's result. Use `join`, a `Future`, a latch or a queue."
          ],
          qa: [
            ["What are the thread states in Java?", "`NEW` (created, not started), `RUNNABLE` (running or ready), `BLOCKED` (waiting for a monitor lock), `WAITING` (waiting indefinitely: `wait`, `join`, `park`), `TIMED_WAITING` (same with timeout, or `sleep`) and `TERMINATED` (run finished). A thread cannot go back to NEW."],
            ["What happens if you call `run()` instead of `start()`?", "`run()` executes as a **normal method call on the current thread**, so no new thread is created and nothing runs concurrently. `start()` creates the native thread, moves the state to RUNNABLE and that new thread calls `run()`."],
            ["Difference between `sleep()` and `wait()`?", "`sleep` is a static `Thread` method; it pauses the current thread and **keeps its locks**. `wait` is an `Object` method; you must hold that object's monitor, and it **releases the monitor** until notified. `wait` is for coordination between threads; `sleep` is just a delay."]
          ]
        },
        {
          id: "interrupts-daemon", t: "Interrupts, stopping threads & daemon threads", level: "mid",
          tldr: "You stop a thread by asking it politely with `interrupt()`; daemon threads don't keep the JVM alive.",
          points: [
            "`t.interrupt()` sets the thread's **interrupt flag**. It does not stop anything by itself; the thread must check and react.",
            "Blocking methods (`sleep`, `wait`, `join`, `BlockingQueue.take`, `Future.get`) throw `InterruptedException` and **clear the flag**.",
            "`isInterrupted()` reads the flag. The static `Thread.interrupted()` reads **and clears** the current thread's flag.",
            "If you catch `InterruptedException` and can't rethrow it, call `Thread.currentThread().interrupt()` so callers still see the request. Never swallow it.",
            "`Thread.stop()` is deprecated and unsafe (it could leave objects half-updated); since Java 20 it just throws `UnsupportedOperationException`.",
            "**Daemon** threads (`setDaemon(true)` before `start()`) are background helpers. The JVM exits when only daemon threads remain, without running their `finally` blocks."
          ],
          code: {
            src: `public class Main {
    public static void main(String[] args) throws Exception {
        Thread sleeper = new Thread(() -> {
            try {
                Thread.sleep(10_000);
            } catch (InterruptedException e) {
                System.out.println("woken early, flag = " + Thread.currentThread().isInterrupted());
                Thread.currentThread().interrupt();           // restore the flag
                System.out.println("restored, flag = " + Thread.currentThread().isInterrupted());
            }
        });
        sleeper.start();
        sleeper.interrupt();
        sleeper.join();

        Thread spinner = new Thread(() -> {
            long spins = 0;
            while (!Thread.currentThread().isInterrupted()) spins++;   // CPU-bound: poll the flag
            System.out.println("spinner stopped cleanly");
        });
        spinner.start();
        Thread.sleep(20);
        spinner.interrupt();
        spinner.join();

        Thread.currentThread().interrupt();
        System.out.println(Thread.interrupted() + " then " + Thread.interrupted());  // clears

        Thread helper = new Thread(() -> { });
        helper.setDaemon(true);
        System.out.println("helper daemon=" + helper.isDaemon()
                + ", main daemon=" + Thread.currentThread().isDaemon());
    }
}`,
            out: `woken early, flag = false
restored, flag = true
spinner stopped cleanly
true then false
helper daemon=true, main daemon=false`
          },
          tips: [
            "A thread blocked on classic `java.io` socket reads or on `synchronized` entry does **not** respond to interrupts. Close the socket, or use NIO channels / `lockInterruptibly()`.",
            "Executors use interrupts too: `shutdownNow()` and `future.cancel(true)` interrupt running tasks. Tasks that ignore interrupts can't be cancelled.",
            "Calling `setDaemon` after `start()` throws `IllegalThreadStateException`. A new thread inherits daemon status from the thread that created it."
          ],
          qa: [
            ["How do you stop a thread in Java?", "Cooperatively. Call **`interrupt()`** (or set a `volatile` flag), and write the task so it checks `isInterrupted()` in loops and exits when `InterruptedException` is thrown. With executors use `future.cancel(true)` or `shutdownNow()`, which interrupt for you. `Thread.stop()` is deprecated because it kills a thread mid-update and releases all its locks."],
            ["What should you do when you catch `InterruptedException`?", "Either **propagate it** (declare `throws InterruptedException`) or, if you can't (e.g. inside `Runnable.run`), **restore the flag** with `Thread.currentThread().interrupt()` and exit soon. An empty catch block hides the cancellation request from everyone above you."],
            ["`isInterrupted()` vs `Thread.interrupted()`?", "`isInterrupted()` is an instance method that only **reads** the flag. `Thread.interrupted()` is static, works on the current thread, and **reads and clears** the flag. Using the static one by mistake in a loop condition can eat the interrupt."],
            ["What is a daemon thread? Give examples.", "A **daemon thread** is a low-priority background thread that does not stop the JVM from exiting. When the last non-daemon thread ends, the JVM shuts down and daemon threads are abandoned, even mid-`finally`. GC and JIT threads are daemons; you might use one for a cache-cleanup timer. Never use one for work that must complete, like writing a file."]
          ]
        }
      ]
    },
    {
      g: "Synchronization & the memory model",
      items: [
        {
          id: "race-synchronized", t: "Race conditions & synchronized", level: "basic",
          tldr: "When threads share mutable state without coordination, updates get lost; `synchronized` makes a block atomic and its writes visible.",
          points: [
            "A **race condition** is a bug where the result depends on the timing of threads. Classic forms: **read-modify-write** (`count++`) and **check-then-act** (`if (!map.containsKey(k)) map.put(k, v)`).",
            "A **critical section** is code that touches shared state and must not run in two threads at once.",
            "Every object has an intrinsic lock (**monitor**). `synchronized` methods lock `this`; `static synchronized` methods lock the `Class` object; `synchronized (obj)` blocks lock `obj`.",
            "Entering a monitor gives **mutual exclusion**; exiting it **flushes writes** so the next thread that locks the same monitor sees them.",
            "Monitors are **reentrant**: a thread that holds a lock can enter other code synchronized on the same lock without deadlocking itself.",
            "Prefer small synchronized blocks on a `private final` lock object over synchronizing whole methods on `this` (outside code could lock your `this`)."
          ],
          table: {
            title: "What a synchronized form locks",
            head: ["Form", "Lock object", "Typical use"],
            rows: [
              ["`synchronized void m()`", "`this`", "Simple thread-safe class"],
              ["`static synchronized void m()`", "`MyClass.class`", "Guarding static state"],
              ["`synchronized (lock) { … }`", "`lock`", "Narrow critical section, private lock"],
              ["Instance + static methods mixed", "Two **different** locks", "A common bug: they don't exclude each other"]
            ]
          },
          code: {
            src: `public class Main {
    static class Counter {
        private int value;
        synchronized void inc() { value++; }                 // locks this
        synchronized int get() { return value; }
        synchronized void incTwice() { inc(); inc(); }       // reentrant: same thread re-enters
    }

    static class Stats {
        private final Object lock = new Object();            // private lock object
        private long hits;
        void hit() { synchronized (lock) { hits++; } }
        long hits() { synchronized (lock) { return hits; } }
    }

    public static void main(String[] args) throws Exception {
        Counter c = new Counter();
        Stats s = new Stats();
        Runnable work = () -> {
            for (int i = 0; i < 100_000; i++) { c.inc(); s.hit(); }
        };
        Thread a = new Thread(work), b = new Thread(work);
        a.start(); b.start();
        a.join(); b.join();
        System.out.println(c.get() + " " + s.hits());       // never loses an update

        c.incTwice();
        System.out.println(c.get() + " holdsLock=" + Thread.holdsLock(c));
    }
}`,
            out: `200000 200000
200002 holdsLock=false`
          },
          tips: [
            "Without `synchronized`, the same program usually prints less than 200000, a different number each run. That is the race.",
            "Reads must be synchronized too. A synchronized setter with an unsynchronized getter can still return stale values.",
            "Never synchronize on a `String` literal, a boxed `Integer` or anything public. They may be shared with unrelated code."
          ],
          qa: [
            ["What is a race condition? Give an example.", "A **race condition** happens when the correctness of a result depends on how threads interleave. `count++` is three steps (read, add, write); two threads can both read 5 and both write 6, losing one increment. Check-then-act (`if (!exists) create()`) is another classic form."],
            ["Synchronized method vs synchronized block?", "A **synchronized method** locks `this` (or the `Class` for static methods) for the whole method. A **synchronized block** locks an object you choose for just the lines inside. Blocks let you keep the critical section small and use a private lock, which improves throughput and prevents outside code from interfering with your lock."],
            ["What is reentrancy and why does it matter?", "A **reentrant** lock can be acquired again by the thread that already holds it; the JVM keeps a hold count. Without it, a synchronized method calling another synchronized method on the same object, or a subclass calling `super.m()`, would deadlock on itself."],
            ["Can two threads run a static synchronized method and an instance synchronized method of the same class at the same time?", "**Yes**. The static one locks `MyClass.class` and the instance one locks `this`. They are different monitors, so they don't exclude each other. If both touch the same static field, that is a race."]
          ],
          hood: {
            impl: "HotSpot stores lock state in the object header's **mark word**; a contended lock is inflated to an `ObjectMonitor` with an entry list and a wait set.",
            diagram: `                ┌──────────── ObjectMonitor ─────────────┐
 threads trying │  Entry set (BLOCKED)       Owner       │
 synchronized ─►│  [T2] [T3]  ── acquire ──►  T1         │
                │                            │  ▲        │
                │                     wait() │  │ notify │
                │                            ▼  │ + re-  │
                │  Wait set (WAITING)   [T4] [T5] acquire│
                └────────────────────────────────────────┘
 Monitor exit = release + flush writes; next owner sees them.`,
            points: [
              "Uncontended locks use a cheap CAS on the mark word (lightweight / stack locking). Biased locking was disabled in JDK 15 and later removed.",
              "`synchronized` compiles to `monitorenter` / `monitorexit` bytecodes for blocks, and to the `ACC_SYNCHRONIZED` flag for methods. The compiler adds an exception path so the lock is always released.",
              "A thread leaving `wait()` goes back to competing for the monitor, which is why it must recheck its condition."
            ]
          }
        },
        {
          id: "wait-notify", t: "wait / notify / notifyAll", level: "mid",
          tldr: "`wait()` releases the monitor and sleeps until another thread calls `notify`/`notifyAll` on the same object; always wait in a `while` loop.",
          points: [
            "`wait`, `notify` and `notifyAll` are `Object` methods. You must hold that object's monitor, or you get `IllegalMonitorStateException`.",
            "`wait()` atomically **releases the lock** and suspends the thread. When woken, it must **re-acquire** the lock before returning.",
            "Always use `while (!condition) wait();`, never `if`. Threads can wake up **spuriously**, or another thread may have changed the state first.",
            "`notify()` wakes one arbitrary waiter; `notifyAll()` wakes all. Prefer `notifyAll` when waiters wait for different conditions, otherwise you can wake the wrong one and stall.",
            "In new code, prefer higher-level tools: `BlockingQueue`, `CountDownLatch`, or `Lock` + `Condition`."
          ],
          code: {
            src: `public class Main {
    static class Mailbox {                    // one-slot buffer
        private Integer item;

        synchronized void put(int v) throws InterruptedException {
            while (item != null) wait();      // full: wait for the consumer
            item = v;
            notifyAll();
        }

        synchronized int take() throws InterruptedException {
            while (item == null) wait();      // empty: wait for the producer
            int v = item;
            item = null;
            notifyAll();
            return v;
        }
    }

    public static void main(String[] args) throws Exception {
        Mailbox box = new Mailbox();
        Thread producer = new Thread(() -> {
            try {
                for (int i = 1; i <= 4; i++) box.put(i * 10);
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        producer.start();
        for (int i = 0; i < 4; i++) System.out.println("took " + box.take());
        producer.join();

        try { box.notify(); }                 // not holding the monitor
        catch (IllegalMonitorStateException e) { System.out.println("notify without lock fails"); }
    }
}`,
            out: `took 10
took 20
took 30
took 40
notify without lock fails`
          },
          tips: [
            "A notification sent when nobody is waiting is lost. That is why the waiter checks a shared **condition variable** instead of relying on the signal itself.",
            "Calling `wait` on one object while holding another object's lock keeps the other lock held, which easily causes deadlocks."
          ],
          qa: [
            ["Why must `wait()` be called inside a synchronized block?", "Because `wait` has to **release the monitor atomically** with going to sleep, and the condition check before it must be protected. Without the lock, a notify could happen between your check and your `wait`, and you would sleep forever (a lost wake-up). The JVM enforces it with `IllegalMonitorStateException`."],
            ["Why call `wait()` in a loop instead of an `if`?", "Because waking up does not guarantee the condition is true. **Spurious wake-ups** are allowed, `notifyAll` wakes threads waiting for other conditions, and another thread may grab the lock and change the state before you re-acquire it. The `while` re-checks after every wake-up."],
            ["`notify()` vs `notifyAll()`?", "`notify` wakes **one** waiting thread, chosen arbitrarily. `notifyAll` wakes **all** of them, and they compete for the lock. `notify` is only safe when all waiters wait for the same condition and any one of them can make progress. Otherwise `notifyAll` is the safe default."]
          ]
        },
        {
          id: "volatile", t: "volatile & visibility", level: "mid",
          tldr: "`volatile` makes every write immediately visible to other threads and prevents reordering around it, but it does not make compound actions atomic.",
          points: [
            "Without synchronization, a thread may **never see** another thread's write: values can sit in CPU caches or registers, and the JIT may hoist a read out of a loop.",
            "A `volatile` read always sees the latest `volatile` write to that field, and the compiler and CPU can't reorder normal accesses across it in the unsafe direction.",
            "`volatile` does **not** give atomicity: `volatileCount++` is still a race. Use `AtomicInteger` or a lock.",
            "Good uses: stop/status flags, **safe publication** of an immutable object, and the instance field in double-checked locking.",
            "Writes to `long` and `double` that are not `volatile` may be split into two 32-bit halves (word tearing) on some JVMs; `volatile` makes them atomic."
          ],
          table: {
            title: "volatile vs synchronized vs Atomic*",
            head: ["Guarantee", "volatile", "synchronized", "AtomicInteger"],
            rows: [
              ["Visibility", "Yes", "Yes", "Yes"],
              ["Ordering", "Yes", "Yes", "Yes"],
              ["Atomic `x++`", "No", "Yes", "Yes (`incrementAndGet`)"],
              ["Blocks threads", "Never", "Yes", "Never (CAS retry)"],
              ["Protects several fields together", "No", "Yes", "No (one variable)"]
            ]
          },
          code: {
            src: `public class Main {
    static volatile boolean running = true;   // remove volatile and the loop may never end

    public static void main(String[] args) throws Exception {
        Thread worker = new Thread(() -> {
            long spins = 0;
            while (running) spins++;
            System.out.println("worker saw running=false");
        });
        worker.start();
        Thread.sleep(50);
        running = false;                      // volatile write is visible to the worker
        worker.join();
        System.out.println("main done");
    }
}`,
            out: `worker saw running=false
main done`
          },
          tips: [
            "Making an array reference `volatile` does not make its **elements** volatile. Use `AtomicIntegerArray` or `AtomicReferenceArray`.",
            "Double-checked locking without `volatile` is broken: another thread can see a non-null reference to an object whose constructor writes are not yet visible."
          ],
          qa: [
            ["What does `volatile` guarantee?", "**Visibility**: a read sees the most recent write by any thread. **Ordering**: writes before a volatile write can't be moved after it, and reads after a volatile read can't be moved before it. It does **not** guarantee atomicity of compound actions like `++` or check-then-act."],
            ["Is `volatile int count; count++` thread-safe?", "**No.** `count++` is read, add, write. Two threads can read the same value and both write back the same result. `volatile` only makes each individual read and write visible. Use `AtomicInteger.incrementAndGet()`, `LongAdder` or a lock."],
            ["Why does double-checked locking need `volatile`?", "`instance = new Singleton()` is allocate, construct, assign; without a happens-before edge the assignment can become visible **before** the constructor's writes. Another thread passing the first unsynchronized null check would then use a half-built object. Declaring `instance` **volatile** forbids that reordering. The holder-class idiom or an enum avoids the problem entirely."],
            ["When would you choose `volatile` over `synchronized`?", "When one thread writes and others only read a **single independent variable** (a flag, a config reference swapped as a whole), and the new value does not depend on the old one. As soon as you need read-modify-write or consistency across several fields, use a lock or an atomic."]
          ]
        },
        {
          id: "jmm", t: "Java Memory Model & happens-before", level: "adv",
          tldr: "The JMM defines when one thread's writes must be visible to another; the rule is the happens-before relation, not wall-clock time.",
          points: [
            "Compilers, the JIT and CPUs **reorder** instructions and cache values. The JMM (JLS chapter 17) lets them, as long as correctly synchronized programs behave as if sequentially consistent.",
            "If action A **happens-before** B, then A's effects are visible to B and A appears ordered before B. Without such an edge, there is a **data race** and any stale value is allowed.",
            "Key edges: program order within one thread; **monitor unlock → later lock** of the same monitor; **volatile write → later read** of that variable; `Thread.start()` → anything in the started thread; everything in a thread → another thread's successful `join()`.",
            "Happens-before is **transitive**. That is why writing plain fields and then a volatile flag publishes all of them (piggybacking).",
            "`final` fields have a special guarantee: once the constructor finishes (and `this` did not escape), any thread sees their correct values, even without synchronization.",
            "`java.util.concurrent` documents its own edges, e.g. putting into a `BlockingQueue` happens-before the `take`, and work before `countDown()` happens-before `await()` returns."
          ],
          code: {
            src: `public class Main {
    static int data;                    // plain field
    static volatile boolean ready;      // the publication flag
    static int result;

    public static void main(String[] args) throws Exception {
        Thread reader = new Thread(() -> {
            while (!ready) Thread.onSpinWait();
            System.out.println("reader sees data = " + data);   // guaranteed 42
        });
        reader.start();
        data = 42;            // (1) plain write
        ready = true;         // (2) volatile write: (1) happens-before any read seeing true
        reader.join();

        Thread calc = new Thread(() -> result = 6 * 7);
        calc.start();
        calc.join();          // everything calc did happens-before join() returns
        System.out.println("after join result = " + result);
    }
}`,
            out: `reader sees data = 42
after join result = 42`
          },
          tips: [
            "\"It works on my laptop\" proves nothing. x86 has a strong memory model; the same racy code can fail on ARM (e.g. AWS Graviton, Apple silicon).",
            "Safe publication options: initialize in a static initializer, store into a `volatile` or `AtomicReference`, store into a `final` field, or hand off through a concurrent collection or lock."
          ],
          qa: [
            ["What is the Java Memory Model?", "The **JMM** is the part of the language spec that says which values a read may see in a multithreaded program. It allows reordering and caching for performance, but guarantees that a program **free of data races** behaves as if all actions ran in one interleaved order. The tool for reasoning about it is the **happens-before** relation."],
            ["Explain happens-before with examples.", "If A **happens-before** B, B is guaranteed to see A's effects. Examples: releasing a monitor happens-before the next acquisition of it; a volatile write happens-before every later read of that field; `t.start()` happens-before the code in `t`; all of `t`'s actions happen-before `t.join()` returns in another thread. The relation is transitive, so plain writes before a volatile write are visible after the matching volatile read."],
            ["What is a data race, and is it the same as a race condition?", "A **data race** is a memory-model term: two threads access the same variable, at least one writes, and there is no happens-before ordering. A **race condition** is a logic bug where timing changes the outcome. You can have a race condition without a data race (e.g. check-then-act on a `ConcurrentHashMap`), and a benign data race without a wrong result (e.g. `String.hashCode` caching)."]
          ],
          hood: {
            impl: "The JIT inserts **memory barriers** (fences) around volatile accesses and monitor operations so CPUs can't reorder across them.",
            diagram: `  Thread A (writer)                     Thread B (reader)
  ─────────────────                     ─────────────────
  data = 42          (plain)
      │ program order
      ▼
  ready = true       (volatile write)
      └──────── happens-before ──────►  while (!ready) ;  (volatile read)
                                            │ program order
                                            ▼
                                        print(data)  → must be 42

  Rule chain: A:data=42 → A:ready=true → B:read ready → B:read data`,
            points: [
              "On x86, only a store-load fence is needed for a volatile write (a locked instruction), so volatile reads are almost free. ARM needs more barriers, so volatile costs more there.",
              "`VarHandle` (Java 9) exposes finer modes (plain, opaque, acquire/release, volatile) for library authors who need weaker but cheaper ordering."
            ]
          }
        },
        {
          id: "atomics", t: "Atomic classes & CAS", level: "mid",
          tldr: "Atomic classes update a single variable without locks by using compare-and-swap in a retry loop.",
          points: [
            "**CAS** (compare-and-swap) is a CPU instruction: 'set V to new value only if it still equals expected; tell me if it worked'. It is atomic in hardware.",
            "`AtomicInteger`, `AtomicLong`, `AtomicBoolean`, `AtomicReference` offer `get/set`, `incrementAndGet`, `compareAndSet`, `updateAndGet`, `accumulateAndGet`.",
            "CAS-based code is **lock-free**: a stalled thread can't block others. Under heavy contention, threads waste CPU retrying.",
            "`LongAdder` / `LongAccumulator` spread updates over several cells and sum them on read: much faster for hot counters, but `sum()` is not an atomic snapshot.",
            "The **ABA problem**: a value changes A → B → A, so a CAS succeeds even though something changed. `AtomicStampedReference` adds a version stamp to detect it."
          ],
          code: {
            src: `import java.util.concurrent.atomic.*;

public class Main {
    public static void main(String[] args) throws Exception {
        AtomicInteger hits = new AtomicInteger();
        LongAdder adder = new LongAdder();
        Thread[] ts = new Thread[4];
        for (int i = 0; i < ts.length; i++) {
            ts[i] = new Thread(() -> {
                for (int j = 0; j < 50_000; j++) { hits.incrementAndGet(); adder.increment(); }
            });
            ts[i].start();
        }
        for (Thread t : ts) t.join();
        System.out.println(hits.get() + " " + adder.sum());

        AtomicInteger v = new AtomicInteger(10);
        System.out.println(v.compareAndSet(10, 11) + " " + v.compareAndSet(10, 12) + " " + v.get());
        System.out.println(v.updateAndGet(x -> x * 2) + " " + v.accumulateAndGet(5, Math::max));

        AtomicStampedReference<String> ref = new AtomicStampedReference<>("A", 0);
        int stamp = ref.getStamp();
        ref.compareAndSet("A", "B", stamp, stamp + 1);    // A -> B
        ref.compareAndSet("B", "A", stamp + 1, stamp + 2); // B -> A (ABA)
        System.out.println("stale CAS ok? " + ref.compareAndSet("A", "C", stamp, stamp + 1));
    }
}`,
            out: `200000 200000
true false 11
22 22
stale CAS ok? false`
          },
          tips: [
            "Two atomics are not atomic together. Updating `min` and `max` in two `AtomicInteger`s can still be inconsistent; use a lock or an `AtomicReference` to an immutable pair.",
            "The function passed to `updateAndGet` may run **several times** under contention, so it must be side-effect free."
          ],
          qa: [
            ["What is CAS and how do atomic classes use it?", "**Compare-and-swap** atomically replaces a memory value only if it still equals an expected value, and reports success. `incrementAndGet` reads the current value, computes `+1`, and tries CAS; if another thread changed it in between, it **retries**. No thread ever blocks, which makes it lock-free."],
            ["`AtomicLong` vs `LongAdder`?", "`AtomicLong` keeps one value, so every thread contends on the same cache line. **`LongAdder`** keeps a base plus extra cells that different threads update, and `sum()` adds them up. Use `LongAdder` for write-heavy counters (metrics); use `AtomicLong` when you need exact reads or CAS on the value, like sequence ids."],
            ["What is the ABA problem?", "A CAS checks only the value. If it goes A → B → A between your read and your CAS, the CAS succeeds even though the state changed, which can corrupt lock-free stacks that reuse nodes. **`AtomicStampedReference`** fixes it by pairing the reference with a version number that must also match."]
          ]
        }
      ]
    },
    {
      g: "Locks & liveness",
      items: [
        {
          id: "locks", t: "Lock, ReentrantLock, ReadWriteLock, StampedLock & Condition", level: "mid",
          tldr: "Explicit locks do what `synchronized` does plus try-lock, timeouts, interruptible waits, fairness, read/write splitting and multiple conditions.",
          points: [
            "`ReentrantLock` is reentrant like `synchronized`. Use `lock(); try { … } finally { unlock(); }`; forgetting `unlock` keeps it locked forever.",
            "Extras: `tryLock()`, `tryLock(timeout)`, `lockInterruptibly()`, a fairness option (`new ReentrantLock(true)`), and introspection like `getHoldCount()`.",
            "`ReentrantReadWriteLock`: many readers **or** one writer. Good for read-mostly data. A thread can downgrade write → read, but cannot upgrade read → write (it deadlocks).",
            "`StampedLock` (Java 8) adds **optimistic reads**: read without locking, then `validate(stamp)`; fall back to a real read lock if a write happened. It is **not reentrant** and has no conditions.",
            "A `Condition` (`lock.newCondition()`) is the explicit-lock version of `wait/notify`: `await()`, `signal()`, `signalAll()`. One lock can have several, e.g. `notFull` and `notEmpty`."
          ],
          table: {
            title: "synchronized vs ReentrantLock",
            head: ["Feature", "synchronized", "ReentrantLock"],
            rows: [
              ["Release", "Automatic at block exit", "Manual `unlock()` in `finally`"],
              ["Try / timeout", "No", "`tryLock()`, `tryLock(t, unit)`"],
              ["Interruptible wait for lock", "No", "`lockInterruptibly()`"],
              ["Fairness", "No guarantee", "Optional fair mode (slower)"],
              ["Wait conditions", "One wait set per object", "Many `Condition`s per lock"],
              ["Block structure", "Must be lexical", "Can lock in one method, unlock in another"]
            ]
          },
          code: [
            {
              title: "tryLock, read/write and optimistic reads",
              src: `import java.util.*;
import java.util.concurrent.locks.*;

public class Main {
    static final ReentrantLock lock = new ReentrantLock();

    public static void main(String[] args) throws Exception {
        lock.lock();
        try {
            lock.lock();                                  // reentrant
            try { System.out.println("hold count " + lock.getHoldCount()); }
            finally { lock.unlock(); }

            Thread other = new Thread(() ->
                System.out.println("other tryLock: " + lock.tryLock()));
            other.start();
            other.join();
        } finally {
            lock.unlock();
        }

        ReadWriteLock rw = new ReentrantReadWriteLock();
        Map<String, String> cache = new HashMap<>();
        rw.writeLock().lock();
        try { cache.put("k", "v1"); } finally { rw.writeLock().unlock(); }
        rw.readLock().lock();
        try { System.out.println("read " + cache.get("k")); } finally { rw.readLock().unlock(); }

        StampedLock sl = new StampedLock();
        long stamp = sl.tryOptimisticRead();             // no lock taken
        String seen = cache.get("k");
        System.out.println("optimistic valid: " + sl.validate(stamp) + " " + seen);
        long w = sl.writeLock();
        sl.unlockWrite(w);
        System.out.println("after a write, old stamp valid: " + sl.validate(stamp));
    }
}`,
              out: `hold count 2
other tryLock: false
read v1
optimistic valid: true v1
after a write, old stamp valid: false`
            },
            {
              title: "Bounded buffer with two Conditions",
              src: `import java.util.*;
import java.util.concurrent.locks.*;

public class Main {
    static class BoundedBuffer<T> {
        private final Deque<T> items = new ArrayDeque<>();
        private final int capacity;
        private final Lock lock = new ReentrantLock();
        private final Condition notFull = lock.newCondition();
        private final Condition notEmpty = lock.newCondition();

        BoundedBuffer(int capacity) { this.capacity = capacity; }

        void put(T x) throws InterruptedException {
            lock.lock();
            try {
                while (items.size() == capacity) notFull.await();
                items.addLast(x);
                notEmpty.signal();           // wake one consumer only
            } finally { lock.unlock(); }
        }

        T take() throws InterruptedException {
            lock.lock();
            try {
                while (items.isEmpty()) notEmpty.await();
                T x = items.removeFirst();
                notFull.signal();            // wake one producer only
                return x;
            } finally { lock.unlock(); }
        }
    }

    public static void main(String[] args) throws Exception {
        BoundedBuffer<String> buf = new BoundedBuffer<>(2);
        Thread producer = new Thread(() -> {
            try { for (String s : List.of("a", "b", "c", "d", "e")) buf.put(s); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });
        producer.start();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 5; i++) sb.append(buf.take());
        producer.join();
        System.out.println(sb);
    }
}`,
              out: `abcde`
            }
          ],
          tips: [
            "Call `lock()` **before** the `try`. If you put it inside and it throws, the `finally` would call `unlock()` on a lock you don't hold (`IllegalMonitorStateException`).",
            "Fair locks prevent starvation but cut throughput a lot. Use them only when you have measured a starvation problem.",
            "`StampedLock` is non-reentrant: taking a write lock while you hold a read stamp in the same thread deadlocks."
          ],
          qa: [
            ["When would you use `ReentrantLock` instead of `synchronized`?", "When you need something `synchronized` can't do: **`tryLock`** (avoid waiting or deadlock), lock **timeouts**, **interruptible** lock waits, a **fair** ordering, several **Conditions** on one lock, or locking and unlocking in different methods. Otherwise `synchronized` is simpler, can't leak a lock, and performs as well in modern JVMs."],
            ["What is a `ReadWriteLock` and when does it help?", "It has a **read lock** that many threads can hold together and a **write lock** that is exclusive. It helps when reads are much more common than writes and each read is not trivially short, e.g. an in-memory config or cache. With many writers it can be slower than a plain lock because of its bookkeeping."],
            ["What is an optimistic read in `StampedLock`?", "`tryOptimisticRead()` returns a stamp **without locking**. You read fields into locals, then call `validate(stamp)`. If no write happened in between, your values are consistent; if one did, you retry under a real `readLock()`. Readers never block writers, which suits very read-heavy data like coordinates."],
            ["`Condition.await/signal` vs `Object.wait/notify`?", "They have the same semantics (release the lock, wait, re-acquire, use a while loop), but a `Condition` belongs to an explicit `Lock` and **one lock can have many conditions**. In a bounded buffer, producers wait on `notFull` and consumers on `notEmpty`, so `signal()` wakes the right kind of thread instead of `notifyAll()` waking everyone."]
          ]
        },
        {
          id: "liveness", t: "Deadlock, livelock & starvation", level: "mid",
          tldr: "Deadlock: threads wait for each other forever. Livelock: they keep reacting to each other but make no progress. Starvation: one thread never gets its turn.",
          points: [
            "**Deadlock** needs all four Coffman conditions: mutual exclusion, hold-and-wait, no preemption, circular wait. Break any one to prevent it.",
            "The most practical fix is a **global lock order** (e.g. always lock the account with the smaller id first), which removes circular wait.",
            "Other fixes: `tryLock` with a timeout and back-off, holding only one lock at a time, and never calling unknown (alien) code while holding a lock.",
            "**Livelock**: threads are not blocked but keep undoing work in response to each other (two people stepping aside in a corridor). Fix with random back-off.",
            "**Starvation**: a thread never gets CPU or a lock, e.g. due to unfair locks, priorities or a writer starved by a stream of readers. Fix with fair locks or bounded work.",
            "Detect deadlocks with a thread dump (`jstack <pid>`, `jcmd <pid> Thread.print`), which prints 'Found one Java-level deadlock', or programmatically with `ThreadMXBean.findDeadlockedThreads()`."
          ],
          table: {
            title: "Liveness failures",
            head: ["Problem", "Threads state", "Progress", "Typical fix"],
            rows: [
              ["Deadlock", "BLOCKED / WAITING forever", "None", "Lock ordering, `tryLock` timeout"],
              ["Livelock", "RUNNABLE, busy", "None", "Randomized back-off"],
              ["Starvation", "Mostly waiting", "Others progress, one doesn't", "Fair lock, priority fixes"]
            ]
          },
          code: {
            title: "Creating and detecting a deadlock",
            src: `import java.lang.management.*;
import java.util.*;
import java.util.concurrent.CountDownLatch;

public class Main {
    public static void main(String[] args) throws Exception {
        Object a = new Object(), b = new Object();
        CountDownLatch bothHoldOne = new CountDownLatch(2);
        worker("t1", a, b, bothHoldOne).start();   // locks a then b
        worker("t2", b, a, bothHoldOne).start();   // locks b then a: circular wait

        ThreadMXBean mx = ManagementFactory.getThreadMXBean();
        long[] ids;
        while ((ids = mx.findDeadlockedThreads()) == null) Thread.sleep(10);
        List<String> lines = new ArrayList<>();
        for (ThreadInfo info : mx.getThreadInfo(ids))
            lines.add(info.getThreadName() + " waits for lock held by " + info.getLockOwnerName());
        Collections.sort(lines);
        lines.forEach(System.out::println);
    }

    static Thread worker(String name, Object first, Object second, CountDownLatch latch) {
        Thread t = new Thread(() -> {
            synchronized (first) {
                latch.countDown();
                try { latch.await(); } catch (InterruptedException e) { return; }
                synchronized (second) { System.out.println("never printed"); }
            }
        }, name);
        t.setDaemon(true);                         // lets the JVM exit anyway
        return t;
    }
}`,
            out: `t1 waits for lock held by t2
t2 waits for lock held by t1`
          },
          tips: [
            "Deadlocks with intrinsic locks can't be broken at runtime; the only cure is a restart. Explicit locks with `tryLock` timeouts at least let you recover.",
            "Thread pools can deadlock too: a task that submits a subtask to the same bounded pool and waits on it (**thread starvation deadlock**)."
          ],
          qa: [
            ["What is a deadlock and what conditions cause it?", "A **deadlock** is when two or more threads wait forever for locks the others hold. It requires **mutual exclusion**, **hold-and-wait**, **no preemption** and **circular wait** all at once. Example: T1 holds A and wants B, T2 holds B and wants A."],
            ["How do you prevent deadlocks in a bank transfer between two accounts?", "Impose a **global lock order**: always lock the account with the lower id first, regardless of transfer direction. Then circular wait is impossible. Alternatives are `tryLock` with a timeout and retry with random back-off, or redesigning so a transfer needs only one lock (e.g. a single-threaded ledger or a database transaction)."],
            ["How do you detect a deadlock in production?", "Take a **thread dump** with `jstack <pid>` or `jcmd <pid> Thread.print`. The JVM analyses it and prints 'Found one Java-level deadlock' with the threads and lock addresses. Monitoring can call `ThreadMXBean.findDeadlockedThreads()`; APMs and JFR show blocked threads too."],
            ["Deadlock vs livelock vs starvation?", "In **deadlock** threads are stuck waiting and do nothing. In **livelock** they are active (RUNNABLE) but keep reacting to each other, so no useful work is done. In **starvation** the system progresses, but one thread is perpetually denied a resource, e.g. by an unfair lock."]
          ]
        }
      ]
    },
    {
      g: "Executors & async",
      items: [
        {
          id: "executors", t: "ExecutorService & thread pool types", level: "basic",
          tldr: "An executor separates submitting tasks from running them and reuses a pool of threads; `Executors` has factory methods for common pools.",
          points: [
            "`Executor.execute(Runnable)` just runs a task. `ExecutorService` adds `submit` (returns a `Future`), `invokeAll`, `invokeAny` and lifecycle methods.",
            "Pools reuse threads, so you skip creation cost and **bound** how many tasks run at once, which protects memory and downstream services.",
            "`shutdown()` stops accepting tasks and lets queued ones finish. `shutdownNow()` also interrupts running tasks and returns the queued ones. Then `awaitTermination` waits.",
            "Since Java 19, `ExecutorService` is `AutoCloseable`: `close()` calls `shutdown` and waits for all tasks, so try-with-resources works.",
            "`ScheduledExecutorService` runs tasks after a delay or periodically (`scheduleAtFixedRate` / `scheduleWithFixedDelay`). It replaces `java.util.Timer`."
          ],
          table: {
            title: "Executors factory methods",
            head: ["Factory", "Threads", "Queue", "Watch out for"],
            rows: [
              ["`newFixedThreadPool(n)`", "Exactly n", "Unbounded `LinkedBlockingQueue`", "Queue grows until OOM under overload"],
              ["`newCachedThreadPool()`", "0 to unlimited, idle 60 s", "`SynchronousQueue` (no storage)", "Thread explosion under load"],
              ["`newSingleThreadExecutor()`", "1", "Unbounded", "Tasks run strictly in order"],
              ["`newScheduledThreadPool(n)`", "n core", "Delay queue", "A throwing periodic task stops silently"],
              ["`newWorkStealingPool()`", "ForkJoinPool, ~CPU count", "Per-thread deques", "Not for blocking I/O"],
              ["`newVirtualThreadPerTaskExecutor()`", "New virtual thread per task", "None", "Limit access to scarce resources yourself"]
            ]
          },
          code: {
            src: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(3);
        List<Callable<String>> jobs = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            int n = i;
            jobs.add(() -> "job" + n + "=" + n * n);
        }
        for (Future<String> f : pool.invokeAll(jobs))   // results keep submission order
            System.out.print(f.get() + " ");
        System.out.println();

        Future<?> boom = pool.submit(() -> { throw new IllegalStateException("bad input"); });
        try { boom.get(); }
        catch (ExecutionException e) { System.out.println("caught " + e.getCause().getMessage()); }

        pool.shutdown();
        System.out.println("terminated: " + pool.awaitTermination(5, TimeUnit.SECONDS));
        try { pool.submit(() -> { }); }
        catch (RejectedExecutionException e) { System.out.println("no new tasks after shutdown"); }
    }
}`,
            out: `job1=1 job2=4 job3=9 job4=16 job5=25 
caught bad input
terminated: true
no new tasks after shutdown`
          },
          tips: [
            "Always shut down pools you create. Non-daemon pool threads keep the JVM alive after `main` ends.",
            "Most style guides (and Alibaba's Java guide) say to build `ThreadPoolExecutor` directly with a **bounded** queue instead of using the `Executors` shortcuts in production."
          ],
          qa: [
            ["Why use a thread pool instead of creating threads?", "Creating a platform thread is expensive (an OS thread plus a stack), and unbounded thread creation can exhaust memory. A **pool** reuses a fixed set of threads, **limits concurrency**, queues extra work, and gives you one place to manage shutdown, naming and monitoring."],
            ["`execute()` vs `submit()`?", "`execute(Runnable)` returns nothing; an exception goes to the thread's uncaught-exception handler and is printed. `submit()` accepts `Runnable` or `Callable` and returns a **`Future`**; any exception is captured inside it and only appears when you call `get()`, wrapped in `ExecutionException`."],
            ["`shutdown()` vs `shutdownNow()`?", "`shutdown()` is graceful: no new tasks, but queued and running tasks finish. `shutdownNow()` is abrupt: it **interrupts** running tasks and returns the list of tasks that never started. Typical pattern: `shutdown()`, `awaitTermination(timeout)`, then `shutdownNow()` if it timed out."],
            ["Why is `newFixedThreadPool` risky in production?", "It uses an **unbounded `LinkedBlockingQueue`**. If tasks arrive faster than they finish, the queue grows without limit, latency climbs and you eventually get `OutOfMemoryError`. Prefer a `ThreadPoolExecutor` with a bounded queue and a deliberate rejection policy."]
          ]
        },
        {
          id: "thread-pool-executor", t: "ThreadPoolExecutor parameters & rejection policies", level: "adv",
          tldr: "A pool grows to core size, then queues, then grows to max size, then rejects; sizing and the queue choice decide its behaviour under load.",
          points: [
            "Constructor: `corePoolSize`, `maximumPoolSize`, `keepAliveTime` + unit, `workQueue`, optional `ThreadFactory` and `RejectedExecutionHandler`.",
            "On `execute`: fewer than core threads → start a new thread. Otherwise → **offer to the queue**. Queue full → start a thread up to max. At max → **reject**.",
            "Threads above core size die after `keepAliveTime` idle. `allowCoreThreadTimeOut(true)` lets core threads time out too.",
            "Queue choice: `SynchronousQueue` (direct hand-off, grows threads), bounded `ArrayBlockingQueue` (back-pressure), unbounded `LinkedBlockingQueue` (max size is ignored), `PriorityBlockingQueue`.",
            "Sizing rule of thumb: CPU-bound ≈ number of cores (+1). I/O-bound ≈ cores × (1 + wait time / compute time). Then measure.",
            "Hooks: `beforeExecute`, `afterExecute` and `terminated` for metrics or MDC/context cleanup."
          ],
          table: {
            title: "Built-in rejection policies",
            head: ["Policy", "What happens to the rejected task", "Use when"],
            rows: [
              ["`AbortPolicy` (default)", "Throws `RejectedExecutionException`", "Caller must know and handle overload"],
              ["`CallerRunsPolicy`", "Runs in the submitting thread", "Natural back-pressure: slows the producer"],
              ["`DiscardPolicy`", "Silently dropped", "Loss is acceptable (e.g. sampling metrics)"],
              ["`DiscardOldestPolicy`", "Drops the oldest queued task, retries", "Only the latest data matters"]
            ]
          },
          code: {
            src: `import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws Exception {
        CountDownLatch gate = new CountDownLatch(1);
        Runnable blocker = () -> {
            try { gate.await(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        };
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
                1, 2, 30, TimeUnit.SECONDS,              // core 1, max 2
                new ArrayBlockingQueue<>(1),             // room for 1 waiting task
                new ThreadPoolExecutor.AbortPolicy());

        pool.execute(blocker);   // 1st: starts the core thread
        pool.execute(blocker);   // 2nd: goes to the queue
        pool.execute(blocker);   // 3rd: queue full -> second thread
        System.out.println("threads=" + pool.getPoolSize() + " queued=" + pool.getQueue().size());

        try { pool.execute(blocker); }                   // 4th: max reached + queue full
        catch (RejectedExecutionException e) { System.out.println("4th task rejected"); }

        pool.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        pool.execute(() -> System.out.println("5th ran on " + Thread.currentThread().getName()));

        gate.countDown();
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("completed by pool = " + pool.getCompletedTaskCount());
    }
}`,
            out: `threads=2 queued=1
4th task rejected
5th ran on main
completed by pool = 3`
          },
          tips: [
            "The pool only grows past core size when the queue is **full**. With an unbounded queue, `maximumPoolSize` has no effect at all; this is a favourite trick question.",
            "Give pools a `ThreadFactory` that names threads and sets an `UncaughtExceptionHandler` (Guava's `ThreadFactoryBuilder` or `Thread.ofPlatform().name(\"orders-\", 0).factory()`).",
            "Use separate pools for separate workloads (bulkheads), so slow calls to one service can't starve everything else."
          ],
          qa: [
            ["Explain the parameters of `ThreadPoolExecutor`.", "**corePoolSize**: threads kept even when idle. **maximumPoolSize**: upper bound on threads. **keepAliveTime**: how long extra threads idle before dying. **workQueue**: where tasks wait. **threadFactory**: how threads are created (names, daemon flag, handlers). **handler**: the rejection policy when both the queue and the pool are full."],
            ["In what order does `ThreadPoolExecutor` handle a new task?", "1) If running threads < **core**, start a new thread for it, even if others are idle. 2) Else try to **queue** it. 3) If the queue is full and threads < **max**, start a new thread. 4) Otherwise **reject** it through the handler. So the queue fills before extra threads appear."],
            ["What rejection policies exist and which would you pick?", "**AbortPolicy** throws (default), **CallerRunsPolicy** runs the task in the submitting thread, **DiscardPolicy** drops it, **DiscardOldestPolicy** drops the oldest queued task. For a request-handling pipeline I'd pick CallerRuns for back-pressure, or Abort and translate it into HTTP 503 / a retry so clients know the system is overloaded."],
            ["How do you size a thread pool?", "For **CPU-bound** work, about the number of cores (`Runtime.availableProcessors()`); more threads just add context switching. For **I/O-bound** work, use cores × (1 + wait/compute), e.g. 8 cores with 90% waiting gives about 80 threads. Bound it by downstream limits (DB pool size) and verify with load tests. For heavy blocking I/O on Java 21+, virtual threads often remove the sizing problem."]
          ],
          hood: {
            impl: "`ThreadPoolExecutor` packs the run state and worker count into one `AtomicInteger` (`ctl`), and each `Worker` is a thread that loops calling `getTask()` on the queue.",
            diagram: `  execute(task)
       │
       ▼
  workers < core? ──yes──► addWorker(task)  (new thread runs it)
       │ no
       ▼
  queue.offer(task)? ──yes──► queued; an idle worker take()s it
       │ no (queue full)
       ▼
  workers < max? ──yes──► addWorker(task)  (extra, non-core thread)
       │ no
       ▼
  handler.rejectedExecution(task, pool)
  ┌──────────┬──────────────┬───────────┬──────────────────┐
  │ Abort    │ CallerRuns   │ Discard   │ DiscardOldest    │
  └──────────┴──────────────┴───────────┴──────────────────┘`,
            points: [
              "Workers above core size use `queue.poll(keepAlive)`; if it returns null, the worker exits. Core workers use `queue.take()` and wait forever (unless core timeout is allowed).",
              "If a task throws, its worker thread dies and the pool replaces it. With `submit()`, the exception is caught by the `FutureTask`, so the thread survives."
            ]
          }
        },
        {
          id: "completable-future", t: "Future vs CompletableFuture", level: "mid",
          tldr: "A `Future` is a handle you can only block on; a `CompletableFuture` lets you chain, combine and handle errors without blocking.",
          points: [
            "`Future` has `get()` (blocking), `get(timeout)`, `cancel`, `isDone`. You can't attach callbacks or combine futures.",
            "`CompletableFuture` (Java 8) implements `Future` and `CompletionStage`. Start with `supplyAsync` / `runAsync`, or create one and `complete(value)` yourself.",
            "Chaining: `thenApply` (map), `thenAccept` (consume), `thenCompose` (flatMap, for a function that returns another future), `thenCombine` (join two independent futures).",
            "Many: `allOf(...)` completes when all do (returns `Void`, so read each result after); `anyOf(...)` completes with the first one.",
            "Errors: `exceptionally` (recover), `handle` (sees value **or** error), `whenComplete` (side effect, passes the outcome on). Java 9 added `orTimeout` and `completeOnTimeout`.",
            "Without an executor argument, `*Async` methods use `ForkJoinPool.commonPool()`. Pass your own executor for blocking I/O."
          ],
          table: {
            title: "Future vs CompletableFuture",
            head: ["Capability", "Future", "CompletableFuture"],
            rows: [
              ["Get result", "Blocking `get()`", "`get()`, `join()`, or callbacks"],
              ["Chain dependent steps", "No", "`thenApply`, `thenCompose`"],
              ["Combine several", "Manual loop of `get()`", "`thenCombine`, `allOf`, `anyOf`"],
              ["Error handling", "`ExecutionException` on `get()`", "`exceptionally`, `handle`, `whenComplete`"],
              ["Complete manually", "No", "`complete`, `completeExceptionally`"],
              ["Timeouts", "`get(t, unit)` only", "`orTimeout`, `completeOnTimeout` (Java 9)"]
            ]
          },
          code: {
            src: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    static CompletableFuture<String> fetchUser(int id) {
        return CompletableFuture.supplyAsync(() -> "user" + id);
    }
    static CompletableFuture<Integer> fetchScore(String user) {
        return CompletableFuture.supplyAsync(() -> user.length() * 10);
    }

    public static void main(String[] args) {
        String r1 = fetchUser(7)
            .thenApply(String::toUpperCase)              // map
            .thenCompose(Main::fetchScore)               // flatMap: avoid nested futures
            .thenApply(score -> "score " + score)
            .join();
        System.out.println(r1);

        CompletableFuture<Integer> price = CompletableFuture.supplyAsync(() -> 100);
        CompletableFuture<Double> rate = CompletableFuture.supplyAsync(() -> 0.9);
        System.out.println(price.thenCombine(rate, (p, r) -> p * r).join());

        List<CompletableFuture<String>> all = List.of(fetchUser(1), fetchUser(2), fetchUser(3));
        CompletableFuture.allOf(all.toArray(new CompletableFuture[0])).join();
        System.out.println(all.stream().map(CompletableFuture::join).toList());

        String recovered = CompletableFuture.<String>supplyAsync(() -> { throw new IllegalStateException("down"); })
            .exceptionally(ex -> "fallback (" + ex.getCause().getMessage() + ")")
            .join();
        System.out.println(recovered);

        String handled = CompletableFuture.supplyAsync(() -> 10 / 0)
            .handle((v, ex) -> ex == null ? "ok " + v : "error " + ex.getCause().getClass().getSimpleName())
            .join();
        System.out.println(handled);

        try { CompletableFuture.supplyAsync(() -> 1 / 0).join(); }
        catch (CompletionException e) { System.out.println("join throws CompletionException"); }
    }
}`,
            out: `score 50
90.0
[user1, user2, user3]
fallback (down)
error ArithmeticException
join throws CompletionException`
          },
          tips: [
            "`get()` throws checked `ExecutionException`; `join()` throws unchecked `CompletionException`. Both wrap the real cause.",
            "`thenApply` vs `thenApplyAsync`: the non-async version may run in whichever thread completes the previous stage, or in the caller if it is already done.",
            "`cancel(true)` on a `CompletableFuture` does **not** interrupt the running task; it only completes the future exceptionally."
          ],
          qa: [
            ["Difference between `Future` and `CompletableFuture`?", "A **`Future`** is a read-only handle: you can poll, cancel, or block on `get()`. A **`CompletableFuture`** can also be completed manually and supports a non-blocking pipeline: chaining (`thenApply`, `thenCompose`), combining (`thenCombine`, `allOf`), and error handling (`exceptionally`, `handle`), so you only block at the very end, if at all."],
            ["`thenApply` vs `thenCompose`?", "`thenApply` takes a function `T -> U` and gives `CompletableFuture<U>`, like `map`. `thenCompose` takes `T -> CompletableFuture<U>` and **flattens** it, like `flatMap`. If your next step is itself async (another service call), `thenApply` would give you a nested `CompletableFuture<CompletableFuture<U>>`."],
            ["How do you handle exceptions in a CompletableFuture chain?", "An exception skips the following `thenApply`-style stages until it reaches an error handler. **`exceptionally(fn)`** turns the error into a fallback value. **`handle((v, ex) -> …)`** runs on both success and failure and can transform either. **`whenComplete`** observes the outcome without changing it (logging). The exception arrives wrapped in `CompletionException`, so use `getCause()`."],
            ["How do you call 3 services in parallel and combine the results with a timeout?", "Start each with `supplyAsync(call, ioExecutor)`, then `CompletableFuture.allOf(a, b, c).orTimeout(2, SECONDS)`, then `thenApply` to `join()` each one and build the response. Add `exceptionally` or `completeOnTimeout` on each call if partial results are acceptable. Use a dedicated executor, because blocking calls in the common pool starve parallel streams and other async code."]
          ]
        }
      ]
    },
    {
      g: "Concurrent collections & coordination",
      items: [
        {
          id: "concurrent-hashmap", t: "ConcurrentHashMap internals", level: "adv",
          tldr: "A thread-safe hash map that locks only one bin at a time for writes and lets reads run without locks.",
          points: [
            "`Hashtable` and `Collections.synchronizedMap` lock the whole map for every call. `ConcurrentHashMap` lets many threads read and write different bins in parallel.",
            "Java 7 used 16 **segments** (each a small locked hash table). Java 8 removed them: it uses **CAS** to insert into an empty bin and `synchronized` on the **first node of a bin** otherwise.",
            "Reads (`get`) take no lock; node values and next pointers are `volatile`. A bin with 8+ nodes becomes a red-black tree (if the table has 64+ bins), and turns back into a list at 6.",
            "Resizing is done **cooperatively**: threads that write during a resize help move bins, and `ForwardingNode`s redirect reads to the new table.",
            "`null` keys and values are **not allowed**: `get` returning `null` must mean 'absent', since you can't check-then-get atomically.",
            "Use the atomic compound methods: `putIfAbsent`, `computeIfAbsent`, `compute`, `merge`. Iterators are **weakly consistent**: never throw `ConcurrentModificationException`, may or may not show recent changes."
          ],
          table: {
            title: "Thread-safe map options",
            head: ["Map", "Locking", "Null keys/values", "Iteration while modified"],
            rows: [
              ["`Hashtable`", "Every method `synchronized`", "No", "Fail-fast"],
              ["`Collections.synchronizedMap`", "One mutex for the map", "Same as wrapped map", "Fail-fast; you must lock manually"],
              ["`ConcurrentHashMap`", "CAS + per-bin lock", "No", "Weakly consistent"],
              ["`ConcurrentSkipListMap`", "Lock-free skip list", "No", "Weakly consistent, sorted"]
            ]
          },
          code: {
            src: `import java.util.*;
import java.util.concurrent.*;

public class Main {
    public static void main(String[] args) throws Exception {
        ConcurrentHashMap<String, Integer> counts = new ConcurrentHashMap<>();
        String[] words = "a b a c b a".split(" ");
        ExecutorService pool = Executors.newFixedThreadPool(4);
        for (int t = 0; t < 4; t++)
            pool.submit(() -> { for (String w : words) counts.merge(w, 1, Integer::sum); });
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println(new TreeMap<>(counts));          // a=3*4, b=2*4, c=1*4

        Map<String, List<Integer>> groups = new ConcurrentHashMap<>();
        groups.computeIfAbsent("even", k -> new CopyOnWriteArrayList<>()).add(2);
        groups.computeIfAbsent("even", k -> new CopyOnWriteArrayList<>()).add(4);
        System.out.println(groups);

        System.out.println(counts.putIfAbsent("a", 99) + " " + counts.putIfAbsent("z", 1));

        try { counts.put("n", null); }
        catch (NullPointerException e) { System.out.println("null values rejected"); }

        for (String k : counts.keySet()) counts.remove("z");  // no ConcurrentModificationException
        System.out.println("z present: " + counts.containsKey("z"));
    }
}`,
            out: `{a=12, b=8, c=4}
{even=[2, 4]}
12 null
null values rejected
z present: false`
          },
          tips: [
            "`if (!map.containsKey(k)) map.put(k, v)` is a race even on a `ConcurrentHashMap`. Each call is thread-safe, but the pair is not. Use `putIfAbsent` or `computeIfAbsent`.",
            "Keep functions passed to `compute*` short and never touch the same map inside them; they run while the bin is locked.",
            "`size()` is an estimate under concurrent updates; prefer `mappingCount()` for large maps."
          ],
          qa: [
            ["How does `ConcurrentHashMap` achieve thread safety in Java 8+?", "It is an array of bins. Inserting into an **empty bin uses CAS**, with no lock. Updating a non-empty bin **synchronizes on that bin's first node**, so only writers to the same bin contend. Reads are lock-free thanks to volatile fields. Long bins become **red-black trees**, and resizing is shared among writing threads."],
            ["`ConcurrentHashMap` vs `Hashtable` vs `synchronizedMap`?", "`Hashtable` and `synchronizedMap` use **one lock for the whole map**, so all operations serialize, and their iterators are fail-fast. `ConcurrentHashMap` uses **fine-grained per-bin locking plus CAS**, lock-free reads and weakly consistent iterators, so it scales far better. All three are thread-safe for single operations."],
            ["Why doesn't `ConcurrentHashMap` allow null keys or values?", "Because of **ambiguity**. In a concurrent map, if `get(k)` returns `null` you couldn't tell 'absent' from 'mapped to null', and checking with `containsKey` first is not atomic since another thread may change the map in between. Banning nulls makes `null` always mean absent."]
          ],
          hood: {
            impl: "`Node<K,V>[] table` where each slot is null, a linked list, a `TreeBin` (red-black tree), or a `ForwardingNode` during resize.",
            diagram: `  table (power-of-two length; index = spread(hash) & (n-1))
  ┌────┬────┬────┬────┬────┬────┬────┬────┐
  │ 0  │ 1  │ 2  │ 3  │ 4  │ 5  │ 6  │ 7  │
  └─┬──┴────┴─┬──┴────┴─┬──┴────┴─┬──┴────┘
    │ null    │         │         │
    ▼ CAS in  ▼         ▼         ▼
  [new]     [K1]→[K2]  TreeBin   ForwardingNode ──► nextTable
            ▲ lock =   (≥ 8 nodes) (bin already moved during resize)
            │ synchronized(first node)
  get(): no locks, volatile reads; follows ForwardingNode if present`,
            points: [
              "`sizeCtl` is a volatile int that encodes both the next resize threshold and, when negative, that a resize or initialization is in progress.",
              "The size is kept with a `LongAdder`-style `baseCount` + `CounterCell[]`, so `size()` does not need a global lock."
            ]
          }
        },
        {
          id: "blocking-queue", t: "BlockingQueue & producer-consumer", level: "basic",
          tldr: "A `BlockingQueue` makes producers wait when it is full and consumers wait when it is empty, so it handles the hand-off and the synchronization for you.",
          points: [
            "Four styles per operation: throw (`add`/`remove`), special value (`offer`/`poll`), **block** (`put`/`take`), and time out (`offer(e, t, unit)`/`poll(t, unit)`).",
            "`ArrayBlockingQueue`: bounded, array-backed, one lock. `LinkedBlockingQueue`: optionally bounded (default `Integer.MAX_VALUE`), separate put and take locks.",
            "`SynchronousQueue`: zero capacity, each `put` waits for a `take`. `PriorityBlockingQueue`: unbounded, ordered. `DelayQueue`: elements become available after a delay. `LinkedTransferQueue`: producers can wait for a consumer.",
            "A **bounded** queue gives natural back-pressure: fast producers slow down instead of using all memory.",
            "To stop consumers, send a **poison pill** (a special marker element) or interrupt them."
          ],
          code: {
            src: `import java.util.concurrent.*;

public class Main {
    static final String POISON = "__STOP__";

    public static void main(String[] args) throws Exception {
        BlockingQueue<String> queue = new ArrayBlockingQueue<>(2);   // bounded

        Thread producer = new Thread(() -> {
            try {
                for (int i = 1; i <= 5; i++) queue.put("order-" + i);  // blocks when full
                queue.put(POISON);
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });

        Thread consumer = new Thread(() -> {
            try {
                while (true) {
                    String item = queue.take();                        // blocks when empty
                    if (item.equals(POISON)) break;
                    System.out.println("processed " + item);
                }
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        });

        producer.start(); consumer.start();
        producer.join(); consumer.join();
        System.out.println("offer on full queue: " + fill(new ArrayBlockingQueue<>(1)));
    }

    static boolean fill(BlockingQueue<Integer> q) { q.offer(1); return q.offer(2); }
}`,
            out: `processed order-1
processed order-2
processed order-3
processed order-4
processed order-5
offer on full queue: false`
          },
          tips: [
            "With several consumers, send one poison pill per consumer.",
            "`LinkedBlockingQueue` with no capacity is effectively unbounded. Pass a capacity when you want back-pressure."
          ],
          qa: [
            ["How would you implement the producer-consumer problem in Java?", "Use a bounded **`BlockingQueue`** shared by both sides: producers call `put()` (blocks when full) and consumers call `take()` (blocks when empty). The queue handles locking, signalling and the memory visibility of the items. For shutdown, use a poison pill or interrupt consumers. Implementing it with `wait/notify` or `Condition`s is the follow-up question."],
            ["`ArrayBlockingQueue` vs `LinkedBlockingQueue`?", "`ArrayBlockingQueue` is **always bounded**, preallocates an array and uses **one lock** for both ends. `LinkedBlockingQueue` is optionally bounded, allocates a node per element, and uses **two locks** (put and take), so producers and consumers contend less. Linked usually has higher throughput; array has more predictable memory."],
            ["What is a `SynchronousQueue` used for?", "It has **no capacity**: every `put` waits until another thread `take`s it. It is a direct hand-off. `newCachedThreadPool` uses it so a task goes straight to an idle thread or causes a new thread to be created, instead of waiting in a queue."]
          ]
        },
        {
          id: "synchronizers", t: "CountDownLatch, CyclicBarrier, Semaphore & Phaser", level: "mid",
          tldr: "Synchronizers coordinate when threads may proceed: wait for N events, meet at a point, limit concurrent access, or run in phases.",
          points: [
            "**CountDownLatch(n)**: threads `await()` until `countDown()` has been called n times. **One-shot**; it can't be reset. Use it for 'start when all services are ready' or 'wait until N workers finish'.",
            "**CyclicBarrier(n, action)**: n threads call `await()` and all wait until the last one arrives; then the optional action runs once and the barrier **resets** for the next round.",
            "**Semaphore(permits)**: `acquire()` takes a permit (waits if none), `release()` gives one back. It limits how many threads use a resource at once, e.g. 10 concurrent DB calls.",
            "**Phaser**: a reusable barrier where parties can **register and deregister** dynamically, with numbered phases. It generalizes both latch and barrier.",
            "**Exchanger**: two threads swap objects at a meeting point (rarely asked)."
          ],
          table: {
            title: "Which synchronizer?",
            head: ["Tool", "Reusable", "Who waits", "Classic use"],
            rows: [
              ["`CountDownLatch`", "No", "Waiters wait for a count to hit 0", "Wait for N tasks or a start signal"],
              ["`CyclicBarrier`", "Yes (cyclic)", "The parties wait for each other", "Iterative parallel algorithms, simulations"],
              ["`Semaphore`", "Yes", "Threads wait for a permit", "Rate or connection limiting"],
              ["`Phaser`", "Yes, multi-phase", "Registered parties per phase", "Dynamic number of workers, staged pipelines"]
            ]
          },
          code: {
            src: `import java.util.concurrent.*;
import java.util.concurrent.atomic.*;

public class Main {
    public static void main(String[] args) throws Exception {
        // CountDownLatch: main waits for 3 services
        CountDownLatch ready = new CountDownLatch(3);
        for (int i = 0; i < 3; i++) new Thread(ready::countDown).start();
        ready.await();
        System.out.println("all services ready, count=" + ready.getCount());

        // CyclicBarrier: 3 workers, 2 rounds; the action runs once per round
        AtomicInteger round = new AtomicInteger();
        CyclicBarrier barrier = new CyclicBarrier(3,
            () -> System.out.println("round " + round.incrementAndGet() + " complete"));
        Thread[] ws = new Thread[3];
        for (int i = 0; i < 3; i++) {
            ws[i] = new Thread(() -> {
                try { for (int r = 0; r < 2; r++) barrier.await(); }
                catch (Exception e) { throw new RuntimeException(e); }
            });
            ws[i].start();
        }
        for (Thread w : ws) w.join();

        // Semaphore: at most 2 tasks inside at once
        Semaphore permits = new Semaphore(2);
        AtomicInteger inside = new AtomicInteger(), maxInside = new AtomicInteger();
        try (ExecutorService pool = Executors.newFixedThreadPool(6)) {
            for (int i = 0; i < 12; i++) pool.submit(() -> {
                permits.acquire();
                try {
                    maxInside.accumulateAndGet(inside.incrementAndGet(), Math::max);
                    Thread.sleep(5);
                    inside.decrementAndGet();
                } finally { permits.release(); }
                return null;
            });
        }
        System.out.println("max concurrent = " + maxInside.get());

        // Phaser: main + 2 parties, advance through 2 phases
        Phaser phaser = new Phaser(1);
        for (int i = 0; i < 2; i++) {
            phaser.register();
            new Thread(() -> { phaser.arriveAndAwaitAdvance(); phaser.arriveAndDeregister(); }).start();
        }
        System.out.println("phase " + phaser.arriveAndAwaitAdvance());
        System.out.println("phase " + phaser.arriveAndAwaitAdvance() + ", parties left " + phaser.getRegisteredParties());
    }
}`,
            out: `all services ready, count=0
round 1 complete
round 2 complete
max concurrent = 2
phase 1
phase 2, parties left 1`
          },
          tips: [
            "Call `countDown()` and `release()` in `finally`, or one failed worker leaves everyone waiting forever. Prefer `await(timeout)` in production.",
            "If one thread waiting on a `CyclicBarrier` is interrupted or times out, the barrier becomes **broken** and all others get `BrokenBarrierException`.",
            "A `Semaphore` has no owner: any thread can `release()`, even one that never acquired. A bug can create extra permits."
          ],
          qa: [
            ["`CountDownLatch` vs `CyclicBarrier`?", "A **latch** is one-shot: some threads count down and others wait for zero; the counters and waiters are usually different threads. A **barrier** is reusable: a fixed group of threads wait **for each other** at a point, an optional action runs, and the barrier resets for the next cycle."],
            ["How would you limit calls to an external API to 10 at a time?", "Use a **`Semaphore(10)`**: `acquire()` before the call and `release()` in `finally`. Use `tryAcquire(timeout)` to fail fast instead of piling up. With virtual threads this is the recommended way to protect a scarce resource, instead of a small pool. (For calls per second, use a rate limiter like Resilience4j or Guava's `RateLimiter`.)"],
            ["Semaphore vs a lock?", "A lock has **one owner** that must unlock it, and is usually reentrant. A **semaphore** holds a count of permits, is not reentrant and has no owner, so any thread can release. A binary semaphore (1 permit) behaves like a non-reentrant mutex that can be released by another thread."]
          ]
        },
        {
          id: "threadlocal", t: "ThreadLocal & memory leaks", level: "mid",
          tldr: "`ThreadLocal` gives every thread its own copy of a variable; in thread pools you must `remove()` it, or data leaks between requests and memory leaks.",
          points: [
            "Each `Thread` has a `ThreadLocalMap`. `tl.get()` looks up the current thread's map with `tl` as the key, so no synchronization is needed.",
            "Uses: per-thread non-thread-safe helpers (old `SimpleDateFormat`), request context (user id, transaction, MDC logging), Spring's `RequestContextHolder` and transaction synchronization.",
            "In a **pool**, threads live forever, so a value set for one request is still there for the next task on that thread. Always clear in `finally { tl.remove(); }`.",
            "Map entries use a **weak reference to the key** (the ThreadLocal) but a **strong reference to the value**. If the ThreadLocal is gone, the value stays until the thread dies or the map cleans stale entries. Classic leak: app-server classloader leaks on redeploy.",
            "`InheritableThreadLocal` copies values to child threads at creation, but not to pool threads that already exist.",
            "With virtual threads (millions of threads), heavy ThreadLocals cost memory. **Scoped values** (`ScopedValue`, final in JDK 25) are the immutable, bounded-lifetime alternative."
          ],
          code: {
            src: `import java.util.concurrent.*;

public class Main {
    static final ThreadLocal<String> USER = new ThreadLocal<>();
    static final ThreadLocal<StringBuilder> BUF = ThreadLocal.withInitial(StringBuilder::new);

    public static void main(String[] args) throws Exception {
        Thread a = new Thread(() -> { USER.set("alice"); System.out.println("a sees " + USER.get()); });
        a.start(); a.join();
        System.out.println("main sees " + USER.get());

        ExecutorService pool = Executors.newSingleThreadExecutor();     // one reused thread
        pool.submit(() -> USER.set("bob")).get();                        // forgot to remove()
        System.out.println("next task sees " + pool.submit(() -> USER.get()).get());

        pool.submit(() -> {
            try { USER.set("carol"); /* handle request */ }
            finally { USER.remove(); }                                   // correct pattern
        }).get();
        System.out.println("after remove " + pool.submit(() -> USER.get()).get());

        System.out.println(pool.submit(() -> BUF.get().append("x").length()).get()
            + " " + pool.submit(() -> BUF.get().append("x").length()).get());
        pool.shutdown();
    }
}`,
            out: `a sees alice
main sees null
next task sees bob
after remove null
1 2`
          },
          tips: [
            "Leaked request context is a **security bug**, not just a memory one: the next user's request can see the previous user's identity.",
            "Context does not flow into `CompletableFuture.supplyAsync` or `@Async` tasks automatically. Copy it explicitly or use a decorator (e.g. Spring's `TaskDecorator`)."
          ],
          qa: [
            ["What is `ThreadLocal` and when do you use it?", "A **`ThreadLocal`** holds a separate value for each thread that accesses it. It is used to make non-thread-safe objects safe by not sharing them (one formatter per thread), and to carry **per-request context** like user id, transaction or logging MDC without passing it through every method."],
            ["How can `ThreadLocal` cause a memory leak?", "Values are stored in the **thread's** `ThreadLocalMap`. In a pool, threads never die, so values stay reachable. The map's key is a weak reference to the ThreadLocal, but the **value is strong**, so even after the ThreadLocal is unreachable, the value lingers until cleanup. In app servers this can pin a whole webapp classloader. Fix: always `remove()` in `finally`."],
            ["`ThreadLocal` vs `ScopedValue`?", "A `ThreadLocal` is mutable, lives as long as the thread unless removed, and `InheritableThreadLocal` copies values to children. A **`ScopedValue`** is immutable and bound only for the duration of a `where(...).run(...)` call, so it can't leak and is cheap to share with child virtual threads in structured concurrency. It was finalized in JDK 25 (preview in 21–24)."]
          ]
        }
      ]
    },
    {
      g: "Parallelism & modern Java",
      items: [
        {
          id: "fork-join", t: "ForkJoinPool & parallel streams", level: "adv",
          tldr: "ForkJoinPool splits big CPU-bound tasks into subtasks and balances them with work stealing; parallel streams run on its common pool.",
          points: [
            "**Divide and conquer**: a `RecursiveTask<V>` (returns a value) or `RecursiveAction` splits work until it is small, `fork()`s one half, computes the other and `join()`s.",
            "**Work stealing**: each worker has its own deque. It pushes and pops its own tasks at one end (LIFO); idle workers steal from the other end (FIFO) of busy workers' deques.",
            "`ForkJoinPool.commonPool()` is shared by the whole JVM: parallel streams and `CompletableFuture` async methods with no executor. Its default parallelism is cores − 1 (the caller thread also helps).",
            "**Parallel streams** help for large, CPU-heavy, easily split sources (arrays, `ArrayList`, `IntStream.range`) with stateless, non-interfering operations. They hurt for small data, `LinkedList`, I/O, or order-sensitive ops.",
            "Never block (I/O, locks) inside common-pool tasks: it starves every other user of the pool."
          ],
          code: {
            src: `import java.util.concurrent.*;
import java.util.stream.*;

public class Main {
    static class SumTask extends RecursiveTask<Long> {
        static final int THRESHOLD = 10_000;
        final long[] a; final int lo, hi;
        SumTask(long[] a, int lo, int hi) { this.a = a; this.lo = lo; this.hi = hi; }

        @Override protected Long compute() {
            if (hi - lo <= THRESHOLD) {
                long s = 0;
                for (int i = lo; i < hi; i++) s += a[i];
                return s;
            }
            int mid = (lo + hi) >>> 1;
            SumTask left = new SumTask(a, lo, mid);
            left.fork();                                     // run asynchronously
            long right = new SumTask(a, mid, hi).compute();  // work on the other half ourselves
            return right + left.join();
        }
    }

    public static void main(String[] args) {
        long[] nums = LongStream.rangeClosed(1, 1_000_000).toArray();
        System.out.println(ForkJoinPool.commonPool().invoke(new SumTask(nums, 0, nums.length)));

        System.out.println(LongStream.rangeClosed(1, 1_000_000).parallel().sum());

        System.out.println(IntStream.rangeClosed(1, 5).parallel()
            .mapToObj(Integer::toString).collect(Collectors.joining(",")));   // order kept

        System.out.println(IntStream.range(0, 1000).parallel().filter(i -> i % 2 == 0).count());
    }
}`,
            out: `500000500000
500000500000
1,2,3,4,5
500`
          },
          tips: [
            "Run a parallel stream in a custom pool with `myPool.submit(() -> list.parallelStream()...).get()`. This relies on an implementation detail, but it is widely used.",
            "`forEach` on a parallel stream doesn't keep order; `forEachOrdered` and `collect` do (at some cost).",
            "Measure with JMH before parallelizing. For a few thousand elements, splitting and merging often cost more than they save."
          ],
          qa: [
            ["What is work stealing?", "Each `ForkJoinPool` worker has its own **double-ended queue**. A worker takes its own tasks from one end (LIFO, cache-friendly), and when it runs out it **steals** from the opposite end of another worker's deque. Big, older tasks get stolen, so load balances itself with little contention."],
            ["`ForkJoinPool` vs `ThreadPoolExecutor`?", "`ThreadPoolExecutor` has **one shared queue** and suits independent tasks like requests. `ForkJoinPool` has **per-worker deques with work stealing** and suits recursive CPU-bound tasks that spawn subtasks, because a worker waiting in `join()` can run other tasks instead of blocking."],
            ["When should you not use parallel streams?", "When data is small, the source splits badly (`LinkedList`, `Stream.iterate`), operations do I/O or blocking, lambdas have side effects on shared state, order matters and would need costly ordering, or you are inside a server where all requests share the **common pool**. Parallel streams are for big CPU-bound batch work."]
          ]
        },
        {
          id: "virtual-threads", t: "Virtual threads (Java 21), pinning & structured concurrency", level: "adv",
          tldr: "Virtual threads are cheap JVM-scheduled threads that unmount from their carrier while blocked, so plain blocking code scales to huge numbers of concurrent tasks.",
          points: [
            "**Final in Java 21** (JEP 444). Create with `Thread.ofVirtual().start(r)`, `Thread.startVirtualThread(r)` or `Executors.newVirtualThreadPerTaskExecutor()`.",
            "The JVM runs virtual threads on a small pool of **carrier** platform threads (a `ForkJoinPool`, about one per core). When a virtual thread blocks on I/O, `sleep` or a `j.u.c` lock, its stack is saved to the heap and the carrier runs another one.",
            "They make **I/O-bound** thread-per-request code scale without reactive callbacks. They do **not** make CPU-bound code faster.",
            "Don't **pool** them; create one per task. Limit access to scarce resources with a `Semaphore`, not a small pool.",
            "**Pinning**: in JDK 21–23 a virtual thread that blocks inside `synchronized` (or a native frame) stays stuck on its carrier. Fix there: use `ReentrantLock`. **JDK 24 (JEP 491)** removed pinning for `synchronized`; native/JNI frames still pin.",
            "**Structured concurrency** (`StructuredTaskScope`) treats a group of subtasks as one unit: if one fails, the others are cancelled, and none outlive the scope. It is still a **preview API** (preview since 21; the API was reshaped in JDK 25; sixth preview in JDK 26) and needs `--enable-preview`."
          ],
          table: {
            title: "Platform vs virtual threads",
            head: ["Aspect", "Platform thread", "Virtual thread"],
            rows: [
              ["Backed by", "One OS thread each", "Mounted on a carrier thread only while running"],
              ["Stack", "Fixed, reserved up front (~1 MB)", "Grows and shrinks on the heap"],
              ["Practical count", "Thousands", "Millions"],
              ["Creation cost", "High; pool them", "Tiny; never pool"],
              ["Daemon / priority", "Configurable", "Always daemon, normal priority"],
              ["Best for", "CPU-bound work, long-lived workers", "Blocking I/O, thread-per-request"]
            ]
          },
          code: [
            {
              title: "10,000 blocking tasks on virtual threads",
              src: `import java.time.Duration;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public class Main {
    public static void main(String[] args) throws Exception {
        AtomicInteger done = new AtomicInteger();
        try (ExecutorService exec = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 10_000; i++) {
                exec.submit(() -> {
                    Thread.sleep(Duration.ofMillis(50));   // unmounts; the carrier is freed
                    return done.incrementAndGet();
                });
            }
        }                                                  // close() waits for all tasks
        System.out.println(done.get() + " tasks finished");

        Thread vt = Thread.ofVirtual().name("vt-1").start(() -> { });
        vt.join();
        System.out.println(vt.getName() + " virtual=" + vt.isVirtual() + " daemon=" + vt.isDaemon());
        System.out.println("main virtual=" + Thread.currentThread().isVirtual());
    }
}`,
              out: `10000 tasks finished
vt-1 virtual=true daemon=true
main virtual=false`
            },
            {
              title: "Structured concurrency (PREVIEW, JDK 25+ API, needs --enable-preview)",
              src: `import java.util.concurrent.StructuredTaskScope;
import java.util.concurrent.StructuredTaskScope.Subtask;

// PREVIEW API: the shape changed in JDK 25 (StructuredTaskScope.open()) and may change again.
// Compile/run with: java --enable-preview --source 25 Main.java
Response handle(long id) throws InterruptedException {
    try (var scope = StructuredTaskScope.open()) {          // default: all must succeed
        Subtask<User> user = scope.fork(() -> findUser(id));
        Subtask<Order> order = scope.fork(() -> fetchOrder(id));
        scope.join();       // waits; if one subtask fails, the other is cancelled and join throws
        return new Response(user.get(), order.get());
    }                       // no subtask can outlive this block
}`
            }
          ],
          tips: [
            "Virtual threads don't need tuning for count, but downstream resources still do: 100k virtual threads can still exhaust a 20-connection DB pool. Pool **connections**, not threads.",
            "Pinning diagnostics: JFR records `jdk.VirtualThreadPinned` events. The old `-Djdk.tracePinnedThreads` flag was removed in JDK 24.",
            "Big ThreadLocal caches per thread were fine with 200 pool threads but are costly with a million virtual threads."
          ],
          qa: [
            ["What are virtual threads and how do they differ from platform threads?", "**Virtual threads** are `Thread` instances scheduled by the JVM, not the OS. Many of them share a few **carrier** platform threads. When one blocks on I/O, the JVM saves its stack to the heap and unmounts it, so the carrier serves another. They are cheap enough to create millions and to use one per request. Platform threads map 1:1 to OS threads and are expensive, so we pool them."],
            ["When do virtual threads not help?", "For **CPU-bound** work: there are still only as many carriers as cores, so throughput doesn't rise. They also don't help if the bottleneck is a downstream limit (DB pool, rate limit), and in JDK 21–23 code that blocks inside `synchronized` pins the carrier and can reduce throughput."],
            ["What is pinning and how do you avoid it?", "A virtual thread is **pinned** when it can't unmount while blocked, so it occupies its carrier. In JDK 21–23 that happened when blocking inside a `synchronized` block/method or in a native frame. The fix was to replace `synchronized` around blocking calls with `ReentrantLock`. **JDK 24 (JEP 491)** made `synchronized` virtual-thread friendly, so on 24+ only native frames (and a few class-init cases) still pin. Detect it with the JFR `jdk.VirtualThreadPinned` event."],
            ["What is structured concurrency and is it production-ready?", "It treats a group of concurrent subtasks as **one unit of work** with a clear scope: subtasks are forked inside a `StructuredTaskScope`, the parent waits in `join()`, failure of one can cancel the others, and nothing outlives the block, which also shows up nicely in thread dumps. It is still a **preview API** (since JDK 21, sixth preview in JDK 26), so it needs `--enable-preview` and may change. In production today most teams use `CompletableFuture` or executors for the same job."]
          ],
          hood: {
            impl: "A virtual thread is a `Continuation` plus a scheduler. Blocking calls in the JDK call `Continuation.yield`, which copies the stack frames to a heap object and frees the carrier.",
            diagram: `  Virtual threads (heap objects, millions possible)
   VT1   VT2   VT3   VT4   VT5   ...
    │     │           │
    │mount│ (VT3, VT5 parked: stacks saved in heap)
    ▼     ▼           ▼
  ┌──────────────────────────────────────────┐
  │ ForkJoinPool scheduler: carriers ≈ cores │
  │  [carrier-1]  [carrier-2]  [carrier-3]   │
  └──────────────────────────────────────────┘
    │   socket.read() blocks in VT1:
    │   1. VT1 stack frames copied to heap (unmount)
    │   2. carrier-1 picks the next runnable VT
    │   3. I/O ready → VT1 rescheduled on any carrier
  Pinned (JDK 21–23: blocking inside synchronized):
    VT stays mounted → carrier blocked → less parallelism`,
            points: [
              "Socket and file I/O, `sleep`, `BlockingQueue` and `j.u.c` locks were reworked to park the virtual thread instead of blocking the OS thread.",
              "The carrier pool's size defaults to the number of cores and can be tuned with `-Djdk.virtualThreadScheduler.parallelism`."
            ]
          }
        }
      ]
    }
  ]
});
