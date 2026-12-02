/* Dev Recall — Linux & Shell interview cheat sheet.
   Sources consulted: man7.org Linux man pages (proc, signal, fork, execve, bash, systemd, umask),
   freedesktop.org systemd docs, the Filesystem Hierarchy Standard, GNU Bash manual, kernel.org docs,
   and common question lists (InterviewBit, GeeksforGeeks, roadmap.sh DevOps/Linux).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. Bash snippets are illustrative and are not executed. */
DR.register({
  id: "linux",
  module: "devops",
  title: "Linux & Shell",
  sub: "Filesystem, permissions, processes, signals, pipes, text tools, networking and troubleshooting",
  lang: "bash",
  intro: "Linux questions show up in DevOps, SRE, backend and even frontend interviews. Interviewers check that you understand **how the system works** (inodes, permissions, processes, signals, file descriptors) and that you can **debug a real box** with the right commands: disk full, high CPU, port already in use, a slow server. Read the 15-minute revision first, then practise the troubleshooting scenarios out loud as if you were sharing your terminal.",
  quick: [
    "**Kernel** manages hardware, memory, processes and syscalls. The **shell** (bash, zsh) is a user program that reads commands. A **distro** is kernel + userland + package manager + defaults (Ubuntu, RHEL, Debian, Alpine).",
    "Boot: firmware (**BIOS/UEFI**) → bootloader (**GRUB**) → **kernel** + initramfs → **PID 1** (`systemd`) → targets and services.",
    "**Everything is a file**: regular files, directories, devices (`/dev/sda`), pipes, sockets and kernel views (`/proc`, `/sys`) all use the same open/read/write API.",
    "An **inode** holds metadata and block pointers, not the name. A **hard link** is another name for the same inode; a **symlink** is a small file that stores a path and can dangle.",
    "Permissions: `r=4 w=2 x=1` for user/group/other. `chmod 755` = `rwxr-xr-x`. New file mode = `666 & ~umask` (dirs `777 & ~umask`), so umask `022` gives `644`/`755`.",
    "**setuid** runs a binary as its owner (`passwd`), **setgid** on a dir makes new files inherit the group, the **sticky bit** on `/tmp` lets only owners delete their files.",
    "Every process has a **PID** and **PPID**. New processes are made by `fork()` (copy) then `exec()` (replace image). **Zombie** = exited but not reaped by parent; **orphan** = parent died, adopted by PID 1 / a subreaper.",
    "`SIGTERM` (15) asks politely and can be trapped; `SIGKILL` (9) and `SIGSTOP` cannot be caught. `SIGHUP` (1) = terminal closed, often reused to reload config. `kill` sends `SIGTERM` by default.",
    "fd 0 = stdin, 1 = stdout, 2 = stderr. `cmd > f 2>&1` sends both to `f`; `2>&1 > f` does **not** (order matters). `>/dev/null` discards.",
    "A **pipe** connects stdout of one process to stdin of the next; all stages run **concurrently**. `$?` is the last command's exit code; `set -o pipefail` makes a pipeline fail if any stage fails.",
    "Text toolkit: `grep` (filter lines), `sed` (edit stream), `awk` (columns and logic), `cut`, `sort | uniq -c | sort -rn` (top-N), `wc -l`, `xargs` (args from stdin), `find`, `tail -f`.",
    "`systemctl start|stop|restart|enable|status <unit>`; logs with `journalctl -u <unit> -f`. `enable` = start at boot; `start` = start now.",
    "**Load average** is the 1/5/15-minute average of runnable + uninterruptible (D state) tasks. Compare it to the CPU count; on Linux high load can mean I/O wait, not just CPU.",
    "`free -h`: look at **available**, not free. Linux uses spare RAM for page cache. When memory runs out the **OOM killer** kills the process with the highest `oom_score`.",
    "Disk full? `df -h` (space) and `df -i` (inodes), then `du -sh * | sort -h`. Space not freed after `rm`? A process still holds the deleted file open: `lsof +L1`.",
    "Port in use? `ss -ltnp | grep :8080` or `lsof -i :8080`. Scripts should start with `#!/usr/bin/env bash` and `set -euo pipefail`, and always **quote variables**: `\"$var\"`."
  ],
  groups: [
    {
      g: "Foundations: kernel, boot & filesystem",
      items: [
        {
          id: "kernel-shell-distro", t: "Kernel vs shell vs distro (and package managers)", level: "basic",
          tldr: "The kernel runs the hardware, the shell is just a program you type into, and a distro packages both with tools and a package manager.",
          points: [
            "The **kernel** is the core of the OS. It runs in privileged mode and manages CPU scheduling, memory, devices, filesystems and networking. Programs reach it through **system calls** (`open`, `read`, `fork`, `execve`).",
            "**User space** is everything else: the shell, coreutils (`ls`, `cp`), daemons and your apps. A bug in user space crashes one process; a kernel bug can crash the machine.",
            "The **shell** is a command interpreter: it parses your line, expands variables and globs, sets up redirections and pipes, and then forks and execs programs. bash, zsh, sh (dash on Debian/Ubuntu) and fish are shells.",
            "A **distribution** bundles the Linux kernel, GNU or BusyBox userland, an init system, a package manager and default configs. Examples: Debian/Ubuntu (`apt`, `.deb`), RHEL/Fedora/Rocky (`dnf`, `.rpm`), Alpine (`apk`, musl libc, popular in containers).",
            "Package managers resolve **dependencies**, verify signatures and track installed files. Low-level tools (`dpkg`, `rpm`) install a single file without dependency resolution."
          ],
          table: {
            title: "apt vs dnf cheat sheet",
            head: ["Task", "Debian / Ubuntu", "RHEL / Fedora"],
            rows: [
              ["Refresh package index", "`apt update`", "`dnf makecache` (dnf also refreshes automatically)"],
              ["Upgrade everything", "`apt upgrade`", "`dnf upgrade`"],
              ["Install / remove", "`apt install nginx` / `apt remove nginx`", "`dnf install nginx` / `dnf remove nginx`"],
              ["Search", "`apt search redis`", "`dnf search redis`"],
              ["Which package owns a file?", "`dpkg -S /usr/bin/curl`", "`rpm -qf /usr/bin/curl`"],
              ["List files of a package", "`dpkg -L curl`", "`rpm -ql curl`"]
            ]
          },
          code: {
            title: "Who am I running on?",
            src: `uname -r                 # kernel release, e.g. 6.8.0-45-generic
cat /etc/os-release      # distro name and version
echo "$SHELL"            # your login shell
echo "$0"                # the shell running right now
ps -p $$ -o comm=        # same, from the process table
type ls cd               # ls is a binary (or alias), cd is a shell builtin`
          },
          tips: [
            "`apt update` only refreshes the package list; it does not upgrade anything. Forgetting it in a Dockerfile gives 404s on stale package URLs.",
            "`cd`, `export` and `source` must be **builtins**: a child process cannot change the parent shell's directory or environment."
          ],
          qa: [
            ["What is the difference between the kernel and the shell?", "The **kernel** is the privileged core that talks to hardware and provides system calls. The **shell** is an ordinary user-space program that reads commands, expands them and asks the kernel (via `fork`/`execve`) to run programs. You can swap bash for zsh without touching the kernel."],
            ["What does a system call do, and how can you see them?", "A **system call** is the controlled entry point from user space into the kernel, for example `open`, `read`, `write`, `fork`, `mmap`. The CPU switches to kernel mode, the kernel does the work and returns. `strace -p <pid>` or `strace cmd` shows them live; it is a great tool for “why is this process stuck?”."],
            ["Why is `cd` a shell builtin and not a program?", "The working directory belongs to a process. A separate `cd` program would change **its own** directory and then exit, leaving the shell unchanged. So `cd`, `export`, `source` and `exit` are **builtins** that run inside the shell process."]
          ]
        },
        {
          id: "boot-process", t: "Boot process: firmware → GRUB → kernel → systemd", level: "mid",
          tldr: "Firmware finds a bootloader, the bootloader loads the kernel and initramfs, the kernel mounts root and starts PID 1, and systemd brings up services.",
          points: [
            "**BIOS** (legacy) runs POST and loads the first 512-byte sector (MBR). **UEFI** reads a FAT-formatted **EFI System Partition** and runs a `.efi` bootloader directly; it supports GPT disks over 2 TB and Secure Boot.",
            "The **bootloader** (GRUB2, systemd-boot) shows a menu, loads the **kernel image** (`vmlinuz`) and the **initramfs** into memory and passes the kernel command line (`root=`, `quiet`, ...).",
            "The **kernel** decompresses itself, initialises CPU, memory and drivers, and unpacks the **initramfs**: a tiny root filesystem with the drivers and tools needed to find the real root (LVM, RAID, encryption).",
            "The real root filesystem is mounted and the kernel starts **PID 1**: `/sbin/init`, which is **systemd** on almost all modern distros (SysV init and OpenRC still exist).",
            "systemd reads unit files and starts services in parallel to reach the **default target** (`multi-user.target` for servers, `graphical.target` for desktops). Targets replaced the old **runlevels**."
          ],
          table: {
            head: ["Stage", "Lives in", "Job"],
            rows: [
              ["Firmware (BIOS/UEFI)", "Motherboard flash", "POST, find a boot device"],
              ["Bootloader (GRUB2)", "MBR or EFI partition, `/boot`", "Load kernel + initramfs, pass cmdline"],
              ["Kernel", "`/boot/vmlinuz-*`", "Init hardware, mount root, start PID 1"],
              ["initramfs", "`/boot/initrd.img-*` or `initramfs-*.img`", "Early drivers to reach the real root"],
              ["Init (systemd)", "`/sbin/init` → systemd", "Mount fstab, start units, reach target"]
            ]
          },
          code: {
            src: `systemd-analyze                 # time spent in firmware, loader, kernel, userspace
systemd-analyze blame | head    # slowest units
systemctl get-default           # e.g. multi-user.target
cat /proc/cmdline               # kernel command line passed by GRUB
dmesg -T | less                 # kernel ring buffer (driver messages)
journalctl -b -p err            # errors from the current boot`
          },
          tips: [
            "If the kernel cannot mount root you see a **kernel panic** or drop into an initramfs shell; usually a wrong `root=` UUID or missing driver in the initramfs.",
            "Runlevel 3 ≈ `multi-user.target`, runlevel 5 ≈ `graphical.target`, single-user ≈ `rescue.target`."
          ],
          qa: [
            ["Walk me through the Linux boot process.", "Power on → **firmware** (BIOS or UEFI) runs POST and finds a boot device → the **bootloader** (GRUB) loads the kernel and initramfs → the **kernel** initialises hardware, uses the initramfs to find and mount the real root filesystem → it starts **PID 1**, which is systemd → systemd mounts filesystems from `/etc/fstab` and starts units in parallel until it reaches the default target, then you get a login prompt."],
            ["Difference between BIOS and UEFI?", "**BIOS** is the legacy firmware: 16-bit, boots from the 512-byte MBR, limited to MBR partition tables (2 TB). **UEFI** is the modern replacement: it reads a FAT **EFI System Partition**, runs `.efi` loaders directly, supports GPT, large disks and **Secure Boot**."],
            ["What is PID 1 and why is it special?", "**PID 1** is the first user-space process (systemd). It starts and supervises everything else, **adopts orphaned processes** and must reap them. The kernel does not install default signal actions for it, so a PID 1 that does not handle `SIGTERM` ignores it, which is why containers use `tini` or `--init`. If PID 1 dies, the kernel panics."]
          ],
          hood: {
            impl: "Each stage loads the next one into memory and jumps to it, handing over a little state (the kernel cmdline, the initramfs, the root device).",
            diagram: `┌──────────┐   ┌──────────┐   ┌──────────────┐   ┌─────────────┐
│ UEFI/BIOS│──▶│  GRUB2   │──▶│ kernel       │──▶│ initramfs   │
│ POST     │   │ menu,    │   │ vmlinuz:     │   │ load disk   │
│ find disk│   │ cmdline  │   │ drivers, MM  │   │ drivers,LVM │
└──────────┘   └──────────┘   └──────────────┘   └──────┬──────┘
                                                        │ switch_root
                                                        ▼
┌──────────────────────┐   ┌──────────────────┐   ┌─────────────┐
│ multi-user.target    │◀──│ systemd units    │◀──│ PID 1:      │
│ sshd, nginx, getty   │   │ (parallel, deps) │   │ systemd     │
└──────────────────────┘   └──────────────────┘   └─────────────┘`,
            points: [
              "Secure Boot verifies signatures on the bootloader and kernel before running them.",
              "systemd orders units with `After=`/`Before=` and pulls them in with `Wants=`/`Requires=`; independent units start in parallel."
            ]
          }
        },
        {
          id: "filesystem-hierarchy", t: "Filesystem hierarchy & “everything is a file”", level: "basic",
          tldr: "One tree rooted at `/`; each top-level directory has a job, and devices, processes and kernel settings appear as files.",
          points: [
            "There are no drive letters. Every disk is **mounted** somewhere in a single tree starting at `/`.",
            "**Everything is a file**: regular files, directories, block and character devices (`/dev/sda`, `/dev/null`), named pipes, sockets and symlinks. The same `open/read/write/close` calls work on all of them.",
            "`/proc` and `/sys` are **virtual filesystems** created by the kernel in memory. `/proc/<pid>/` shows each process; `/proc/meminfo`, `/proc/cpuinfo` show system state; `/sys` exposes devices and drivers.",
            "`/tmp` is for short-lived files (often a `tmpfs` in RAM, cleared on reboot). `/var` holds data that changes: logs, caches, spools, databases.",
            "File types appear as the first character of `ls -l`: `-` file, `d` dir, `l` symlink, `c` char device, `b` block device, `p` pipe, `s` socket."
          ],
          table: {
            title: "Directories interviewers ask about",
            head: ["Path", "Contains", "Example"],
            rows: [
              ["`/etc`", "System-wide config (text files)", "`/etc/passwd`, `/etc/fstab`, `/etc/ssh/sshd_config`"],
              ["`/var`", "Variable data: logs, caches, spools", "`/var/log/syslog`, `/var/lib/docker`"],
              ["`/proc`", "Virtual: processes and kernel state", "`/proc/1/status`, `/proc/loadavg`"],
              ["`/sys`", "Virtual: devices, drivers, kernel tunables", "`/sys/class/net/eth0/`"],
              ["`/dev`", "Device files", "`/dev/null`, `/dev/sda1`, `/dev/urandom`"],
              ["`/tmp`", "Temporary files, world-writable + sticky", "Cleared on reboot on many systems"],
              ["`/home`, `/root`", "User homes; root's home", "`/home/alice/.bashrc`"],
              ["`/usr/bin`, `/usr/lib`", "Installed programs and libraries", "`/bin` is a symlink to `/usr/bin` on modern distros"],
              ["`/opt`, `/usr/local`", "Add-on software, locally built software", "`/opt/vendor-app`"],
              ["`/boot`", "Kernel, initramfs, GRUB files", "`/boot/vmlinuz-*`"]
            ]
          },
          code: {
            src: `cat /proc/loadavg          # 0.42 0.35 0.30 1/512 12345
cat /proc/$$/status | head # info about this shell process
ls -l /proc/$$/fd          # open file descriptors of this shell
ls -l /dev/null /dev/sda   # crw-rw-rw- ... (c = char), brw-rw---- ... (b = block)
echo hello > /dev/null     # the "black hole" device
head -c 16 /dev/urandom | base64
cat /sys/class/net/*/address   # MAC addresses via sysfs`
          },
          tips: [
            "`/proc/sys/...` values can be changed at runtime with `sysctl` (e.g. `sysctl net.ipv4.ip_forward=1`); persist them in `/etc/sysctl.d/`.",
            "Do not put important data in `/tmp`; it may be a RAM-backed `tmpfs` and is cleaned on reboot."
          ],
          qa: [
            ["What does “everything is a file” mean in Linux?", "Most resources are exposed through the **file API**: devices in `/dev`, processes in `/proc`, kernel settings in `/sys`, plus pipes and sockets. So the same tools (`cat`, `echo >`, redirection) and the same syscalls work on all of them, which makes the system very composable."],
            ["What is `/proc` and is it on disk?", "`/proc` is a **virtual filesystem** (procfs) generated by the kernel on demand; nothing is stored on disk and most files report size 0. It shows per-process info (`/proc/<pid>/cmdline`, `fd/`, `status`) and system info (`meminfo`, `loadavg`). Tools like `ps`, `top` and `free` just read it."],
            ["Difference between `/etc`, `/var` and `/usr`?", "`/etc` holds **configuration** for the host. `/usr` holds **installed software** that is read-only in normal operation and shared by package updates. `/var` holds **data that changes at runtime**: logs, caches, mail spools, databases. That split lets you mount `/usr` read-only and size `/var` separately."]
          ]
        },
        {
          id: "inodes-links", t: "Inodes, hard links & soft links", level: "mid",
          tldr: "A directory maps names to inode numbers; a hard link is another name for an inode, a symlink is a separate file that stores a path.",
          points: [
            "An **inode** stores file metadata: type, permissions, owner, size, timestamps (atime/mtime/ctime), **link count** and pointers to data blocks. It does **not** store the file name.",
            "A **directory** is a table of `name → inode number` entries. `ls -i` shows inode numbers; `stat file` shows everything in the inode.",
            "A **hard link** (`ln a b`) adds another directory entry pointing at the **same inode**. Data is freed only when the link count reaches 0 **and** no process has the file open.",
            "A **symbolic (soft) link** (`ln -s target link`) is its own inode whose content is a **path**. It can cross filesystems and point to directories, but it breaks (dangles) if the target moves.",
            "Filesystems have a fixed number of inodes. Millions of tiny files can exhaust them: `df -i` shows 100% while `df -h` still shows free space."
          ],
          table: {
            head: ["", "Hard link", "Soft (symbolic) link"],
            rows: [
              ["Points to", "Same inode", "A path (text)"],
              ["Own inode?", "No, shares it", "Yes"],
              ["Cross filesystems?", "No", "Yes"],
              ["Link to directory?", "No (only `.` and `..` by the system)", "Yes"],
              ["Target deleted", "Data still there via this name", "Link dangles (broken)"],
              ["`ls -l` shows", "Normal file, link count > 1", "`l` type and `link -> target`"]
            ]
          },
          code: {
            src: `echo hi > a.txt
ln a.txt hard.txt          # hard link: same inode
ln -s a.txt soft.txt       # symlink: new inode storing "a.txt"
ls -li a.txt hard.txt soft.txt
# 1234 -rw-r--r-- 2 me me  3 ... a.txt
# 1234 -rw-r--r-- 2 me me  3 ... hard.txt
# 5678 lrwxrwxrwx 1 me me  5 ... soft.txt -> a.txt
rm a.txt
cat hard.txt               # hi   (inode still has 1 link)
cat soft.txt               # cat: soft.txt: No such file or directory
readlink -f soft.txt       # resolve a symlink to its full path
df -i /                    # inode usage per filesystem`
          },
          tips: [
            "`rm` is really **unlink**: it removes a name. Space is freed only when no names and no open file descriptors remain.",
            "`mv` within the same filesystem only renames a directory entry (fast, inode unchanged). Across filesystems it copies and deletes.",
            "`ctime` is **change time** of the inode (permissions, owner, links), not creation time. Some filesystems also store a birth time (`stat` shows `Birth`)."
          ],
          qa: [
            ["What is an inode?", "An **inode** is the on-disk structure that describes a file: type, mode, owner, size, timestamps, link count and where the data blocks are. The name lives in the directory entry, not in the inode, which is why one inode can have several names (hard links)."],
            ["Difference between a hard link and a soft link?", "A **hard link** is a second directory entry for the same inode; both names are equal and the data survives until the last link is removed. It cannot cross filesystems or point to a directory.\nA **soft link** is a separate small file containing a path. It can point anywhere, including directories and other filesystems, but it breaks if the target is moved or deleted."],
            ["`df` says the disk has free space but you get “No space left on device”. Why?", "Most likely the filesystem ran out of **inodes**; check `df -i`. It happens with millions of small files (cache, session files, mail queue). Find the directory with `find / -xdev -type d -size +1M` or count files per directory, then clean up. Another cause is a full reserved area or quota."]
          ],
          hood: {
            impl: "Path lookup walks directory entries to an inode number, then reads the inode to find data blocks.",
            diagram: `directory /home/me              inode table             data blocks
┌───────────┬───────┐        ┌─────────────────┐      ┌────────┐
│ a.txt     │ 1234 ─┼───┬───▶│ #1234 file      │─────▶│ "hi\\n" │
│ hard.txt  │ 1234 ─┼───┘    │ mode 644 links=2│      └────────┘
│ soft.txt  │ 5678 ─┼───┐    ├─────────────────┤      ┌────────┐
└───────────┴───────┘   └───▶│ #5678 symlink   │─────▶│"a.txt" │
                             │ links=1         │      └────────┘
                             └─────────────────┘`,
            points: [
              "Following `soft.txt` means reading the stored path `a.txt` and doing a new lookup, so it fails once that name is gone.",
              "Open files are tracked by the kernel's open-file table; an unlinked but open inode keeps its blocks until the last fd closes."
            ]
          }
        }
      ]
    },
    {
      g: "Permissions, users & sudo",
      items: [
        {
          id: "permissions", t: "File permissions: rwx, octal, chmod, chown", level: "basic",
          tldr: "Each file has an owner, a group and three rwx triplets (user, group, other) that are often written as octal digits.",
          points: [
            "`ls -l` shows `-rwxr-x---`: type, then **user**, **group**, **other** triplets. Digits: `r=4`, `w=2`, `x=1`, so `rwx=7`, `r-x=5`, `r--=4`.",
            "On **files**: r = read content, w = modify content, x = execute. On **directories**: r = list names, w = create/delete/rename entries, x = enter (`cd`) and access entries by name.",
            "Deleting a file needs **w + x on the directory**, not write on the file itself.",
            "`chmod 640 f` (octal) or `chmod u+x,g-w,o= f` (symbolic). `chmod -R` recurses. `chown user:group f` changes owner and group (`chown` needs root); `chgrp` changes only the group.",
            "The kernel checks **one** class only: if you are the owner, owner bits apply (even if group bits are more generous); else if in the group, group bits; else other. root bypasses most checks."
          ],
          table: {
            title: "Common modes",
            head: ["Octal", "Symbolic", "Typical use"],
            rows: [
              ["`755`", "`rwxr-xr-x`", "Programs, scripts, public directories"],
              ["`644`", "`rw-r--r--`", "Normal files, configs"],
              ["`600`", "`rw-------`", "Secrets, SSH private keys"],
              ["`700`", "`rwx------`", "`~/.ssh`, private directories"],
              ["`777`", "`rwxrwxrwx`", "Almost always a mistake"]
            ]
          },
          code: [
            {
              title: "Octal ↔ rwx conversion (Python)", lang: "py",
              src: `import stat

def to_rwx(octal):
    bits = "rwxrwxrwx"
    n = int(octal, 8)
    return "".join(b if n & (1 << (8 - i)) else "-" for i, b in enumerate(bits))

def to_octal(rwx):
    out = ""
    for i in range(0, 9, 3):
        part = rwx[i:i + 3]
        out += str((part[0] == "r") * 4 + (part[1] == "w") * 2 + (part[2] == "x") * 1)
    return out

for mode in ["755", "644", "600", "700", "777"]:
    print(mode, to_rwx(mode))
print(to_octal("rw-r-----"))
print(stat.filemode(stat.S_IFREG | 0o640))
print(stat.filemode(stat.S_IFDIR | 0o755))`,
              out: `755 rwxr-xr-x
644 rw-r--r--
600 rw-------
700 rwx------
777 rwxrwxrwx
640
-rw-r-----
drwxr-xr-x`
            },
            {
              title: "chmod / chown in practice",
              src: `chmod 755 deploy.sh          # rwxr-xr-x
chmod u+x,go-w deploy.sh     # symbolic: add x for user, remove w for group+other
chmod -R g+rX shared/        # capital X: x only on dirs (and already-executable files)
sudo chown -R app:app /srv/app
stat -c '%a %U:%G %n' deploy.sh   # 755 me:me deploy.sh (GNU stat)
namei -l /srv/app/config.yml      # permissions of every directory on the path`
            }
          ],
          tips: [
            "“Permission denied” on a file you can read? Check **every parent directory** needs `x`. `namei -l path` shows them all.",
            "Never fix a permission problem with `chmod 777`. Fix the owner/group or add the user to the right group.",
            "Fine-grained extra rules use **ACLs** (`setfacl`/`getfacl`); a `+` at the end of `ls -l` modes means an ACL is present."
          ],
          qa: [
            ["What do r, w and x mean on a directory?", "**r** lets you list the names in it, **w** lets you create, delete and rename entries (combined with x), and **x** lets you enter it and access files by name. A directory with `x` but no `r` lets you open a file if you know its exact name but not list the contents."],
            ["Can a user delete a file they don't have write permission on?", "Yes. Deleting changes the **directory**, not the file. If they have write + execute on the directory, they can remove the file (`rm` will ask for confirmation for a write-protected file). The **sticky bit** on the directory is what prevents this, as on `/tmp`."],
            ["How does Linux decide which permission triplet applies?", "It picks **one** class in order: owner, then group, then other, and stops at the first match. So if a file is `047` and you own it, you get **no** access even though “other” has rwx. root (or a process with `CAP_DAC_OVERRIDE`) skips these checks."]
          ]
        },
        {
          id: "umask-special-bits", t: "umask, setuid, setgid & sticky bit", level: "adv",
          tldr: "umask removes bits from default modes; setuid/setgid change who a program runs as, and the sticky bit protects shared directories.",
          points: [
            "Programs create files asking for `666` and directories asking for `777`. The process **umask** clears bits: mode = requested `& ~umask`. umask `022` → `644`/`755`; `077` → `600`/`700`.",
            "umask is **per process** and inherited by children. Set it in shell startup files, in a service (`UMask=` in a systemd unit) or with the `umask` builtin.",
            "**setuid** (`4xxx`, `s` in user x slot): the program runs with the **file owner's** effective UID. `/usr/bin/passwd` is setuid root so users can update `/etc/shadow`. Linux ignores setuid on scripts.",
            "**setgid** (`2xxx`): on a file it runs with the file's group; on a **directory** new files inherit the directory's group, great for shared team folders.",
            "**sticky bit** (`1xxx`, `t` in other x slot): in a world-writable directory like `/tmp` (`1777`), only the file owner, dir owner or root can delete or rename a file.",
            "A capital `S` or `T` means the special bit is set but the matching x bit is **not**, which is usually a mistake."
          ],
          code: {
            title: "umask math and special bits (Python)", lang: "py",
            src: `import stat

def apply_umask(base, umask):
    return base & ~umask

for um in (0o022, 0o002, 0o077):
    f = apply_umask(0o666, um)
    d = apply_umask(0o777, um)
    print(f"umask {um:03o}: file {f:03o} {stat.filemode(stat.S_IFREG | f)}"
          f"  dir {d:03o} {stat.filemode(stat.S_IFDIR | d)}")

print(stat.filemode(stat.S_IFREG | stat.S_ISUID | 0o755))  # /usr/bin/passwd
print(stat.filemode(stat.S_IFDIR | stat.S_ISGID | 0o775))  # shared team dir
print(stat.filemode(stat.S_IFDIR | stat.S_ISVTX | 0o777))  # /tmp
print(stat.filemode(stat.S_IFREG | stat.S_ISUID | 0o644))  # setuid without x`,
            out: `umask 022: file 644 -rw-r--r--  dir 755 drwxr-xr-x
umask 002: file 664 -rw-rw-r--  dir 775 drwxrwxr-x
umask 077: file 600 -rw-------  dir 700 drwx------
-rwsr-xr-x
drwxrwsr-x
drwxrwxrwt
-rwSr--r--`
          },
          table: {
            head: ["Bit", "Octal", "On a file", "On a directory"],
            rows: [
              ["setuid", "`4000`", "Run as file owner", "Ignored on Linux"],
              ["setgid", "`2000`", "Run as file group", "New files inherit dir group"],
              ["sticky", "`1000`", "Ignored on Linux", "Only owner can delete/rename entries"]
            ]
          },
          tips: [
            "umask is **not** subtraction: `666 - 033` would be `633`, but `666 & ~033` is `644`. The two only agree when no bits overlap oddly.",
            "Audit setuid binaries with `find / -perm -4000 -type f 2>/dev/null`. Unknown setuid-root binaries are a classic privilege-escalation path.",
            "Mount options `nosuid` and `noexec` (common on `/tmp`) disable setuid and execution on that filesystem."
          ],
          qa: [
            ["What is umask and how is the final permission computed?", "The **umask** is a per-process mask of bits to remove from newly created files. The program requests a mode (usually `666` for files, `777` for dirs) and the kernel applies `mode & ~umask`. With umask `022`, files become `644` and directories `755`. Note new files never get x by default, because the requested mode has none."],
            ["Explain setuid with an example.", "**setuid** makes an executable run with the **owner's** effective user ID instead of the caller's. `passwd` is owned by root and setuid, so a normal user can run it and it can write `/etc/shadow`. The program itself is trusted to only change the caller's own password. That is why setuid programs must be very carefully written."],
            ["How would you set up a shared folder for a team?", "Create a group, `chgrp team /srv/shared`, then `chmod 2770 /srv/shared`. The **setgid** bit makes new files inherit the `team` group, and a umask of `002` for the members (or a default ACL with `setfacl -d -m g:team:rwx`) keeps files group-writable."]
          ]
        },
        {
          id: "users-sudo", t: "Users, groups & sudo", level: "basic",
          tldr: "Users and groups are numbers (UID/GID) mapped to names in /etc files; sudo lets allowed users run commands as root with an audit trail.",
          points: [
            "The kernel only knows **UIDs and GIDs**. Names come from `/etc/passwd` (user, UID, GID, home, shell) and `/etc/group`. Password hashes live in `/etc/shadow` (readable only by root).",
            "**root** is UID 0. System/service accounts usually have UIDs below 1000 and a shell of `/usr/sbin/nologin`.",
            "Each user has one **primary group** (used for new files) and any number of **supplementary groups**. `id` shows them.",
            "`useradd -m -s /bin/bash alice`, `passwd alice`, `usermod -aG docker alice` (the `-a` matters: without it you **replace** all supplementary groups).",
            "**sudo** runs a command as another user (root by default) after checking `/etc/sudoers` and `/etc/sudoers.d/`. Always edit them with `visudo`, which syntax-checks before saving.",
            "`su -` switches to another user and needs **their** password; `sudo` needs **your** password and logs every command."
          ],
          code: {
            src: `id                          # uid=1000(alice) gid=1000(alice) groups=1000(alice),27(sudo)
getent passwd alice         # alice:x:1000:1000:Alice:/home/alice:/bin/bash
sudo useradd -m -s /bin/bash bob
sudo usermod -aG docker bob # bob must log in again to get the new group
sudo -l                     # what am I allowed to run?
sudo -u postgres psql       # run as another user
sudo -i                     # root login shell
# /etc/sudoers.d/deploy  (edit with: sudo visudo -f /etc/sudoers.d/deploy)
# deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart myapp`
          },
          tips: [
            "Group changes apply to **new** login sessions. Use `newgrp docker` or log out and in again.",
            "A syntax error in sudoers can lock everyone out of sudo. That is why `visudo` exists.",
            "Membership in the `docker` group is effectively root, because you can mount `/` into a container."
          ],
          qa: [
            ["Difference between `su` and `sudo`?", "`su` switches to another user (root by default) and asks for **that user's** password, giving a full shell. `sudo` runs a single command as another user, asks for **your own** password, is controlled per user and per command by `/etc/sudoers`, and **logs** every use. sudo is preferred because you don't share the root password and you get an audit trail."],
            ["Where are users and passwords stored?", "`/etc/passwd` holds user name, UID, primary GID, comment, home and shell; it is world-readable. The **password hashes** are in `/etc/shadow`, readable only by root, along with password ageing data. Groups are in `/etc/group`. With LDAP/SSSD, `getent passwd` shows users from all sources."],
            ["How do you give a user permission to restart one service without full root?", "Add a sudoers rule with `visudo -f /etc/sudoers.d/app`: `deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart myapp`. That follows **least privilege**: only that exact command is allowed, with full logging."]
          ]
        }
      ]
    },
    {
      g: "Processes, signals & services",
      items: [
        {
          id: "processes", t: "Processes: PID, PPID, states, ps & top", level: "basic",
          tldr: "A process is a running program with a PID, a parent, an owner, open files and a state; ps takes a snapshot and top watches live.",
          points: [
            "Every process has a **PID**, a parent **PPID**, a UID, a working directory, an environment, open file descriptors and a state. All of it is visible in `/proc/<pid>/`.",
            "**Threads** are tasks that share memory with their process; in Linux they are also scheduled entities with their own TID (`ps -L`, `top -H`).",
            "States (`STAT` column): **R** running/runnable, **S** interruptible sleep (waiting for an event), **D** uninterruptible sleep (usually disk or NFS I/O), **T** stopped, **Z** zombie.",
            "`ps aux` (BSD style) or `ps -ef` (System V) list all processes. `ps -o pid,ppid,stat,%cpu,%mem,cmd --sort=-%cpu` builds a custom view. `pstree -p` shows the tree.",
            "`top` refreshes live: press `P` (sort by CPU), `M` (by memory), `1` (per-CPU), `k` (kill). **htop** is a friendlier version with a tree view and mouse support.",
            "**Nice** values (-20 to 19) influence CPU priority: higher nice = lower priority. `nice -n 10 cmd`, `renice 5 -p PID`. Only root can lower nice."
          ],
          table: {
            title: "Reading top's header",
            head: ["Field", "Meaning", "Worry when"],
            rows: [
              ["`load average`", "1/5/15 min runnable + D-state tasks", "Above CPU count for a while"],
              ["`us` / `sy`", "CPU in user code / kernel", "`sy` high: syscalls, context switches"],
              ["`wa`", "CPU idle waiting for I/O", "High: disk or network storage bottleneck"],
              ["`st`", "Time stolen by the hypervisor", "High on a VM: noisy neighbour, undersized"],
              ["`RES` / `VIRT`", "Resident RAM / virtual address space", "RES keeps growing: leak"]
            ]
          },
          code: {
            src: `ps aux | head -3
# USER  PID %CPU %MEM    VSZ   RSS TTY STAT START TIME COMMAND
# root    1  0.0  0.1 168000 12000 ?   Ss   09:00 0:02 /sbin/init
ps -eo pid,ppid,user,stat,%cpu,%mem,cmd --sort=-%cpu | head   # top CPU users
pgrep -a nginx                # PIDs + command lines matching "nginx"
pstree -p $$                  # process tree from this shell
top -o %MEM                   # sort by memory (procps-ng top)
cat /proc/1234/status | grep -E 'State|PPid|VmRSS|Threads'`
          },
          tips: [
            "`VIRT` is reserved address space and is often huge; `RES`/`RSS` is what is actually in RAM.",
            "Processes in **D** state cannot be killed until the I/O returns (even with `SIGKILL`). Many D tasks usually means a storage or NFS problem.",
            "`%CPU` in `top` can exceed 100% for multi-threaded processes (100% = one full core)."
          ],
          qa: [
            ["What is the difference between a process and a thread?", "A **process** has its own address space, file table and resources. **Threads** live inside a process and share its memory and open files, but each has its own stack, registers and TID. Threads are cheaper to create and communicate through shared memory, but a bug in one can corrupt the whole process. In Linux both are “tasks” created by `clone()` with different sharing flags."],
            ["What are the process states in Linux?", "**R** running or ready to run, **S** interruptible sleep (waiting for input, timer, lock), **D** uninterruptible sleep (in the kernel waiting for I/O, cannot be signalled), **T** stopped (Ctrl+Z or `SIGSTOP`) or traced, and **Z** zombie (exited, waiting for the parent to read its exit status)."],
            ["`ps aux` vs `ps -ef`?", "Same information in two traditions: `aux` is **BSD** syntax and shows %CPU, %MEM, VSZ, RSS and STAT; `-ef` is **System V** syntax and shows UID, PID, **PPID**, start time and full command. Use `-ef` when you need parents, `aux` for resource usage, or `-eo` to choose columns."]
          ]
        },
        {
          id: "fork-exec-zombies", t: "fork/exec, zombies & orphans", level: "adv",
          tldr: "New programs start with fork (clone the parent) plus exec (replace the image); a dead child stays a zombie until its parent calls wait().",
          points: [
            "`fork()` creates a child that is a near-copy of the parent. Memory is shared **copy-on-write**, so fork is cheap. It returns `0` in the child and the child's PID in the parent.",
            "`execve()` replaces the current process image with a new program. The PID stays the same, and open fds (without close-on-exec) are inherited. That is how the shell sets up redirections before running a command.",
            "When a child exits, the kernel keeps a tiny entry with its **exit status** until the parent calls `wait()`/`waitpid()`. Until then it is a **zombie** (`Z`, `<defunct>`). Zombies use no memory or CPU, just a PID slot.",
            "An **orphan** is a child whose parent died first. It is **re-parented** to PID 1 (or the nearest *subreaper*, like systemd user managers), which reaps it when it exits.",
            "You **cannot kill a zombie**: it is already dead. Fix or kill the **parent**, so PID 1 adopts the zombie and reaps it.",
            "`exec cmd` in a shell script replaces the shell with `cmd` (no extra process). Docker entrypoint scripts use `exec \"$@\"` so the app becomes PID 1 and receives signals."
          ],
          table: {
            head: ["", "Zombie", "Orphan"],
            rows: [
              ["What happened", "Child exited, parent hasn't called wait()", "Parent exited, child still running"],
              ["Still running?", "No", "Yes"],
              ["Uses resources", "Only a PID / process table slot", "Normal resources"],
              ["Fix", "Parent must reap; kill/fix the parent", "Nothing; PID 1 adopts and reaps it"],
              ["Seen as", "`Z` state, `<defunct>`", "PPID becomes 1 (or a subreaper)"]
            ]
          },
          code: {
            title: "How the shell runs `ls > out.txt` (pseudo-C)",
            lang: "text",
            src: `pid = fork();                     // duplicate the shell
if (pid == 0) {                   // ---- child ----
    fd = open("out.txt", O_WRONLY|O_CREAT|O_TRUNC, 0666);
    dup2(fd, 1);                  // stdout now points to out.txt
    close(fd);
    execvp("ls", argv);           // become ls; fd 1 is inherited
    _exit(127);                   // only reached if exec failed
}
waitpid(pid, &status, 0);         // ---- parent: reap child, read $?`
          },
          tips: [
            "Find zombies and their parents: `ps -eo pid,ppid,stat,cmd | awk '$3 ~ /Z/'`.",
            "Thousands of zombies can exhaust `pid_max` and block new processes. The root cause is always a parent that ignores `SIGCHLD`/never waits.",
            "In containers, a PID 1 that is your app (not an init) may never reap orphaned grandchildren. Use `docker run --init` or `tini`."
          ],
          qa: [
            ["Explain fork and exec.", "`fork()` clones the calling process; parent and child continue from the same line, distinguished by the return value (0 in the child). Memory is shared **copy-on-write**. `exec()` then **replaces** the child's program with a new binary while keeping the PID and open file descriptors. Splitting the two steps lets the shell change fds, env or directory in between, which is how redirection and pipes work."],
            ["What is a zombie process and how do you get rid of it?", "A **zombie** is a process that has exited but whose parent has not yet read its exit status with `wait()`. It holds only a process table entry. You can't kill it because it's already dead. Send `SIGCHLD` to the parent to nudge it, or fix/restart the **parent**; when the parent dies, PID 1 adopts the zombie and reaps it immediately."],
            ["What is copy-on-write in fork?", "After `fork()`, parent and child point at the **same physical pages**, marked read-only. Only when one of them writes to a page does the kernel copy that page. So fork is fast even for large processes, and fork+exec does almost no copying."],
            ["Why should a container entrypoint script end with `exec \"$@\"`?", "Without `exec`, the shell stays PID 1 and your app is its child. `docker stop` sends `SIGTERM` to PID 1, and the shell does not forward it, so after the timeout the app gets `SIGKILL` with no graceful shutdown. `exec` **replaces** the shell with the app, so the app is PID 1 and receives the signal."]
          ],
          hood: {
            impl: "The shell forks, the child rewires its file descriptors, then execs the program; the parent waits and stores the exit code in `$?`.",
            diagram: `   bash (PID 100)
        │ fork()
        ├────────────────────────────┐
        │                            ▼
        │                     bash copy (PID 200)
        │                       dup2(file, 1)
        │                       execve("/bin/ls")
        │                            ▼
        │                     ls (PID 200)  runs...
        │                            │ exit(0)
        │                            ▼
        │                     ZOMBIE (exit status kept)
        │ waitpid(200)  ◀────────────┘
        ▼
   $? = 0, PID 200 freed`,
            points: [
              "If bash never called `waitpid`, PID 200 would stay a zombie.",
              "If bash died first, PID 200 would be re-parented to PID 1, which reaps it later."
            ]
          }
        },
        {
          id: "signals-jobs", t: "Signals, kill, trap & job control", level: "mid",
          tldr: "Signals are small async notifications; SIGTERM asks a process to stop, SIGKILL forces it, and the shell's job control uses signals for &, Ctrl+Z, bg and fg.",
          points: [
            "`kill PID` sends **SIGTERM (15)** by default: a polite request the process can catch to clean up. `kill -9 PID` sends **SIGKILL**, which the kernel enforces; no cleanup, no flushing, possible corrupted state.",
            "**SIGKILL** and **SIGSTOP** can never be caught, blocked or ignored. Everything else can have a handler (`trap` in bash).",
            "**SIGHUP (1)**: the controlling terminal closed. Many daemons reuse it to **reload config** (`nginx -s reload`, `kill -HUP`). **SIGINT (2)** is Ctrl+C, **SIGQUIT (3)** is Ctrl+\\ (core dump), **SIGTSTP** is Ctrl+Z.",
            "`cmd &` runs in the **background**. `jobs` lists jobs, `fg %1` brings one to the foreground, Ctrl+Z stops the current one and `bg %1` resumes it in the background.",
            "Closing the terminal sends SIGHUP to its jobs. `nohup cmd &` ignores SIGHUP and writes output to `nohup.out`; `disown` removes a job from the shell's table; `setsid` starts a new session. For real services use **systemd**, `tmux` or `screen`.",
            "`pkill -f pattern` and `killall name` signal by name. `kill -0 PID` sends nothing but checks if the process exists and you may signal it."
          ],
          table: {
            head: ["Signal", "No.", "Default", "Catchable", "Typical use"],
            rows: [
              ["`SIGHUP`", "1", "Terminate", "Yes", "Terminal closed; reload config"],
              ["`SIGINT`", "2", "Terminate", "Yes", "Ctrl+C"],
              ["`SIGKILL`", "9", "Terminate", "**No**", "Last resort force kill"],
              ["`SIGTERM`", "15", "Terminate", "Yes", "Graceful stop (default of `kill`, `docker stop`, systemd)"],
              ["`SIGSTOP` / `SIGTSTP`", "19 / 20", "Stop", "No / Yes", "Pause (`kill -STOP`) / Ctrl+Z"],
              ["`SIGCONT`", "18", "Continue", "Yes", "Resume a stopped job (`bg`, `fg`)"],
              ["`SIGCHLD`", "17", "Ignore", "Yes", "Child exited; parent should wait()"]
            ]
          },
          code: [
            {
              title: "Handlers, uncatchable SIGKILL and exit status (Python)", lang: "py",
              src: `import os, signal, subprocess

def on_term(signum, frame):
    print("caught", signal.Signals(signum).name, "-> cleaning up")

signal.signal(signal.SIGTERM, on_term)
os.kill(os.getpid(), signal.SIGTERM)          # like \`kill <pid>\`

for sig in (signal.SIGHUP, signal.SIGINT, signal.SIGKILL, signal.SIGTERM):
    print(int(sig), sig.name)

try:
    signal.signal(signal.SIGKILL, on_term)
except OSError as e:
    print("cannot trap SIGKILL:", e.strerror)

p = subprocess.Popen(["sleep", "30"])
p.kill()                                      # SIGKILL
print("exit status", p.wait())                # negative = killed by signal`,
              out: `caught SIGTERM -> cleaning up
1 SIGHUP
2 SIGINT
9 SIGKILL
15 SIGTERM
cannot trap SIGKILL: Invalid argument
exit status -9`
            },
            {
              title: "trap and job control in bash",
              src: `#!/usr/bin/env bash
tmp=$(mktemp -d)
cleanup() { rm -rf "$tmp"; echo "cleaned up"; }
trap cleanup EXIT                 # runs on any exit, normal or error
trap 'echo "got TERM"; exit 143' TERM

long_task &                       # background job
echo "started PID $!"             # $! = PID of last background job
wait $!                           # wait for it, $? = its exit code

# interactive job control
#   sleep 300        then Ctrl+Z  -> [1]+ Stopped  sleep 300
#   bg %1            resume in background
#   jobs -l          list jobs with PIDs
#   fg %1            bring back to foreground
nohup ./worker.sh > worker.log 2>&1 &   # survives logout`
            }
          ],
          tips: [
            "Graceful shutdown pattern: `kill PID`, wait a few seconds, then `kill -9 PID` only if it is still alive. systemd and `docker stop` do exactly this (10 s default in Docker, 90 s in systemd).",
            "A process killed by signal N reports exit code **128 + N** in the shell: 130 for Ctrl+C, 137 for SIGKILL (often the OOM killer in containers), 143 for SIGTERM.",
            "`kill -9` on a process in **D** state does nothing until its I/O completes."
          ],
          qa: [
            ["Difference between SIGTERM and SIGKILL?", "**SIGTERM** (15) is a request: the process can catch it, finish in-flight work, flush buffers, close connections and exit cleanly, or even ignore it. **SIGKILL** (9) is handled by the kernel and cannot be caught or ignored; the process dies immediately with no cleanup. Always try SIGTERM first and use SIGKILL only as a last resort."],
            ["How do you keep a process running after you log out?", "`nohup cmd > log 2>&1 &` ignores SIGHUP; `disown` after starting a job removes it from the shell's job table; `setsid cmd` detaches into a new session. For anything long-lived, the right answer is a **systemd service** (restart on failure, logs, boot start) or at least `tmux`/`screen` for interactive work."],
            ["What does `trap` do in a bash script?", "`trap 'commands' SIGNALS` runs commands when the shell receives those signals or pseudo-signals. `trap cleanup EXIT` is the common pattern to remove temp files or release locks however the script ends; `ERR` runs on a failing command. It cannot trap SIGKILL."],
            ["A container exits with code 137. What happened?", "137 = 128 + 9, so the process was killed by **SIGKILL**. Most often the **OOM killer** (memory limit hit; `docker inspect` shows `OOMKilled: true`), or the orchestrator force-killed it after the stop grace period because it ignored SIGTERM."]
          ]
        },
        {
          id: "systemd-cron", t: "systemd, systemctl, journalctl & cron", level: "mid",
          tldr: "systemd is PID 1 and manages services as units; systemctl controls them, journalctl reads their logs, and cron or systemd timers schedule jobs.",
          points: [
            "systemd manages **units**: `.service`, `.socket`, `.timer`, `.mount`, `.target`. Vendor units live in `/usr/lib/systemd/system/` (or `/lib/...`); your own and overrides go in `/etc/systemd/system/`.",
            "`systemctl start|stop|restart|reload|status NAME`. `enable` creates the symlinks so it starts **at boot**; `enable --now` does both. `mask` blocks a unit from being started at all.",
            "After editing a unit file run `systemctl daemon-reload`. Use `systemctl edit NAME` to create a drop-in override instead of editing vendor files.",
            "**journald** collects stdout/stderr of services plus kernel and syslog messages. `journalctl -u nginx -f` follows a unit, `--since \"1 hour ago\"`, `-p err`, `-b` (this boot).",
            "**cron** runs commands on a schedule: `crontab -e` per user, `/etc/crontab` and `/etc/cron.d/` system-wide (those have an extra **user** field). Fields: `min hour day-of-month month day-of-week`.",
            "Cron jobs run with a **minimal environment** (short `PATH`, no `.bashrc`), so use absolute paths and redirect output to a log. **systemd timers** are the modern alternative with logging, dependencies and `Persistent=` catch-up."
          ],
          table: {
            title: "Cron schedule examples",
            head: ["Expression", "Runs"],
            rows: [
              ["`*/5 * * * *`", "Every 5 minutes"],
              ["`0 2 * * *`", "Every day at 02:00"],
              ["`30 9 * * 1-5`", "09:30 Monday to Friday"],
              ["`0 0 1 * *`", "Midnight on the 1st of each month"],
              ["`@reboot`", "Once at startup"]
            ]
          },
          code: [
            {
              title: "A service unit", lang: "text",
              src: `# /etc/systemd/system/myapp.service
[Unit]
Description=My API
After=network-online.target
Wants=network-online.target

[Service]
User=app
WorkingDirectory=/srv/myapp
Environment=PORT=8080
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target`
            },
            {
              title: "Managing it",
              src: `sudo systemctl daemon-reload
sudo systemctl enable --now myapp       # start now + at boot
systemctl status myapp                  # state, PID, last log lines
systemctl list-units --failed
journalctl -u myapp -f                  # follow logs
journalctl -u myapp --since "10 min ago" -p warning
systemctl list-timers                   # systemd timers

crontab -e
# m  h  dom mon dow  command
  0  2  *   *   *    /usr/local/bin/backup.sh >> /var/log/backup.log 2>&1`
            }
          ],
          tips: [
            "`%` is special in crontab (it means newline); escape it as `\\%`, e.g. in `date +\\%F`.",
            "If day-of-month **and** day-of-week are both restricted, cron runs when **either** matches.",
            "`systemctl restart` stops then starts; `reload` asks the service to re-read config without dropping connections (only if the unit defines `ExecReload`)."
          ],
          qa: [
            ["Difference between `systemctl start` and `systemctl enable`?", "`start` runs the service **now** but it won't come back after a reboot. `enable` creates symlinks from the target in `[Install]` (e.g. `multi-user.target.wants/`) so it starts **at boot**, but doesn't start it now. `enable --now` does both."],
            ["A service fails to start. How do you debug it?", "`systemctl status myapp` for the state and last log lines, then `journalctl -u myapp -e` or `-b` for full logs. Check the exit code, run the `ExecStart` command by hand as the service `User=`, verify paths, permissions, env and ports. After fixing a unit file, `daemon-reload` and `systemctl reset-failed` if it hit the restart limit."],
            ["My cron job works by hand but not from cron. Why?", "Cron uses a **minimal environment**: a short `PATH`, no `.bashrc`/`.profile`, a different working directory and often `sh` instead of bash. Use absolute paths, set `PATH` or `SHELL` at the top of the crontab, escape `%`, make the script executable, and redirect `>> log 2>&1` so you can see errors."]
          ]
        }
      ]
    },
    {
      g: "Shell: redirection, pipes, text & scripting",
      items: [
        {
          id: "redirection-pipes", t: "stdin/stdout/stderr, redirection & pipes", level: "basic",
          tldr: "Every process starts with fd 0, 1 and 2; redirection rewires them to files and pipes connect one process's stdout to the next one's stdin.",
          points: [
            "**File descriptors**: `0` stdin, `1` stdout, `2` stderr. Programs print results to stdout and errors/diagnostics to stderr, so you can separate them.",
            "`>` overwrite, `>>` append, `<` read from file, `2>` redirect stderr, `&>` (bash) both, `2>&1` make fd 2 a **copy of fd 1 as it is right now**.",
            "Redirections are processed **left to right**: `cmd > f 2>&1` sends both to `f`; `cmd 2>&1 > f` sends stderr to the terminal (old stdout) and only stdout to `f`.",
            "A **pipe** `a | b` connects a's stdout to b's stdin through a kernel buffer (64 KiB by default). Both run **at the same time**; a writer blocks when the buffer is full.",
            "**Here-doc** `<<EOF` and **here-string** `<<< \"$var\"` feed text to stdin. `tee file` copies stdin to a file **and** stdout. `set -o noclobber` prevents `>` from overwriting.",
            "**Process substitution** `<(cmd)` gives a command's output as a filename: `diff <(sort a) <(sort b)`."
          ],
          code: [
            {
              title: "What goes where (Python runs bash)", lang: "py",
              src: `import subprocess

def sh(label, cmd):
    r = subprocess.run(["bash", "-c", cmd], capture_output=True, text=True)
    print(f"{label:<22} stdout={r.stdout!r:<10} stderr={r.stderr!r}")

prog = "{ echo out; echo err >&2; }"      # writes to fd 1 and fd 2
sh("plain", prog)
sh("2>/dev/null", prog + " 2>/dev/null")
sh(">/dev/null", prog + " >/dev/null")
sh(">/dev/null 2>&1", prog + " >/dev/null 2>&1")
sh("2>&1 >/dev/null", prog + " 2>&1 >/dev/null")   # order matters
sh("pipe into tr", prog + " 2>&1 | tr a-z A-Z")`,
              out: `plain                  stdout='out\\n'    stderr='err\\n'
2>/dev/null            stdout='out\\n'    stderr=''
>/dev/null             stdout=''         stderr='err\\n'
>/dev/null 2>&1        stdout=''         stderr=''
2>&1 >/dev/null        stdout='err\\n'    stderr=''
pipe into tr           stdout='OUT\\nERR\\n' stderr=''`
            },
            {
              title: "Everyday redirection",
              src: `./build.sh > build.log 2>&1        # everything to a file
./build.sh &> build.log             # bash shorthand for the same
./job.sh >> job.log 2>> job.err     # append, separately
cmd 2>&1 | tee run.log              # see it AND save it
sort < names.txt > sorted.txt
grep -v '^#' <<'EOF'                # here-doc ('EOF' quoted = no expansion)
# comment
real line
EOF
diff <(ls dir1) <(ls dir2)          # process substitution
echo "secret" | sudo tee /etc/app.conf > /dev/null   # sudo-safe write`
            }
          ],
          tips: [
            "`sudo echo x > /etc/file` fails: the redirection is done by **your** shell before sudo runs. Use `echo x | sudo tee /etc/file`.",
            "`cmd > file` truncates the file before `cmd` starts, so `sort f > f` leaves you with an empty file. Write to a temp file and `mv`, or use `sponge`.",
            "`|&` in bash is shorthand for `2>&1 |`."
          ],
          qa: [
            ["What do `2>&1` and `> /dev/null 2>&1` mean?", "`2>&1` says “make **fd 2 point where fd 1 points now**”. So `> /dev/null 2>&1` first sends stdout to `/dev/null`, then sends stderr to the same place: the command is completely silent. Written as `2>&1 > /dev/null`, stderr is copied to the terminal first and only stdout is discarded."],
            ["How does a pipe work under the hood?", "The shell calls `pipe()` to get a read end and a write end, forks two children, `dup2`s the write end onto the first child's stdout and the read end onto the second child's stdin, then execs both. The kernel buffers data between them; the writer blocks when the buffer is full and the reader blocks when it's empty. When the writer exits, the reader sees EOF. If the reader exits first, the writer gets **SIGPIPE**."],
            ["Why does `sudo echo hi > /etc/motd` give “Permission denied”?", "The `>` is handled by **your unprivileged shell** before `sudo` even runs; only `echo` gets root. Use `echo hi | sudo tee /etc/motd` (or `sudo sh -c 'echo hi > /etc/motd'`)."]
          ],
          hood: {
            impl: "Each process has a file descriptor table; redirection and pipes just point entries 0, 1 and 2 at different open files or pipe ends.",
            diagram: `  grep ERROR app.log | sort | uniq -c > report.txt

  ┌─────────┐ fd1  ┌──────┐ fd0   ┌──────┐ fd1  ┌──────┐ fd0  ┌─────────┐
  │  grep   │─────▶│ pipe │──────▶│ sort │─────▶│ pipe │─────▶│ uniq -c │
  └─────────┘      └──────┘       └──────┘      └──────┘      └────┬────┘
   fd0: app.log    kernel buffer     fd2 ─▶ tty                    │ fd1
   fd2: tty                                                        ▼
                                                             report.txt`,
            points: [
              "All three processes start together; `sort` must read all input before writing, while `grep` and `uniq` stream.",
              "`$?` after a pipeline is the exit code of the **last** command unless `pipefail` is set."
            ]
          }
        },
        {
          id: "text-processing", t: "Text processing: grep, sed, awk, cut, sort, uniq, xargs, find", level: "mid",
          tldr: "Small tools that each do one thing, chained with pipes, can answer most log and data questions in one line.",
          points: [
            "**grep** filters lines: `-i` ignore case, `-v` invert, `-r` recursive, `-n` line numbers, `-c` count, `-E` extended regex, `-o` only the match, `-l` file names, `-A/-B/-C N` context.",
            "**sed** edits a stream: `sed 's/old/new/g'`, delete lines `sed '/^#/d'`, print a range `sed -n '10,20p'`. `-i` edits in place (GNU `sed -i`, macOS `sed -i ''`).",
            "**awk** splits each line into fields `$1..$NF` and runs `pattern { action }`: `awk -F: '$3 >= 1000 {print $1}' /etc/passwd`. It has variables, arrays and `BEGIN`/`END` blocks, ideal for sums and group-by.",
            "**cut** picks fields (`cut -d, -f2`) or chars; **tr** translates or deletes characters (`tr a-z A-Z`, `tr -d '\\r'`); **wc** counts lines/words/bytes; **head/tail** take the start/end; `tail -f` (or `-F` to survive log rotation) follows a growing file.",
            "**sort** (`-n` numeric, `-r` reverse, `-k2` by column, `-h` human sizes, `-u` unique) and **uniq** (removes **adjacent** duplicates, so sort first; `-c` counts). Classic top-N: `sort | uniq -c | sort -rn | head`.",
            "**find** walks directories with tests: `find /var/log -name '*.log' -mtime +7 -size +100M`. **xargs** turns stdin into arguments: `find . -name '*.tmp' -print0 | xargs -0 rm`. `find -exec cmd {} +` does the same without xargs."
          ],
          table: {
            head: ["Tool", "Best for", "Example"],
            rows: [
              ["grep", "Finding lines", "`grep -rn 'TODO' src/`"],
              ["sed", "Substitutions, deleting lines", "`sed -i 's/8080/9090/' app.conf`"],
              ["awk", "Columns, sums, group-by", "`awk '{s+=$5} END {print s}'`"],
              ["cut", "Fixed-delimiter fields", "`cut -d: -f1 /etc/passwd`"],
              ["sort / uniq", "Ordering, dedupe, counting", "`sort | uniq -c | sort -rn`"],
              ["find + xargs", "Acting on many files", "`find . -name '*.log' -print0 | xargs -0 gzip`"]
            ]
          },
          code: [
            {
              title: "Log analysis pipeline (Python runs bash)", lang: "py",
              src: `import subprocess

LOG = """10.0.0.1 GET /api 200
10.0.0.2 GET /login 500
10.0.0.1 POST /api 201
10.0.0.3 GET /api 500
10.0.0.1 GET /home 200
"""

def sh(cmd):
    r = subprocess.run(["bash", "-c", cmd], input=LOG, capture_output=True, text=True)
    print("$", cmd)
    print(r.stdout, end="")

sh("grep -c ' 500$'")
sh("awk '$4 >= 500 {print $1, $3}'")
sh("cut -d' ' -f1 | sort | uniq")
sh("awk '{n[$1]++} END {for (ip in n) print n[ip], ip}' | sort -rn | head -1")
sh("sed 's/GET/READ/' | head -2")
sh("wc -l | tr -d ' '")`,
              out: `$ grep -c ' 500$'
2
$ awk '$4 >= 500 {print $1, $3}'
10.0.0.2 /login
10.0.0.3 /api
$ cut -d' ' -f1 | sort | uniq
10.0.0.1
10.0.0.2
10.0.0.3
$ awk '{n[$1]++} END {for (ip in n) print n[ip], ip}' | sort -rn | head -1
3 10.0.0.1
$ sed 's/GET/READ/' | head -2
10.0.0.1 READ /api 200
10.0.0.2 READ /login 500
$ wc -l | tr -d ' '
5`
            },
            {
              title: "Interview one-liners",
              src: `# top 10 client IPs in an nginx access log
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10

# count HTTP status codes
awk '{print $9}' access.log | sort | uniq -c | sort -rn

# errors in the last 1000 lines, with 2 lines of context
tail -n 1000 app.log | grep -i -C2 'error'

# replace a value in many files
grep -rl 'old.example.com' conf/ | xargs sed -i 's/old\\.example\\.com/new.example.com/g'

# delete logs older than 7 days (dry run first with -print)
find /var/log/myapp -name '*.log' -mtime +7 -delete

# 5 biggest files under /var
find /var -xdev -type f -size +100M -exec ls -lh {} + | sort -k5 -h | tail -5

# run 4 parallel downloads
cat urls.txt | xargs -n1 -P4 curl -sO`
            }
          ],
          tips: [
            "`uniq` only removes **adjacent** duplicates. Always `sort` first (or use `sort -u`).",
            "File names with spaces break `find | xargs`. Use `find -print0 | xargs -0` or `find -exec ... {} +`.",
            "`grep -F` treats the pattern as a fixed string (faster, no regex surprises). `grep -P` (GNU) gives Perl regex."
          ],
          qa: [
            ["How do you find the top 10 most frequent IPs in a log file?", "`awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -10`. **awk** extracts the IP column, **sort** groups identical lines, **uniq -c** counts each group, **sort -rn** orders by count descending and **head** keeps the top 10."],
            ["Difference between grep, sed and awk?", "**grep** searches and prints matching lines. **sed** is a stream editor for line-based transformations like substitution and deletion. **awk** is a small language that splits lines into fields, so it's best for column work, calculations and reports. Rule of thumb: find with grep, replace with sed, compute with awk."],
            ["What does xargs do and why is it needed?", "**xargs** reads items from stdin and passes them as **command-line arguments** to another command, batching to stay under the argument limit. It's needed because many commands (`rm`, `gzip`) don't read file names from stdin. `-0` handles names with spaces/newlines, `-n` sets items per call and `-P` runs in parallel."],
            ["How do you find files larger than 1 GB modified in the last day?", "`find / -xdev -type f -size +1G -mtime -1`. `-xdev` stays on one filesystem (skips `/proc`, network mounts), `-size +1G` is greater than 1 GiB and `-mtime -1` is modified within the last 24 hours. Add `-exec ls -lh {} +` to see sizes."]
          ]
        },
        {
          id: "env-path", t: "Environment variables, PATH & startup files", level: "mid",
          tldr: "Exported variables are copied into child processes; PATH decides where commands are found; login and interactive shells read different startup files.",
          points: [
            "A **shell variable** (`x=1`) exists only in the current shell. `export x` makes it an **environment variable**, copied into every child process. Children can never change the parent's environment.",
            "`VAR=value cmd` sets a variable only for that one command. `env` / `printenv` list the environment; `unset VAR` removes it.",
            "**PATH** is a colon-separated list of directories searched **in order** for commands. `which -a`, `type -a` and `command -v` show what will run. The current directory is not on PATH, hence `./script.sh`.",
            "**Login shell** (SSH login, `bash -l`, console): reads `/etc/profile`, then the first of `~/.bash_profile`, `~/.bash_login`, `~/.profile`. **Interactive non-login** shell (new terminal tab on most Linux desktops): reads `~/.bashrc`.",
            "Usual setup: put exports in `~/.bash_profile` (or `~/.profile`) and make it `source ~/.bashrc`; put aliases, functions and prompt in `~/.bashrc`. Non-interactive scripts read neither (unless `BASH_ENV` is set).",
            "`source file` (or `. file`) runs a file **in the current shell**, so its variables and `cd` stick. Running `./file` uses a child shell and changes vanish."
          ],
          table: {
            head: ["File", "Read by", "Put here"],
            rows: [
              ["`/etc/profile`, `/etc/profile.d/*.sh`", "All login shells", "System-wide env and PATH"],
              ["`~/.bash_profile` / `~/.profile`", "Your login shells", "`export PATH=...`, then `source ~/.bashrc`"],
              ["`~/.bashrc`", "Interactive non-login bash", "Aliases, functions, prompt, completion"],
              ["`/etc/environment`", "PAM at login (not a script)", "Simple `KEY=value` lines"],
              ["`~/.zshrc` / `~/.zprofile`", "zsh (macOS default)", "Same ideas for zsh"]
            ]
          },
          code: {
            src: `name=dev                  # shell variable only
bash -c 'echo "[$name]"'  # []      child doesn't see it
export name               # now part of the environment
bash -c 'echo "[$name]"'  # [dev]
LOG_LEVEL=debug ./app     # set only for this command

echo "$PATH" | tr ':' '\\n'          # one dir per line
export PATH="$HOME/.local/bin:$PATH" # prepend (wins over system dirs)
type -a python3                     # every match, in PATH order
hash -r                             # forget cached command locations

source ~/.bashrc          # reload config in the current shell
env -i bash --noprofile --norc   # shell with an empty environment`
          },
          tips: [
            "Writing `PATH=~/bin` (without `:$PATH`) wipes out `/usr/bin`, and suddenly `ls` is “command not found”.",
            "Secrets in env vars are visible to the same user via `/proc/<pid>/environ` and often leak into logs and crash reports. Prefer files with strict permissions or a secret manager.",
            "systemd services and cron do **not** read your `.bashrc`; set env in the unit (`Environment=`/`EnvironmentFile=`) or the crontab."
          ],
          qa: [
            ["Difference between `.bashrc` and `.bash_profile`?", "`.bash_profile` is read by **login** shells (SSH, console login), once per session; it's the place for environment variables like `PATH`. `.bashrc` is read by **interactive non-login** shells (each new terminal tab); it's for aliases, functions and prompt. Most setups make `.bash_profile` source `.bashrc` so both cases get everything."],
            ["Difference between a shell variable and an environment variable?", "A **shell variable** lives only in the current shell. An **environment variable** is exported: the shell passes it to every child process at `exec` time. The copy is one-way; a child can't modify the parent's environment."],
            ["Difference between `source script.sh` and `./script.sh`?", "`./script.sh` starts a **new child process** (using the shebang interpreter); variable changes, `cd` and `export` disappear when it exits, and it needs execute permission. `source` runs the commands **in the current shell**, so changes persist. Use source for env files and shell config."]
          ]
        },
        {
          id: "shell-scripting", t: "Shell scripting basics: variables, quoting, conditionals, loops, functions", level: "mid",
          tldr: "A bash script is a list of commands with variables, tests and loops; exit codes drive the logic and quoting prevents most bugs.",
          points: [
            "Start with a **shebang**: `#!/usr/bin/env bash` finds bash on PATH; `#!/bin/sh` means POSIX sh (dash on Ubuntu), where bash features like `[[ ]]` and arrays don't exist. Make it executable with `chmod +x`.",
            "Variables: `name=value` with **no spaces** around `=`. Read with `\"$name\"`. Arguments: `$1..$9`, `$#` count, `\"$@\"` all args as separate words, `$0` script name, `$?` last exit code, `$$` PID, `$!` last background PID.",
            "**Quoting**: double quotes allow `$var` and `$(cmd)` expansion but stop word-splitting and globbing; single quotes are fully literal. **Always quote** variables: `rm \"$file\"`.",
            "**Exit codes**: 0 = success, 1–255 = failure. `if` tests the exit code of a command. `&&` runs the next command on success, `||` on failure.",
            "Tests: `[[ -f file ]]`, `-d` dir, `-z` empty string, `-n` non-empty, `==` string match (glob in `[[ ]]`), `=~` regex, `-eq -lt -gt` numbers; `(( n > 5 ))` for arithmetic.",
            "Loops: `for f in *.log; do ...; done`, `while read -r line; do ...; done < file`, `for ((i=0; i<3; i++))`. Functions: `name() { local x=$1; ...; return 0; }`; they return a status and “return” data by echoing it."
          ],
          code: [
            {
              title: "Exit codes, set -e/-u, pipefail and quoting (Python runs bash)", lang: "py",
              src: `import subprocess

def sh(script):
    r = subprocess.run(["bash", "-c", script], capture_output=True, text=True)
    print(r.stdout.strip().replace("\\n", " | "), "=> rc", r.returncode)

sh("false | true; echo \\"rc=$?\\"")                      # last command wins
sh("set -o pipefail; false | true; echo \\"rc=$?\\"")     # any failure wins
sh("set -e; echo start; false; echo never")             # stops at false
sh("set -e; if false; then :; fi; echo ok")            # tests are exempt
sh("(set -u; echo \\"$MISSING\\") 2>/dev/null || echo unset-var-error")
sh("f='a b'; for x in $f; do echo \\"[$x]\\"; done")      # unquoted: split
sh("f='a b'; for x in \\"$f\\"; do echo \\"[$x]\\"; done")  # quoted: one word
sh("grep -q root /etc/passwd && echo found || echo missing")`,
              out: `rc=0 => rc 0
rc=1 => rc 0
start => rc 1
ok => rc 0
unset-var-error => rc 0
[a] | [b] => rc 0
[a b] => rc 0
found => rc 0`
            },
            {
              title: "A small, typical script",
              src: `#!/usr/bin/env bash
# usage: ./backup.sh <src-dir> [dest-dir]
set -euo pipefail

usage() { echo "usage: $0 <src> [dest]" >&2; exit 2; }
[[ $# -ge 1 ]] || usage

src=$1
dest=\${2:-/backups}                   # default value if $2 is unset/empty
stamp=$(date +%Y%m%d-%H%M%S)          # command substitution

[[ -d "$src" ]] || { echo "no such dir: $src" >&2; exit 1; }
mkdir -p "$dest"

log() { printf '%s %s\\n' "$(date +%T)" "$*"; }

for f in "$src"/*.conf; do
  [[ -e "$f" ]] || continue           # glob matched nothing
  cp -- "$f" "$dest/$(basename "$f").$stamp"
  log "copied $f"
done

count=$(find "$dest" -name '*.conf.*' | wc -l)
if (( count > 100 )); then
  log "warning: $count backups, consider pruning"
fi

while IFS= read -r line; do           # read a file line by line safely
  echo "host: $line"
done < /etc/hostname`
            }
          ],
          table: {
            head: ["Syntax", "Meaning"],
            rows: [
              ["`$(cmd)`", "Command substitution (prefer over backticks)"],
              ["`\${var:-default}`", "Use default if unset or empty"],
              ["`\${var:?msg}`", "Exit with msg if unset or empty"],
              ["`\${#var}`", "Length of the string"],
              ["`\${file%.log}` / `\${path##*/}`", "Strip suffix / strip longest prefix (basename)"],
              ["`[ ]` vs `[[ ]]`", "POSIX test command vs bash keyword (no word-splitting, supports `&&`, `=~`)"]
            ]
          },
          tips: [
            "`x = 5` (with spaces) runs a command named `x`. Assignment must be `x=5`.",
            "`for f in $(ls)` breaks on spaces in names; use a glob `for f in *` instead.",
            "Use `printf` over `echo` for portable output; `echo -e` behaves differently between shells."
          ],
          qa: [
            ["What is the shebang line and why use `#!/usr/bin/env bash`?", "The **shebang** (`#!`) on the first line tells the kernel which interpreter runs the file when executed directly. `#!/usr/bin/env bash` looks bash up on **PATH**, which is portable across systems where bash lives in different places (macOS Homebrew, NixOS). `#!/bin/bash` is fine on standard Linux; `#!/bin/sh` restricts you to POSIX features."],
            ["Difference between single and double quotes in bash?", "**Single quotes** keep everything literal: no variable or command expansion. **Double quotes** expand `$var`, `$(cmd)` and `\\` escapes but prevent **word splitting** and **glob expansion**. So `\"$file\"` safely handles names with spaces or `*`."],
            ["What is the difference between `$@` and `$*`?", "Unquoted they behave the same. Quoted, `\"$@\"` expands to **each argument as a separate word**, preserving spaces inside arguments, while `\"$*\"` joins all arguments into **one string**. Use `\"$@\"` to forward arguments to another command."],
            ["`[ ]` vs `[[ ]]`?", "`[` is the POSIX **test command** (also a builtin); variables inside need quoting and `<` is a redirection. `[[ ]]` is a **bash keyword**: no word splitting or globbing on variables, supports `&&`, `||`, pattern match with `==` and regex with `=~`. Use `[[ ]]` in bash scripts and `[ ]` for portable sh."]
          ]
        },
        {
          id: "robust-scripts", t: "Robust scripts: set -euo pipefail, traps & pitfalls", level: "adv",
          tldr: "Strict mode makes scripts fail fast on errors, unset variables and broken pipelines, but each flag has exceptions you must know.",
          points: [
            "`set -e` (**errexit**): exit when a command fails. It is **ignored** in `if`/`while` conditions, in commands before `&&`/`||`, and in negated commands. Functions called inside those contexts also lose it.",
            "`set -u` (**nounset**): using an unset variable is an error. Use `\${VAR:-}` when “unset” is a legal value.",
            "`set -o pipefail`: a pipeline's status is the last **non-zero** status of any stage, not just the last command's. Without it `curl bad | tee log` “succeeds”.",
            "Combined as `set -euo pipefail` at the top of every script. Add `trap 'echo \"failed at line $LINENO\" >&2' ERR` for a useful error message and `trap cleanup EXIT` for temp files and locks.",
            "Pitfalls: `local x=$(cmd)` hides `cmd`'s failure (the status is that of `local`); split into `local x; x=$(cmd)`. `grep` returns 1 on no match, so `grep ... || true` when that's fine. `((count++))` returns 1 when count was 0.",
            "Make scripts **idempotent** (safe to re-run: `mkdir -p`, `ln -sf`, check before create), use `mktemp` for temp files, `flock` to stop overlapping cron runs, and run **ShellCheck** in CI."
          ],
          code: {
            src: `#!/usr/bin/env bash
set -euo pipefail
IFS=$'\\n\\t'                          # safer word splitting

readonly LOCK=/var/lock/sync.lock
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
trap 'echo "error on line $LINENO (exit $?)" >&2' ERR

exec 9>"$LOCK"                        # fd 9 holds the lock file
flock -n 9 || { echo "already running" >&2; exit 1; }

: "\${API_URL:?API_URL must be set}"    # fail fast with a message

retry() {                              # retry <n> <cmd...>
  local n=$1 i; shift
  for ((i = 1; i <= n; i++)); do
    "$@" && return 0
    echo "attempt $i failed" >&2; sleep $((i * 2))
  done
  return 1
}

retry 3 curl -fsS "$API_URL/export" -o "$tmp/data.json"
matches=$(grep -c '"id"' "$tmp/data.json" || true)   # 0 matches is OK
echo "records: $matches"`
          },
          tips: [
            "`set -e` is a safety net, not error handling. Check important commands explicitly and print clear messages.",
            "`curl -f` makes curl exit non-zero on HTTP 4xx/5xx; without it a 500 page is “success”.",
            "Debug with `bash -x script.sh` or `set -x` around a block; `PS4='+ \${BASH_SOURCE}:\${LINENO}: '` adds file and line."
          ],
          qa: [
            ["What does `set -euo pipefail` do?", "`-e` exits the script as soon as a command fails, `-u` treats unset variables as errors, and `-o pipefail` makes a pipeline fail if **any** command in it fails instead of only the last one. Together they turn silent failures into early, visible exits. It's often called bash **strict mode**."],
            ["When does `set -e` not stop the script?", "When the failing command is part of a **condition** (`if cmd`, `while cmd`, `until`), on the left of `&&` or `||`, negated with `!`, or inside a function called from such a context. Also in command substitution assigned with `local`/`export`, because their own status is 0. That's why you still need explicit checks for critical steps."],
            ["Why is `pipefail` important?", "By default `$?` of `a | b` is `b`'s status. So `mysqldump db | gzip > backup.gz` reports success even if mysqldump failed, and you get an empty backup. With **pipefail** the pipeline returns the failing stage's status, so `set -e` and your checks catch it."],
            ["How do you stop a cron script from running twice at the same time?", "Use a **lock**: `flock -n /var/lock/job.lock /path/job.sh` in the crontab, or inside the script `exec 9>lockfile; flock -n 9 || exit 1`. The kernel releases the lock automatically when the process dies, unlike a hand-made PID file which can go stale."]
          ]
        }
      ]
    },
    {
      g: "System resources, networking & troubleshooting",
      items: [
        {
          id: "resources", t: "Load average, memory, swap, OOM killer & disks", level: "adv",
          tldr: "Read load against CPU count, memory via the “available” column, and disk via df (space and inodes), du (who uses it), lsblk and mount.",
          points: [
            "**Load average** (`uptime`, `/proc/loadavg`) is the exponentially-damped average of tasks that are **runnable or in uninterruptible sleep (D)**, over 1, 5 and 15 minutes. Divide by the number of CPUs (`nproc`). Load 8 on 8 cores is full; on 2 cores tasks are queuing.",
            "On Linux high load with low CPU usage usually means tasks stuck in **D state** on disk or NFS I/O. Check `wa` in `top`, `vmstat 1` and `iostat -x 1`.",
            "`free -h`: **used**, **free**, **buff/cache** and **available**. Linux fills spare RAM with page cache, so low “free” is normal; **available** estimates what apps can still get without swapping.",
            "**Swap** is disk-backed overflow memory. Some swap use is fine; constant swap in/out (`si`/`so` in `vmstat`) means thrashing. `vm.swappiness` tunes how eagerly the kernel swaps.",
            "When memory can't be reclaimed, the **OOM killer** picks a victim by `oom_score` (mostly memory size, adjusted by `oom_score_adj` from -1000 to 1000) and sends SIGKILL. `dmesg -T | grep -i 'killed process'` shows it. Containers hit their **cgroup** limit the same way.",
            "Disks: `lsblk` shows block devices and partitions, `df -h` free space per mounted filesystem, `df -i` inodes, `du -sh dir` usage of a tree, `mount`/`findmnt` mounts, and `/etc/fstab` (use **UUIDs**) persists them."
          ],
          table: {
            head: ["Command", "Answers", "Look at"],
            rows: [
              ["`uptime` / `nproc`", "How loaded is the box?", "Load vs CPU count, 1 vs 15 min trend"],
              ["`vmstat 1`", "CPU, memory, swap, I/O over time", "`r` (run queue), `b` (blocked), `si/so`, `wa`"],
              ["`free -h`", "Is RAM really short?", "`available`, swap used"],
              ["`df -h` / `df -i`", "Which filesystem is full?", "`Use%` for blocks and inodes"],
              ["`du -xsh /* | sort -h`", "Which directory is big?", "Largest at the bottom"],
              ["`iostat -x 1`", "Is the disk the bottleneck?", "`%util`, `await`"]
            ]
          },
          code: [
            {
              title: "Interpreting load average (Python)", lang: "py",
              src: `def explain(load, cores):
    one, five, fifteen = load
    trend = "rising" if one > fifteen else "falling" if one < fifteen else "flat"
    per_core = one / cores
    state = "saturated" if per_core > 1 else "busy" if per_core > 0.7 else "ok"
    print(f"load {one}/{five}/{fifteen} on {cores} cores -> "
          f"{per_core:.2f} per core, {state}, {trend}")

explain((0.50, 0.40, 0.30), 4)
explain((3.20, 2.00, 1.10), 4)
explain((8.00, 8.00, 8.00), 4)
explain((2.00, 4.00, 6.00), 2)`,
              out: `load 0.5/0.4/0.3 on 4 cores -> 0.12 per core, ok, rising
load 3.2/2.0/1.1 on 4 cores -> 0.80 per core, busy, rising
load 8.0/8.0/8.0 on 4 cores -> 2.00 per core, saturated, flat
load 2.0/4.0/6.0 on 2 cores -> 1.00 per core, busy, falling`
            },
            {
              title: "Memory and disk commands",
              src: `free -h
#               total   used   free  shared  buff/cache  available
# Mem:           15Gi  4.1Gi  1.2Gi   300Mi        10Gi       11Gi
# Swap:         2.0Gi     0B  2.0Gi

vmstat 1 5                       # r b swpd free buff cache si so bi bo ... us sy id wa st
dmesg -T | grep -i -E 'oom|killed process'
cat /proc/<pid>/oom_score        # higher = more likely to be killed
echo -1000 | sudo tee /proc/<pid>/oom_score_adj   # protect a process (OOMScoreAdjust= in systemd)

lsblk -f                         # disks, partitions, filesystems, mountpoints
df -hT                           # space per filesystem with type
df -i                            # inode usage
sudo du -xh --max-depth=1 / | sort -h | tail
sudo mount /dev/sdb1 /mnt/data   # mount now
findmnt /mnt/data                # verify
# /etc/fstab: UUID=1234-abcd  /mnt/data  ext4  defaults,nofail  0  2`
            }
          ],
          tips: [
            "`du` and `df` disagree? `df` counts blocks held by **deleted-but-open** files and filesystem overhead; `du` only sees files that still have names. `lsof +L1` lists the deleted-open ones.",
            "Add `nofail` to non-critical fstab entries, or a missing disk will drop the server into emergency mode at boot.",
            "In Kubernetes and Docker, exit code 137 with `OOMKilled` means the container hit its memory **limit**, not that the node ran out of RAM."
          ],
          qa: [
            ["What is load average and what is a “good” value?", "**Load average** is the average number of tasks that are running, waiting for a CPU, or in uninterruptible I/O sleep, over 1, 5 and 15 minutes. It only means something relative to the **CPU count**: around or below `nproc` is fine, consistently above it means work is queuing. Compare the 1-minute and 15-minute numbers to see whether a problem is starting or ending."],
            ["Load is 20 on a 4-core box but CPU is 10% used. What's going on?", "Linux counts tasks in **D state** (uninterruptible sleep) in the load. So many processes are probably blocked on **I/O**: a slow or failing disk, saturated EBS volume or a hung NFS mount. Check `top` for high `wa`, `vmstat 1` for a large `b` column, `iostat -x` for `%util`/`await` and `ps -eo stat,pid,cmd | grep '^D'`."],
            ["`free` shows almost no free memory. Is that a problem?", "Usually not. Linux uses spare RAM as **page cache** for files, which it drops instantly when apps need memory. Look at the **available** column and at swap activity (`si/so` in vmstat). Trouble is low *available* plus active swapping or OOM kills in `dmesg`."],
            ["Difference between `df` and `du`?", "`df` asks the **filesystem** how many blocks are used and free, so it's fast and includes everything, even deleted files still held open. `du` **walks the directory tree** and adds up file sizes it can see, so it's slower and only counts named files. Use `df` to find which filesystem is full and `du` to find which directory is responsible."]
          ],
          hood: {
            impl: "The kernel samples the number of runnable + D-state tasks every few seconds and folds it into three exponentially-weighted moving averages.",
            diagram: `            ┌──────────────── counted in load ────────────────┐
  tasks ──▶ │  R: running on CPU   R: waiting in run queue    │
            │  D: blocked in kernel on disk / NFS I/O         │
            └─────────────────────────────────────────────────┘
               NOT counted: S (sleeping on socket, timer, etc.)

  every ~5 s:  load = load * e + n_active * (1 - e)
               e differs for the 1, 5 and 15 minute averages`,
            points: [
              "Because D-state tasks count, Linux load is a measure of demand on CPU **and** I/O, unlike some other Unix systems.",
              "The averages are damped, so the 1-minute value reacts in seconds and the 15-minute value shows the longer trend."
            ]
          }
        },
        {
          id: "networking", t: "Networking commands: ip, ss, curl, dig, ping, traceroute, nc", level: "mid",
          tldr: "Debug a network path bottom-up: interface and route (ip), DNS (dig), reachability (ping, traceroute), port (nc, ss), then the application (curl).",
          points: [
            "`ip addr` (interfaces and IPs), `ip route` (routing table, default gateway), `ip link` (up/down, MTU). They replace the deprecated `ifconfig` and `route` from net-tools.",
            "`ss -tulpn` lists **listening** TCP/UDP sockets with the owning process (`-p` needs root to see other users' processes). `ss -tan state established` shows connections. `ss` replaces the older `netstat`.",
            "`ping` tests ICMP reachability and latency; many clouds and firewalls block ICMP, so no reply ≠ host down. `traceroute`/`tracepath`/`mtr` show each hop to find where packets stop or slow down.",
            "`dig example.com` (or `dig +short`, `dig @8.8.8.8`, `dig MX`) queries DNS directly; `nslookup` and `host` are simpler. `getent hosts name` resolves the way apps do (including `/etc/hosts`, via nsswitch).",
            "`curl -v https://host/path` shows DNS, TCP, TLS and HTTP headers; `-I` headers only, `-L` follow redirects, `-o` save, `-w '%{http_code}'` print fields. `wget` is mainly for downloads.",
            "`nc -zv host 5432` checks if a TCP port is open; `nc -l 9000` opens a quick listener. Other tools: `tcpdump -i any port 443` captures packets, `lsof -i :8080` maps ports to processes, firewall via `iptables`/`nftables`/`ufw`/`firewalld`."
          ],
          table: {
            head: ["Question", "Command"],
            rows: [
              ["What is my IP / is the interface up?", "`ip -br addr`, `ip link`"],
              ["Where does traffic go?", "`ip route`, `ip route get 8.8.8.8`"],
              ["Does the name resolve?", "`dig +short api.example.com`, `getent hosts api.example.com`"],
              ["Is the host reachable?", "`ping -c 3 host`, `mtr host`"],
              ["Is the port open from here?", "`nc -zv host 443`, `curl -v telnet://host:443`"],
              ["Who listens on a port here?", "`ss -ltnp | grep :8080`, `lsof -i :8080`"],
              ["Does the app answer?", "`curl -sS -o /dev/null -w '%{http_code}\\n' http://localhost:8080/health`"]
            ]
          },
          code: {
            src: `ip -br addr                    # lo UNKNOWN 127.0.0.1/8 ; eth0 UP 10.0.1.5/24
ip route                       # default via 10.0.1.1 dev eth0 ...
ss -tulpn                      # listening sockets + processes
ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c   # connection states count
dig +short example.com
dig example.com +trace         # follow the delegation from the root
cat /etc/resolv.conf           # which DNS servers are used
ping -c 3 10.0.1.1
traceroute -n example.com
nc -zv db.internal 5432        # Connection to db.internal 5432 port [tcp/postgresql] succeeded!
curl -sv -o /dev/null https://example.com 2>&1 | grep -E '^(<|>|\\*)'
curl -w 'dns %{time_namelookup} connect %{time_connect} total %{time_total}\\n' -so /dev/null https://example.com
sudo tcpdump -i any -nn port 53   # watch DNS traffic`
          },
          tips: [
            "A service listening on `127.0.0.1:8080` is reachable only from the same host. It must bind `0.0.0.0` (or the interface IP) to be reachable from outside. `ss -ltn` shows the bound address.",
            "Many `TIME_WAIT` sockets are normal on busy clients. Many `CLOSE_WAIT` sockets mean **your** app isn't closing connections.",
            "“Connection refused” = host reachable but nothing listens (or a REJECT rule). “Timeout” = packets dropped: firewall, security group, routing."
          ],
          qa: [
            ["How do you check which process is listening on port 8080?", "`sudo ss -ltnp | grep ':8080'` shows the socket and `users:((\"java\",pid=1234,...))`. Alternatives: `sudo lsof -i :8080` or `sudo fuser 8080/tcp`. Then `ps -fp 1234` or `systemctl status 1234` to see what it is."],
            ["A service can't reach the database. How do you debug it?", "Go layer by layer: **DNS** (`dig db.internal`, `getent hosts`), **route/reachability** (`ip route get <ip>`, `ping`, `traceroute`), **port** (`nc -zv db 5432`): refused means nothing listening, timeout means firewall/security group. Then on the DB host `ss -ltn` to check it listens on the right address, check `pg_hba.conf`-style access rules, and finally credentials and TLS in app logs."],
            ["Difference between `netstat` and `ss`?", "Both list sockets. `netstat` is from the old **net-tools** package and reads `/proc/net` text files, slow on busy hosts. `ss` (iproute2) talks to the kernel via **netlink**, is much faster, supports rich filters (`ss -tn state established '( dport = :443 )'`) and is installed by default on modern distros."],
            ["What happens when you run `curl https://example.com`?", "curl resolves the name via the system **resolver** (`/etc/hosts`, then DNS), opens a **TCP** connection to port 443 (3-way handshake), performs the **TLS** handshake and verifies the certificate, sends an **HTTP** GET with Host header, reads the response and prints the body. `curl -v` shows each step; `-w` with `time_*` fields shows how long each took."]
          ]
        },
        {
          id: "ssh", t: "SSH, keys, scp & rsync", level: "mid",
          tldr: "SSH gives an encrypted remote shell; key-based auth proves identity with a private key that never leaves your machine; scp/rsync copy files over it.",
          points: [
            "`ssh-keygen -t ed25519 -C you@example.com` creates a **key pair**: `~/.ssh/id_ed25519` (private, keep `600`) and `.pub` (public). `ssh-copy-id user@host` appends the public key to the server's `~/.ssh/authorized_keys`.",
            "Login with keys: the server sends a challenge, the client **signs** it with the private key, the server verifies with the stored public key. The private key is never sent.",
            "On first connect you accept the server's **host key**, stored in `~/.ssh/known_hosts`. A later mismatch warning means the server was rebuilt or a man-in-the-middle; verify before deleting the entry.",
            "Hardening `/etc/ssh/sshd_config`: `PasswordAuthentication no`, `PermitRootLogin no` (or `prohibit-password`), restrict users, then `sshd -t` and reload. Permissions: `~/.ssh` 700, `authorized_keys` 600, or sshd ignores them.",
            "`~/.ssh/config` stores host aliases, users, keys and `ProxyJump` (bastion hosts). `ssh-agent` holds decrypted keys in memory; agent forwarding (`-A`) is convenient but risky on untrusted hosts.",
            "Copying: `scp file host:/path` is simple; **rsync** (`rsync -avz --delete src/ host:dst/`) transfers only differences, can resume and preserve permissions, and is preferred for directories. Tunnels: `-L` local forward, `-R` remote forward, `-D` SOCKS proxy."
          ],
          table: {
            head: ["", "scp", "rsync"],
            rows: [
              ["Transfers", "Whole files every time", "Only changed parts (delta algorithm)"],
              ["Resume / sync", "No", "Yes (`--partial`, `--delete` to mirror)"],
              ["Preserve perms/times", "With `-p`", "With `-a` (archive)"],
              ["Best for", "One-off small copies", "Backups, deploys, large trees"]
            ]
          },
          code: {
            src: `ssh-keygen -t ed25519 -C "jeet@laptop"
ssh-copy-id -i ~/.ssh/id_ed25519.pub deploy@10.0.1.5
ssh deploy@10.0.1.5 'uptime; df -h /'      # run a remote command

# ~/.ssh/config
# Host prod-api
#   HostName 10.0.2.20
#   User deploy
#   IdentityFile ~/.ssh/id_ed25519
#   ProxyJump bastion.example.com
ssh prod-api

scp app.tar.gz prod-api:/tmp/
rsync -avz --delete ./dist/ prod-api:/srv/app/   # trailing / = copy contents
rsync -avzn ./dist/ prod-api:/srv/app/           # -n = dry run

ssh -L 5433:db.internal:5432 prod-api   # localhost:5433 -> db via prod-api
ssh -vvv prod-api                       # debug auth problems`
          },
          tips: [
            "“Permissions are too open” or keys silently ignored? Fix with `chmod 700 ~/.ssh; chmod 600 ~/.ssh/authorized_keys ~/.ssh/id_*` and make sure the home dir isn't group-writable.",
            "In rsync, `src/` copies the **contents** of src; `src` (no slash) copies the directory itself.",
            "Lock yourself out test: keep one session open while you reload `sshd` after config changes."
          ],
          qa: [
            ["How does SSH key-based authentication work?", "You generate a key pair and put the **public key** in the server's `authorized_keys`. When you connect, after the encrypted channel is set up, the server asks the client to prove it owns the matching **private key**; the client signs session data with it and the server verifies the signature with the public key. The private key never leaves your machine, so nothing reusable crosses the network."],
            ["What is `known_hosts` and what does “REMOTE HOST IDENTIFICATION HAS CHANGED” mean?", "`known_hosts` stores the **host keys** of servers you've trusted, so the client can detect impersonation. The warning means the server presented a different key than before: either the server was legitimately reinstalled or someone is intercepting. Verify the new fingerprint out of band, then remove the old entry with `ssh-keygen -R host`."],
            ["scp vs rsync?", "**scp** copies whole files over SSH, simple for a one-off. **rsync** compares source and destination and sends only **differences**, can resume, mirror with `--delete`, preserve permissions and timestamps with `-a`, and supports dry runs. For directories, deploys and backups use rsync."],
            ["How do you securely reach a database in a private subnet?", "Use a **bastion** host with `ProxyJump`, and an SSH **local port forward**: `ssh -L 5433:db.internal:5432 bastion` then connect the client to `localhost:5433`. Even better in cloud setups: a managed session service (SSM Session Manager, IAP) so no SSH port is open to the internet."]
          ]
        },
        {
          id: "troubleshooting", t: "Troubleshooting scenarios: disk full, high CPU, port in use, slow server", level: "adv",
          tldr: "Have a repeatable checklist: confirm the symptom, find the resource that is saturated, find the process responsible, fix safely, then prevent it.",
          points: [
            "**Disk full**: `df -h` to find the filesystem, `df -i` for inodes, `du -xh --max-depth=1 / | sort -h` to drill down. Usual suspects: logs in `/var/log`, Docker images/volumes (`docker system df`), core dumps, old kernels, journal (`journalctl --vacuum-size=500M`).",
            "Space not freed after deleting a big log? A process still has it open. `lsof +L1` (or `lsof | grep deleted`) finds it; restart/reload the process or truncate via `: > /proc/<pid>/fd/<n>`. Next time truncate with `: > file` instead of `rm`, and set up **logrotate**.",
            "**High CPU**: `top`/`htop` sorted by CPU, check `us` vs `sy` vs `wa` vs `st`. For the busy process: `top -H -p PID` for threads, `strace -cp PID` for syscalls, `perf top`, or language tools (`jstack`, `py-spy`).",
            "**Port already in use** (`EADDRINUSE`): `ss -ltnp | grep :8080` → PID → is it an old instance, another service or a zombie container? Stop it properly; for restarts in your own code set `SO_REUSEADDR` to avoid waiting on `TIME_WAIT`.",
            "**Server slow** (USE method: Utilization, Saturation, Errors for each resource): `uptime` → `dmesg -T | tail` → `vmstat 1` → `mpstat -P ALL 1` → `pidstat 1` → `iostat -xz 1` → `free -m` → `sar -n DEV 1` → `top`. Then app logs and dependencies (DB, DNS, downstream APIs).",
            "Always: check **what changed** (deploys, config, traffic), look at logs (`journalctl -p err -b`), fix the symptom safely, then write down the root cause and add monitoring or alerts."
          ],
          table: {
            title: "Symptom → first commands",
            head: ["Symptom", "First checks", "Common cause"],
            rows: [
              ["No space left on device", "`df -h`, `df -i`, `du -xh --max-depth=1`", "Logs, Docker, inodes, deleted-open files"],
              ["High CPU", "`top` (P), `top -H -p PID`, `pidstat 1`", "Hot loop, GC pressure, traffic spike"],
              ["High load, low CPU", "`vmstat 1` (b, wa), `iostat -x 1`", "Slow disk / NFS, D-state tasks"],
              ["Out of memory / killed", "`free -h`, `dmesg -T | grep -i oom`", "Leak, limit too low, no swap"],
              ["Port in use", "`ss -ltnp`, `lsof -i :PORT`", "Old instance still running"],
              ["Can't connect", "`ss -ltn`, `nc -zv`, `curl -v`, firewall", "Bound to 127.0.0.1, firewall, DNS"],
              ["Too many open files", "`ulimit -n`, `ls /proc/PID/fd | wc -l`", "Leaked fds, low `LimitNOFILE`"]
            ]
          },
          code: {
            title: "A first-60-seconds checklist",
            src: `uptime                         # load trend vs nproc
dmesg -T | tail -20            # OOM kills, disk / NIC errors
vmstat 1 5                     # r, b, si/so, us/sy/wa/st
mpstat -P ALL 1 3              # one hot core? (sysstat package)
pidstat 1 3                    # per-process CPU
iostat -xz 1 3                 # disk %util, await
free -h                        # available memory, swap
sar -n DEV 1 3                 # network throughput
top                            # then P / M to sort

# disk full drill-down
df -h; df -i
sudo du -xh --max-depth=1 /var | sort -h | tail
sudo lsof +L1                  # deleted but still open files
sudo journalctl --vacuum-time=7d

# port in use
sudo ss -ltnp 'sport = :8080'
sudo kill -TERM <pid>          # graceful first`
          },
          tips: [
            "Don't `rm` a log that a process is writing to. Truncate it (`truncate -s 0 file` or `: > file`) so the space is freed immediately.",
            "`ulimit -n` in your shell is not the limit of a systemd service. Check `/proc/<pid>/limits` and set `LimitNOFILE=` in the unit.",
            "Before restarting a misbehaving process, grab evidence: thread dump, `ss -s`, `top` snapshot, last log lines."
          ],
          qa: [
            ["A server says “No space left on device”. Walk me through it.", "First `df -h` to see which filesystem is full, and `df -i` in case it's **inodes**. Then drill down with `du -xh --max-depth=1 /path | sort -h` to find the large directory, usually logs, Docker data, temp files or core dumps. If `df` and `du` disagree, use `lsof +L1` to find **deleted files still held open** and restart or truncate them. Free space safely (compress/rotate logs, `docker system prune`, `journalctl --vacuum-size`), then add logrotate and a disk-usage alert."],
            ["A process is using 100% CPU. What do you do?", "Identify it with `top`/`htop` and see whether it's user (`us`) or kernel (`sy`) time. Look at its threads with `top -H -p PID`, sample what it's doing with `strace -cp PID`, `perf top -p PID` or a runtime tool like `jstack`/`py-spy`, and check its logs and recent deploys. If it's harming the box, lower its priority with `renice` or limit it with a cgroup while you investigate, rather than blindly killing it."],
            ["Your app fails to start with “Address already in use”. How do you fix it?", "Find the owner: `sudo ss -ltnp | grep :8080` or `lsof -i :8080`. If it's an old copy of the app (a previous run, a stuck container), stop it gracefully with `kill` or `systemctl stop`. If another service legitimately uses the port, change your port. If it's only sockets in `TIME_WAIT` after a restart, the server should set **SO_REUSEADDR**."],
            ["Users say the server is slow. How do you approach it?", "Clarify: everything or one endpoint, since when, what changed. Then check resources with the **USE method**: `uptime` (load trend), `dmesg` (errors, OOM), `vmstat` (run queue, swapping, I/O wait), `iostat` (disk), `free` (memory), `sar -n DEV` (network), `top` (which process). If the host looks healthy, move to the app: logs, slow queries, connection pools, downstream latency (`curl -w` timings), DNS. Fix, then add monitoring for that signal."]
          ]
        }
      ]
    }
  ]
});
