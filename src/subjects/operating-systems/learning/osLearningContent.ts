import { LearningTopicGuide, NpcDefinition } from '../../contracts/SubjectModule';

export const OS_LEARNING_GUIDES: LearningTopicGuide[] = [
  {
    id: 'guide_cpu_scheduling',
    subjectId: 'operating-systems',
    title: 'CPU Scheduling (FCFS, SJF, SRTF, Priority, Round Robin)',
    definition:
      'CPU scheduling is the kernel subsystem that selects which ready-state process or kernel thread runs on a CPU core next when the CPU becomes idle or a quantum/interrupt preempts the current thread.',
    whyItMatters:
      'Without smart scheduling, interactive apps freeze behind long batch jobs (the convoy effect) and CPU utilization drops while processes wait.',
    realWorldApplication:
      'Linux uses the Completely Fair Scheduler (CFS) / EEVDF to balance latency and fairness across desktop and server workloads; Windows and RTOS kernels use multi-level priority queues with time slicing.',
    architecture:
      'Processes move between Job Pool -> Ready Queue (PCB references) -> CPU Core -> Waiting/I-O Queue -> Terminated.',
    workingMechanism:
      'Non-preemptive policies (FCFS, SJF) hold the CPU until completion or blocking; preemptive policies (SRTF, Round Robin) interrupt execution on shorter arrivals or quantum expiry.',
    stepByStepExample: [
      'Dataset arriving at t = 0: P1 (8 ms), P2 (2 ms), P3 (5 ms), P4 (1 ms).',
      'Under Shortest Job First (SJF), sort by shortest burst: P4 (1) -> P2 (2) -> P3 (5) -> P1 (8).',
      'Waiting times: P4 = 0 ms, P2 = 1 ms, P3 = 1+2 = 3 ms, P1 = 1+2+5 = 8 ms.',
      'Average Waiting Time = (0 + 1 + 3 + 8) / 4 = 12 / 4 = 3.00 ms (provably optimal for non-preemptive scheduling).'
    ],
    visualDiagramText: 'Ready Queue [P1:8, P2:2, P3:5, P4:1] --(SJF)--> Gantt: |P4 0..1|P2 1..3|P3 3..8|P1 8..16|',
    commonMistakes: [
      'Confusing Turnaround Time (Completion - Arrival) with Waiting Time (Turnaround - Burst).',
      'Forgetting arrival times when comparing preemptive SRTF against SJF.',
      'Using Round Robin with an overly tiny quantum, causing excessive context-switch overhead.'
    ],
    practiceChallenge:
      'Collect all 4 Process Cubes in the CPU Scheduling Arena, load them onto the Ready Queue pedestals, and achieve 3.00 ms average waiting time on the CPU Control Panel.',
    furtherReading: [
      'Silberschatz, Galvin, Gagne — Operating System Concepts, Ch. 5 (CPU Scheduling)',
      'Arpaci-Dusseau — Operating Systems: Three Easy Pieces (OSTEP), Scheduling Chapters'
    ],
    hints: [
      'Walk into the CPU Scheduling Arena (northwest lab) and pick up [F] the 4 glowing Process Cubes to inspect their burst times.',
      'Shortest Job First minimizes average waiting time by running shorter bursts before longer ones so fewer processes wait behind a long job.',
      'Order the processes from smallest burst (P4 = 1 ms) to largest (P1 = 8 ms): P4 -> P2 -> P3 -> P1 gives (0+1+3+8)/4 = 3.00 ms.'
    ]
  },
  {
    id: 'guide_deadlock',
    subjectId: 'operating-systems',
    title: "Deadlocks, Coffman Conditions & Banker's Algorithm",
    definition:
      'A deadlock is a permanent stall in which a set of processes each hold at least one resource while waiting indefinitely for resources held by other processes in the same cycle.',
    whyItMatters:
      'Deadlocks silently freeze database transactions, kernel locks, and distributed services until an external watchdog or administrator intervenes.',
    realWorldApplication:
      'Linux kernel lockdep validates lock acquisition order at runtime to prevent AB-BA deadlocks; PostgreSQL detects wait-for cycles and aborts a victim transaction.',
    architecture:
      'Modeled with Resource Allocation Graphs (processes <-> resource instances) and Wait-For Graphs (process -> process edges).',
    workingMechanism:
      'All 4 Coffman conditions must hold simultaneously: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Breaking any single condition prevents deadlock; Banker’s Algorithm avoids unsafe states by checking Need <= Work before granting requests.',
    stepByStepExample: [
      'Cycle: T1 holds R_A & waits for R_B; T2 holds R_B & waits for R_C; T3 holds R_C & waits for R_A.',
      'Check Wait-For Graph: T1 -> T2 -> T3 -> T1 forms a closed directed cycle.',
      'To recover via preemption, evaluate victim trade-offs: rollback cost (progress lost), I/O side effects, priority, and resources freed.',
      'To avoid deadlocks altogether, enforce total lock ordering or run Banker’s safety check.'
    ],
    visualDiagramText: 'T1 --waits--> [R_B] <--held-- T2 --waits--> [R_C] <--held-- T3 --waits--> [R_A] <--held-- T1',
    commonMistakes: [
      'Assuming a cycle in a multi-instance Resource Allocation Graph always implies deadlock (it is necessary, only sufficient when each resource has 1 instance).',
      'Assuming victim selection always picks the lowest-progress thread without checking rollback safety, priority, or starvation.'
    ],
    practiceChallenge:
      'Inspect the circular dependency pillars in the Deadlock Dungeon, toggle the Lock-Breaker switch to break Hold-and-Wait / Circular Wait, and verify a Safe Sequence in Banker’s Terminal.',
    furtherReading: [
      'Silberschatz — Operating System Concepts, Ch. 8 (Deadlocks)',
      'Coffman, Elphick, Shoshani (1971) — System Deadlocks'
    ],
    hints: [
      'Visit the Deadlock Dungeon (northeast purple fortress) and inspect the three cycling Thread Pedestals.',
      'Notice which threads are actually inside the T1 -> T2 -> T3 cycle versus T4 (running independently on R_D).',
      'Break the cycle on the Lock-Breaker switch, then open the Banker Terminal to verify Need <= Available for a safe execution order.'
    ]
  },
  {
    id: 'guide_memory',
    subjectId: 'operating-systems',
    title: 'Virtual Memory, Paging, TLB & Page Replacement',
    definition:
      'Virtual memory separates the contiguous address space seen by a process from fragmented physical RAM frames using page tables managed by the MMU.',
    whyItMatters:
      'Allows programs larger than physical RAM to execute safely in isolated address spaces while caching active working sets in RAM.',
    realWorldApplication:
      'x86-64 hardware MMUs use 4/5-level page tables accelerated by an on-chip Translation Lookaside Buffer (TLB); Linux uses clock/LRU-approximated page reclaim (kswapd).',
    architecture:
      'Virtual Address = [Page Number p | Offset d]. MMU checks TLB -> Page Table -> Physical Frame f -> Physical Address = f * PageSize + d.',
    workingMechanism:
      'When a referenced page is absent from RAM, a Page Fault traps into the OS, which picks a victim frame via FIFO, LRU, or Optimal (Belady) replacement.',
    stepByStepExample: [
      'RAM frames (3 slots): [Frame 0: Page 7, Frame 1: Page 0, Frame 2: Page 1] with Page 7 least recently used.',
      'CPU requests Page 2 -> Page Fault!',
      'Under LRU, evict Page 7 (longest time since last access) and load Page 2 into Frame 0 -> [2, 0, 1].',
      'Address translation example (4096-byte pages): VA 8448 -> Page 2, Offset 256 -> Physical = Frame 0 * 4096 + 256 = 256.'
    ],
    visualDiagramText: 'VA (p | d) --> [TLB?] --miss--> [Page Table[p] = f] --> PA (f | d)',
    commonMistakes: [
      'Adding frame number directly to offset instead of multiplying frame number by page size.',
      'Believing FIFO always beats or matches LRU — FIFO can suffer Belady’s Anomaly (more frames causing more faults!).'
    ],
    practiceChallenge:
      'Load Page Cubes into the 3 physical RAM Frame Pedestals in the Virtual Memory Lab, then solve the LRU & address-translation simulation on the MMU Terminal.',
    furtherReading: [
      'OSTEP — Paging, TLBs, and Beyond Physical Memory: Policies',
      'Silberschatz — Operating System Concepts, Ch. 9 & 10'
    ],
    hints: [
      'Enter the Virtual Memory Lab (north emerald keep) and inspect the 3 physical RAM frame slots.',
      'LRU evicts the resident page whose most recent access timestamp is oldest.',
      'With frames [7, 0, 1] in LRU-to-MRU order, Page 7 is oldest and must be evicted when Page 2 arrives.'
    ]
  },
  {
    id: 'guide_synchronization',
    subjectId: 'operating-systems',
    title: 'Process Synchronization, Mutexes, Semaphores & Classic Problems',
    definition:
      'Synchronization coordinates concurrent threads accessing shared mutable state so executions remain deterministic and free of data races.',
    whyItMatters:
      'Unsynchronized read-modify-write sequences cause lost updates, corrupted kernel structures, and Heisenbugs that vanish under debuggers.',
    realWorldApplication:
      'POSIX pthreads mutexes/condition variables, Java monitors, Linux futexes, and bounded ring buffers in audio/network drivers.',
    architecture:
      'Critical Section guarded by Mutex (ownership binary lock) or Semaphore (counting wait/signal operations).',
    workingMechanism:
      'Mutual exclusion ensures only one thread enters a critical section at once; semaphores track available slots (empty/full) in Producer-Consumer and break symmetry in Dining Philosophers via resource hierarchy.',
    stepByStepExample: [
      'Without a mutex, Thread A and Thread B both read counter=0 and write 1 (lost update!).',
      'Engaging the Mutex Lever serializes Thread A -> counter=1, then Thread B -> counter=2.',
      'In Dining Philosophers, acquiring the lower-numbered chopstick first eliminates circular wait.'
    ],
    visualDiagramText: 'Entry Section (lock mutex) -> [ Critical Section ] -> Exit Section (unlock mutex)',
    commonMistakes: [
      'Calling wait(mutex) before wait(empty) in Producer-Consumer, causing deadlock when the buffer is full.',
      'Confusing mutex ownership (only owner unlocks) with signaling semaphores.'
    ],
    practiceChallenge:
      'Flip the physical Mutex Gate Switch in the Synchronization Factory, inspect the Dining Philosophers table, and verify a zero-race-error simulation.',
    furtherReading: [
      'OSTEP — Concurrency: Locks, Semaphores, and Condition Variables',
      'Dijkstra (1965) — Cooperating Sequential Processes'
    ],
    hints: [
      'Unlock the Synchronization Factory by completing the CPU or Deadlock mission, then enter the eastern factory.',
      'Look for the red/green Mutex Gate Lever beside the animated conveyor pistons.',
      'Flip the Mutex Gate Switch [E] to engage mutual exclusion, then run both race_condition and mutex_protected checks on the Sync Console.'
    ]
  },
  {
    id: 'guide_filesystem',
    subjectId: 'operating-systems',
    title: 'File Systems, Inodes, Directories & Block Allocation',
    definition:
      'A file system organizes raw disk blocks into persistent named files and hierarchical directories backed by metadata descriptors called inodes.',
    whyItMatters:
      'Determines sequential/random I/O throughput, external fragmentation, crash consistency, and access security.',
    realWorldApplication:
      'Linux ext4 (extent trees + inodes), FAT32 (linked File Allocation Table), NTFS (MFT), and ZFS/Btrfs.',
    architecture:
      'Superblock -> Inode Bitmap -> Data Block Bitmap -> Inode Table -> Data Blocks.',
    workingMechanism:
      'Contiguous allocation uses (start, length) for fast sequential reads but suffers external fragmentation. Linked allocation chains blocks via pointers (no external fragmentation, slow random access). Indexed allocation stores all data pointers in an index block (fast random access, index overhead).',
    stepByStepExample: [
      'Create /kernel.bin (3 blocks) and /log.txt (2 blocks), then delete /kernel.bin and create /swap.dat (4 blocks).',
      'Contiguous allocation fails if no 4-block contiguous run exists despite 5 free blocks!',
      'Indexed allocation succeeds using 1 index block + 4 scattered data blocks.'
    ],
    visualDiagramText: 'Directory ("/log.txt" -> inode 3) --> Inode 3 (rw-r--r--, index=4) --> Data Blocks [5, 6]',
    commonMistakes: [
      'Forgetting that Indexed allocation consumes 1 extra block for the index block itself.',
      'Assuming renaming/moving a file within the same filesystem copies data blocks (it updates directory entries while preserving the inode).'
    ],
    practiceChallenge:
      'Descend to the File System Underground, inspect the Inode Rack, and execute file allocation operations across the glowing 16-block storage array.',
    furtherReading: [
      'Silberschatz — Operating System Concepts, Ch. 13 & 14 (File-System Interface & Implementation)',
      'OSTEP — Files and Directories / File System Implementation'
    ],
    hints: [
      'Head to the File System Underground vault (southeast) and inspect the 16 glowing Disk Block columns.',
      'Compare contiguous allocation versus indexed allocation when free blocks are scattered.',
      'Use the Inode Terminal to create, chmod, move, and allocate files cleanly without failed operations.'
    ]
  },
  {
    id: 'guide_disk',
    subjectId: 'operating-systems',
    title: 'Disk Scheduling Algorithms (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK)',
    definition:
      'Disk scheduling orders pending cylinder I/O requests to minimize mechanical seek time (arm movement across concentric magnetic tracks).',
    whyItMatters:
      'Mechanical seek latency dominates HDD performance (milliseconds vs nanoseconds of RAM), directly impacting system I/O throughput.',
    realWorldApplication:
      'OS block-layer I/O schedulers (mq-deadline, BFQ, legacy Elevator/CFQ) and request merging in storage controllers.',
    architecture:
      'Disk Platter (tracks 0..199) + Rotating Spindle + Actuator Arm serving an incoming Cylinder Request Queue.',
    workingMechanism:
      'FCFS serves in arrival order; SSTF picks nearest cylinder (can starve outer tracks); SCAN (Elevator) sweeps to cylinder 0 or 199 and reverses; C-SCAN wraps for uniform wait times; LOOK/C-LOOK reverse at the last pending request instead of hitting disk boundaries.',
    stepByStepExample: [
      'Head at 53, requests [98, 183, 37, 122, 14, 124, 65, 67], max=199.',
      'FCFS moves 640 cylinders; SSTF moves 236 cylinders; LOOK (up) moves 299 cylinders.',
      'Total movement = sum(|next - current|) across the exact served sequence.'
    ],
    visualDiagramText: 'Head(53) -> 65 -> 67 -> 98 -> 122 -> 124 -> 183 -> 37 -> 14  [LOOK Elevator Sweep]',
    commonMistakes: [
      'In SCAN/C-SCAN, forgetting to include the boundary cylinder (0 or 199) before reversing or wrapping.',
      'Counting the C-SCAN wrap jump (e.g. 199 -> 0) inconsistently — standard textbook calculations include the full arm travel distance.'
    ],
    practiceChallenge:
      'Inspect the spinning 3D Disk Platter in the Disk Scheduling Facility, toggle the Head Calibration switch, and benchmark SSTF/SCAN/LOOK seek movement.',
    furtherReading: [
      'Silberschatz — Operating System Concepts, Ch. 11 (Mass-Storage Structure)'
    ],
    hints: [
      'Walk to the Disk Scheduling Facility (southwest) where the giant disk platter rotates.',
      'Compare FCFS seek distance against SSTF and LOOK on the same request queue.',
      'Run the Disk Console simulation and verify that SSTF or LOOK significantly beats FCFS total head movement.'
    ]
  }
];

export const OS_NPCS: NpcDefinition[] = [
  {
    id: 'npc_prof_turing',
    name: 'OS Professor',
    role: 'Campus Guide: All 6 Operating Systems Labs',
    zoneId: 'kernel_hub',
    position: { x: 0, y: 0, z: 10 },
    knowledgeDomain: 'Operating Systems (CPU, Deadlocks, Memory, Sync, Files, Disk)',
    greeting:
      'Welcome to OSQuest! Walk with me around the campus labs and press [E] anytime to learn each concept step by step.',
    missionId: 'os_mission_cpu',
    guideId: 'guide_cpu_scheduling',
    tintHex: 0x3b82f6
  }
];
