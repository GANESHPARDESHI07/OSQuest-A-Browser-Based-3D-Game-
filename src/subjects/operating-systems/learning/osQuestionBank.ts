import { LearningModuleId, LearningQuizQuestion } from '../../../ui/learning-guide/LearningGuideTypes';

/**
 * Extensive foundational Operating Systems question bank (96 questions across 6 modules:
 * 16 deep scenario/calculation/conceptual questions per module) designed to build genuine
 * systems reasoning and serve randomized, non-repeating sets across restarts.
 */
export const OS_QUESTION_BANK: Record<LearningModuleId, LearningQuizQuestion[]> = {
  cpu: [
    {
      id: 'cpu_q1',
      question: 'For processes P1(8ms), P2(2ms), P3(5ms), P4(1ms) arriving at t=0, what is the optimal SJF average waiting time?',
      options: ['3.00 ms (P4 → P2 → P3 → P1)', '3.25 ms', '6.50 ms', '4.00 ms'],
      correctIndex: 0,
      explanation: 'Sorting by shortest burst gives P4(0), P2(1), P3(3), P1(8) ms waiting: (0+1+3+8)/4 = 3.00 ms.'
    },
    {
      id: 'cpu_q2',
      question: 'What happens to a Running process when it requests a disk read (I/O)?',
      options: [
        'It stays spinning on the CPU core until the disk finishes',
        'It moves to the Waiting / Blocked Queue for the I/O device while another Ready process takes the CPU',
        'It is immediately terminated',
        'It skips the Ready Queue and moves straight to Terminated'
      ],
      correctIndex: 1,
      explanation: 'Moving blocked processes to the Waiting Queue lets the scheduler dispatch another Ready process, keeping CPU utilization high.'
    },
    {
      id: 'cpu_q3',
      question: 'What is the main risk of choosing an extremely small Time Quantum in Round Robin?',
      options: [
        'High context-switch overhead reducing effective CPU throughput',
        'Starvation of short interactive processes',
        'FCFS convoy effect',
        'Zero memory protection'
      ],
      correctIndex: 0,
      explanation: 'Every quantum expiration incurs a context switch saving/restoring PCB registers and flushing/warming caches.'
    },
    {
      id: 'cpu_q4',
      question: 'P1 arrives at t=0 (burst 7ms), P2 arrives at t=2 (burst 4ms), P3 arrives at t=4 (burst 1ms). Under preemptive SRTF, when is P1 first preempted?',
      options: [
        'At t=2, because P2 has burst 4ms < P1 remaining burst 5ms',
        'At t=4, because P3 has burst 1ms',
        'Never, because P1 arrived first',
        'At t=7, when P1 completes'
      ],
      correctIndex: 0,
      explanation: 'At t=2, P1 has 5ms remaining while newly arrived P2 needs only 4ms, so SRTF preempts P1 immediately.'
    },
    {
      id: 'cpu_q5',
      question: 'A batch job takes 30ms CPU burst followed by 5 interactive jobs of 1ms each arriving just after t=0. Which pathology occurs under FCFS?',
      options: [
        'Belady’s Anomaly',
        'Convoy Effect — short jobs stall behind the long CPU-bound job',
        'Priority Inversion',
        'Internal Fragmentation'
      ],
      correctIndex: 1,
      explanation: 'In FCFS, short jobs pile up behind one long CPU-bound job, causing poor average waiting and response times.'
    },
    {
      id: 'cpu_q6',
      question: 'How does Round Robin behave if the time quantum q is larger than the longest process burst in the ready queue?',
      options: [
        'It behaves identically to Shortest Job First (SJF)',
        'It degenerates into First-Come, First-Served (FCFS)',
        'It causes permanent starvation',
        'It preempts every 1 millisecond anyway'
      ],
      correctIndex: 1,
      explanation: 'If no process ever exceeds the quantum, every process finishes before preemption, matching FCFS order.'
    },
    {
      id: 'cpu_q7',
      question: 'A process arrives at t=3ms, starts running for the first time at t=7ms, and finishes at t=15ms with a 5ms burst. What are its Response Time and Turnaround Time?',
      options: [
        'Response = 4ms, Turnaround = 12ms',
        'Response = 7ms, Turnaround = 15ms',
        'Response = 3ms, Turnaround = 10ms',
        'Response = 4ms, Turnaround = 7ms'
      ],
      correctIndex: 0,
      explanation: 'Response = FirstStart(7) - Arrival(3) = 4ms; Turnaround = Completion(15) - Arrival(3) = 12ms.'
    },
    {
      id: 'cpu_q8',
      question: 'Which pair of scheduling policies can starve low-priority or long-burst jobs without aging?',
      options: [
        'FCFS and Round Robin',
        'Priority Scheduling and Shortest Job First (SJF)',
        'Round Robin and Fair-Share',
        'FIFO and Lottery Scheduling'
      ],
      correctIndex: 1,
      explanation: 'Continuous arrival of higher-priority or shorter jobs can indefinitely postpone lower-priority/longer jobs.'
    },
    {
      id: 'cpu_q9',
      question: 'How does "Aging" solve starvation in priority scheduling?',
      options: [
        'Terminating processes older than 10 seconds',
        'Gradually increasing the priority of processes that wait in the Ready Queue for a long time',
        'Lowering the CPU clock frequency',
        'Running FCFS during peak load only'
      ],
      correctIndex: 1,
      explanation: 'Aging ensures every waiting process eventually rises to the highest priority and gets scheduled.'
    },
    {
      id: 'cpu_q10',
      question: 'In a Multi-Level Feedback Queue (MLFQ), why is a process demoted to a lower-priority queue if it consumes its full time quantum?',
      options: [
        'To penalize CPU-bound jobs and keep interactive/I-O-bound jobs responsive in top queues',
        'Because its PCB was corrupted',
        'To prevent it from performing disk I/O',
        'To force Round Robin into FCFS'
      ],
      correctIndex: 0,
      explanation: 'Processes that yield early for I/O stay in high-priority queues for snappy interactivity; CPU hogs sink to longer-quantum background queues.'
    },
    {
      id: 'cpu_q11',
      question: 'If a single-core CPU spends 80% of a 10-second interval executing user/kernel jobs and 20% idle waiting for I/O, what is CPU Utilization, and why can overlapping I/O raise it?',
      options: [
        'Utilization is 80%; multiprogramming lets another Ready job use the CPU while one blocks on I/O',
        'Utilization is 20%; DMA disables the CPU',
        'Utilization is 100% because waiting counts as work',
        'Utilization cannot exceed 50% with interrupts'
      ],
      correctIndex: 0,
      explanation: 'Multiprogramming keeps multiple jobs in RAM so when one blocks on I/O, the scheduler runs another.'
    },
    {
      id: 'cpu_q12',
      question: 'Why does Linux CFS (Completely Fair Scheduler) pick the runnable task with the smallest virtual runtime (vruntime)?',
      options: [
        'Because smaller vruntime means the task has received less weighted CPU time so far',
        'Because smaller vruntime means the task uses less RAM',
        'Because CFS implements strict non-preemptive FCFS',
        'To maximize convoy effect'
      ],
      correctIndex: 0,
      explanation: 'CFS tracks weighted CPU usage in vruntime and always dispatches the task furthest behind on fair CPU share.'
    },
    {
      id: 'cpu_q13',
      question: 'Suppose context switching takes 1ms and the Round Robin time quantum is 4ms. Roughly what fraction of CPU time is lost purely to context switches when jobs exceed 4ms?',
      options: ['5%', '20% (1ms out of every 5ms cycle)', '50%', '25%'],
      correctIndex: 1,
      explanation: 'Each 4ms run + 1ms context switch takes 5ms total, so 1/5 = 20% of CPU time goes to switching overhead.'
    },
    {
      id: 'cpu_q14',
      question: 'For a single job whose Turnaround Time is 18ms and Burst Time is 6ms (no I/O), what was its total Waiting Time?',
      options: ['24ms', '12ms', '3ms', '6ms'],
      correctIndex: 1,
      explanation: 'Turnaround Time = Waiting Time + Burst Time, so Waiting Time = 18 - 6 = 12ms.'
    },
    {
      id: 'cpu_q15',
      question: 'Which statement accurately compares non-preemptive SJF and preemptive SRTF?',
      options: [
        'SRTF achieves less than or equal average waiting time compared to SJF, at the cost of extra context switches',
        'SJF always beats SRTF on interactive response time',
        'Neither algorithm uses burst estimates',
        'SRTF causes convoy effect behind long jobs'
      ],
      correctIndex: 0,
      explanation: 'SRTF can interrupt a long running job when a shorter job arrives, achieving minimal average wait across arbitrary arrival times.'
    },
    {
      id: 'cpu_q16',
      question: 'Why do real operating systems predict future CPU burst lengths using exponential averaging rather than knowing exact future bursts?',
      options: [
        'A kernel cannot know in advance when a user program will block for I/O or exit',
        'Exponential averaging requires no Ready Queue',
        'Hardware timers cannot measure milliseconds',
        'It eliminates the need for a PCB'
      ],
      correctIndex: 0,
      explanation: 'True SJF/SRTF require future knowledge; OSes approximate burst duration from recent burst history.'
    }
  ],

  deadlock: [
    {
      id: 'dl_q1',
      question: 'In a Resource Allocation Graph (RAG), what does a directed edge from a Resource node to a Process node (R → P) represent?',
      options: [
        'Process P is requesting an instance of Resource R',
        'One instance of Resource R is currently allocated to Process P',
        'Resource R has been preempted permanently',
        'Process P has terminated'
      ],
      correctIndex: 1,
      explanation: 'Allocation edges point Resource → Process (R → P); Request edges point Process → Resource (P → R).'
    },
    {
      id: 'dl_q2',
      question: 'When does a directed cycle in a Resource Allocation Graph NOT guarantee a deadlock?',
      options: [
        'When each resource type has multiple instances and unblocked processes can finish and release units',
        'When Mutual Exclusion is enabled on every resource',
        'When all processes hold 100% of their maximum claim',
        'When Wait-For Graphs are used with single-instance locks'
      ],
      correctIndex: 0,
      explanation: 'A cycle is necessary for deadlock, but only sufficient when every resource has 1 instance. Extra releasable units allow reduction.'
    },
    {
      id: 'dl_q3',
      question: 'Which Coffman condition is eliminated when threads must acquire locks in strictly ascending ID order?',
      options: ['Mutual Exclusion', 'No Preemption', 'Circular Wait', 'Hold and Wait'],
      correctIndex: 2,
      explanation: 'Total lock ordering guarantees no closed dependency cycle can ever form, breaking Circular Wait.'
    },
    {
      id: 'dl_q4',
      question: 'Thread A runs lock(M1); lock(M2) while Thread B runs lock(M2); lock(M1). Which situation can occur?',
      options: [
        'AB-BA deadlock when A holds M1 and B holds M2 simultaneously',
        'Belady’s Anomaly',
        'Guaranteed faster throughput',
        'Automatic lock preemption by the CPU'
      ],
      correctIndex: 0,
      explanation: 'Opposite lock acquisition orders create a circular wait if both threads acquire their first lock before either gets the second.'
    },
    {
      id: 'dl_q5',
      question: 'In Banker’s Algorithm, Process P2 has Max = [5, 3, 2] and Allocation = [2, 1, 2]. What is P2’s Need vector?',
      options: ['[7, 4, 4]', '[3, 2, 0]', '[2, 1, 2]', '[3, 2, 2]'],
      correctIndex: 1,
      explanation: 'Need = Max - Allocation = [5-2, 3-1, 2-2] = [3, 2, 0].'
    },
    {
      id: 'dl_q6',
      question: 'In Banker’s Algorithm, Available = [2, 1, 0]. P1 has Need = [2, 2, 0] and P2 has Need = [1, 1, 0]. Which process can safely run first?',
      options: [
        'P1, because 2 <= 2',
        'P2, because Need [1, 1, 0] <= Available [2, 1, 0] for every resource type',
        'Both can run immediately',
        'Neither — the system is already deadlocked'
      ],
      correctIndex: 1,
      explanation: 'Every component of Need must be <= Work. P1 needs 2 of R2 while only 1 is available, whereas P2’s [1, 1, 0] <= [2, 1, 0].'
    },
    {
      id: 'dl_q7',
      question: 'True or False: Entering an "Unsafe" state in Banker’s Algorithm means the system is immediately deadlocked.',
      options: [
        'True — unsafe and deadlocked are identical',
        'False — unsafe means a worst-case sequence of future requests COULD lead to deadlock, not that one has occurred yet',
        'True — all processes stop instantly',
        'False — unsafe states guarantee zero deadlock'
      ],
      correctIndex: 1,
      explanation: 'An unsafe state loses the guarantee of a safe sequence if every process claims its full Max, though processes might release early in practice.'
    },
    {
      id: 'dl_q8',
      question: 'If a protocol forces a process to release all currently held resources whenever a new request is denied, which Coffman condition is prevented?',
      options: ['Mutual Exclusion', 'Hold and Wait', 'Circular Wait', 'Starvation'],
      correctIndex: 1,
      explanation: 'Releasing held resources on failure (or requesting all resources atomically up front) breaks Hold and Wait.'
    },
    {
      id: 'dl_q9',
      question: 'Why is breaking the "Mutual Exclusion" Coffman condition impossible for most hardware/kernel resources like mutex locks or printers?',
      options: [
        'Some resources are inherently non-shareable and would suffer data corruption if used concurrently',
        'CPUs cannot count past 1',
        'Mutual Exclusion is optional in critical sections',
        'It causes Belady’s Anomaly'
      ],
      correctIndex: 0,
      explanation: 'A mutex or printer cannot be safely shared simultaneously without corrupting state or output.'
    },
    {
      id: 'dl_q10',
      question: 'How does Deadlock differ from Livelock?',
      options: [
        'In deadlock, threads are blocked indefinitely; in livelock, threads actively keep executing/retrying state changes without making progress',
        'Livelock only occurs on single-core CPUs',
        'Deadlock uses CPU 100%, livelock uses 0%',
        'They are identical terms'
      ],
      correctIndex: 0,
      explanation: 'Livelocked threads stay runnable (e.g., two people stepping side-to-side in a hallway) while deadlocked threads sleep forever waiting for locks.'
    },
    {
      id: 'dl_q11',
      question: 'What is the main drawback of the "Ostrich Algorithm" (ignoring deadlocks) used by many desktop OSes?',
      options: [
        'It doubles context-switch latency',
        'If a kernel or app deadlock actually occurs, the user or watchdog must manually kill/reboot the stuck component',
        'It prevents multi-threading',
        'It violates Mutual Exclusion'
      ],
      correctIndex: 1,
      explanation: 'Most general-purpose OSes treat rare deadlocks as an acceptable trade-off vs continuous avoidance overhead, relying on user/admin recovery.'
    },
    {
      id: 'dl_q12',
      question: 'In Deadlock Recovery by process termination, why is terminating the youngest/lowest-cost process sometimes risky if done repeatedly?',
      options: [
        'That process may suffer starvation if the same victim is aborted over and over',
        'Terminating a process never frees its resources',
        'It converts RAG into FCFS',
        'It increases RAM size'
      ],
      correctIndex: 0,
      explanation: 'Always picking the same cheapest victim can starve it; systems include rollback count in the victim cost metric.'
    },
    {
      id: 'dl_q13',
      question: 'A system has 3 identical tape drives and 3 processes, each needing at most 2 drives. Can a deadlock ever occur?',
      options: [
        'Yes, if each process holds 1 drive and requests 1 more',
        'No — with 3 drives and 3 processes (max 2 each), at worst each holds 1, leaving 0 free? Wait: 3 processes * (2-1) = 3, actually wait — let’s check: if 3 drives exist and all 3 hold 1, 0 remain and all wait for a 2nd -> YES!',
        'No, because 3 == 3',
        'Only if a 4th drive is added'
      ],
      correctIndex: 0,
      explanation: 'With 3 processes each needing 2 drives, 3 * (2 - 1) = 3 drives can be held simultaneously with 0 left, deadlocking all 3! You need >= 4 drives to guarantee deadlock-freedom.'
    },
    {
      id: 'dl_q14',
      question: 'What is the MINIMUM number of identical resource units needed to guarantee deadlock-freedom for 4 processes that each have Max = 3?',
      options: ['8 units', '9 units', '12 units', '4 units'],
      correctIndex: 1,
      explanation: 'Worst-case without finishing is each holding Max - 1 = 2 units (4 * 2 = 8). Adding 1 more unit (9 total) guarantees at least one process finishes.'
    },
    {
      id: 'dl_q15',
      question: 'What does Linux’s `lockdep` runtime validator check to catch potential deadlocks BEFORE they ever hang in production?',
      options: [
        'It records lock acquisition order classes and flags any cyclic lock-order inversion even if no contention happened yet',
        'It runs Banker’s Algorithm on every `malloc()` call',
        'It disables interrupts across all cores',
        'It forces FCFS disk scheduling'
      ],
      correctIndex: 0,
      explanation: 'By tracking directed edges between lock classes, `lockdep` proves whether a circular-wait cycle is structurally possible.'
    },
    {
      id: 'dl_q16',
      question: 'In a Wait-For Graph (derived from a single-instance RAG), what does an edge P1 → P2 signify?',
      options: [
        'P1 is waiting for a resource currently held by P2',
        'P1 spawned child process P2',
        'P2 has higher scheduling priority than P1',
        'P1 and P2 share read-only memory'
      ],
      correctIndex: 0,
      explanation: 'A Wait-For Graph collapses R nodes: if P1 requests R and R is allocated to P2, Wait-For has edge P1 → P2.'
    }
  ],

  memory: [
    {
      id: 'mem_q1',
      question: 'RAM frames hold [7, 0, 1] where Page 7 is least recently used. Page 2 arrives. Which page does LRU evict?',
      options: ['Page 7', 'Page 0', 'Page 1', 'Page 2'],
      correctIndex: 0,
      explanation: 'LRU evicts the resident page untouched for the longest time — Page 7.'
    },
    {
      id: 'mem_q2',
      question: 'With 4096-byte pages, Virtual Address 8448 maps to Page 2, Offset 256. If Page 2 resides in Frame 3, what is the Physical Address?',
      options: ['3 + 256 = 259', '3 × 4096 + 256 = 12544', '2 × 4096 + 256 = 8448', '4096 × 256 + 3 = 1048579'],
      correctIndex: 1,
      explanation: 'Physical Address = FrameNumber × PageSize + Offset = 3 × 4096 + 256 = 12544.'
    },
    {
      id: 'mem_q3',
      question: 'Which replacement policy can suffer from Belady’s Anomaly (more physical frames causing MORE page faults)?',
      options: ['Optimal', 'LRU', 'FIFO', 'Clock (Second-Chance with stack property)'],
      correctIndex: 2,
      explanation: 'FIFO is not a stack algorithm, so adding frames can counter-intuitively increase page faults on certain reference strings.'
    },
    {
      id: 'mem_q4',
      question: 'A 32-bit virtual address system uses 4 KB (2^12 byte) pages. How many bits are used for the Page Number and Page Offset?',
      options: [
        '12 bits Page Number, 20 bits Offset',
        '20 bits Page Number, 12 bits Offset',
        '16 bits Page Number, 16 bits Offset',
        '8 bits Page Number, 24 bits Offset'
      ],
      correctIndex: 1,
      explanation: '4 KB = 2^12 bytes requires 12 offset bits; the remaining 32 - 12 = 20 high bits index the virtual page number.'
    },
    {
      id: 'mem_q5',
      question: 'A TLB lookup takes 10 ns and a main RAM access takes 100 ns. With a 90% TLB hit rate (single-level page table), what is the Effective Access Time (EAT)?',
      options: [
        '120 ns',
        '100 ns',
        '210 ns',
        '110 ns'
      ],
      correctIndex: 0,
      explanation: 'Hit (0.9): 10 + 100 = 110ns. Miss (0.1): 10 + 100 (page table) + 100 (data) = 210ns. EAT = 0.9*110 + 0.1*210 = 99 + 21 = 120 ns.'
    },
    {
      id: 'mem_q6',
      question: 'Why do 64-bit architectures use multi-level (hierarchical) page tables instead of a single flat array?',
      options: [
        'A flat page table for a 48-bit or 64-bit space would consume gigabytes per process even when most virtual pages are unmapped',
        'Multi-level tables eliminate the need for a TLB',
        'Flat page tables cannot store 4 KB offsets',
        'Multi-level tables prevent page faults completely'
      ],
      correctIndex: 0,
      explanation: 'Hierarchical page tables only allocate inner page-table pages for virtual address ranges actually mapped by the process.'
    },
    {
      id: 'mem_q7',
      question: 'Why does paging eliminate External Fragmentation while still having small Internal Fragmentation?',
      options: [
        'Any free physical frame can hold any virtual page (no contiguous run needed), while the last page of a segment may be partially unused',
        'Paging compacts RAM every millisecond',
        'Pages have variable sizes',
        'Paging disables virtual addresses'
      ],
      correctIndex: 0,
      explanation: 'Fixed-size frames fit anywhere in RAM (zero external fragmentation), though a process rarely ends on an exact page boundary (avg half-page internal fragmentation).'
    },
    {
      id: 'mem_q8',
      question: 'What is "Thrashing" in virtual memory systems?',
      options: [
        'A process spends more time paging frames in and out of disk than executing instructions because its working set exceeds available RAM',
        'Two threads writing to the same cache line',
        'Disk head seeking across track 0',
        'A TLB hit rate of 99%'
      ],
      correctIndex: 0,
      explanation: 'When total active working sets exceed physical frames, processes continuously steal frames from each other, collapsing CPU utilization.'
    },
    {
      id: 'mem_q9',
      question: 'How does Copy-on-Write (CoW) make `fork()` fast in Unix-like operating systems?',
      options: [
        'Parent and child initially share the same read-only physical frames; a page is copied only when one process attempts a write (causing a minor fault)',
        'The kernel copies all physical RAM eagerly using DMA',
        'Child processes run without page tables',
        'All memory writes go straight to disk'
      ],
      correctIndex: 0,
      explanation: 'Marking shared PTEs read-only lets `fork()` avoid copying gigabytes of RAM, especially when `exec()` follows immediately.'
    },
    {
      id: 'mem_q10',
      question: 'What is the purpose of the Dirty (Modified) bit inside a Page Table Entry (PTE)?',
      options: [
        'It tells the OS whether an evicted page must be written back to disk/swap or can simply be overwritten because disk still matches RAM',
        'It detects buffer overflows',
        'It locks the page inside the TLB forever',
        'It marks kernel-only code pages'
      ],
      correctIndex: 0,
      explanation: 'Clean pages already have an up-to-date backing copy on disk/swap, saving an expensive disk write on eviction.'
    },
    {
      id: 'mem_q11',
      question: 'On reference string [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5] with 3 frames, why is Optimal page replacement impossible to implement directly in a general OS?',
      options: [
        'It requires knowing future page references in advance',
        'It suffers from Belady’s Anomaly',
        'It requires zero TLB entries',
        'It always evicts Page 0'
      ],
      correctIndex: 0,
      explanation: 'Optimal (Belady) evicts the page not needed for the longest time in the future, serving as a theoretical lower bound benchmark.'
    },
    {
      id: 'mem_q12',
      question: 'On a context switch between two DIFFERENT processes, what must happen to the TLB (unless tagged with ASID/PCID)?',
      options: [
        'The TLB must be flushed so the new process cannot accidentally translate using the old process’s virtual-to-physical mappings',
        'Physical RAM is zeroed out',
        'The Page Table is moved to disk',
        'Nothing — both processes share identical virtual-to-frame mappings'
      ],
      correctIndex: 0,
      explanation: 'Because virtual addresses like 0x400000 exist in every process, untagged TLB entries must be invalidated on address-space switch.'
    },
    {
      id: 'mem_q13',
      question: 'What is the Clock (Second-Chance) algorithm approximating?',
      options: [
        'LRU replacement, using a single Reference (Accessed) bit per frame instead of full access timestamps',
        'FCFS disk scheduling',
        'Contiguous memory segmentation',
        'Banker’s safety check'
      ],
      correctIndex: 0,
      explanation: 'Clock sweeps a circular hand: if R=1 it clears R=0 and spares the frame; if R=0 it evicts, giving cheap hardware-friendly LRU approximation.'
    },
    {
      id: 'mem_q14',
      question: 'Why are page faults orders of magnitude more expensive than TLB misses?',
      options: [
        'A TLB miss reads RAM (~100 ns), whereas a major page fault traps into the OS and waits milliseconds for secondary storage (disk/SSD) I/O',
        'A TLB miss restarts the CPU',
        'A page fault only checks registers',
        'Page faults happen inside the L1 cache'
      ],
      correctIndex: 0,
      explanation: 'Main memory is nanoseconds; storage I/O + kernel trap + context switch is tens of thousands to millions of nanoseconds.'
    },
    {
      id: 'mem_q15',
      question: 'Given 3 frames and reference string [7, 0, 1, 2, 0, 3, 0, 4], how many page faults occur under LRU?',
      options: ['5 page faults', '6 page faults', '8 page faults', '4 page faults'],
      correctIndex: 1,
      explanation: 'Faults on: 7([7]), 0([7,0]), 1([7,0,1]), 2([2,0,1]), 0(HIT), 3([2,0,3]), 0(HIT), 4([4,0,3]) = 6 page faults.'
    },
    {
      id: 'mem_q16',
      question: 'Which hardware component translates Virtual Addresses to Physical Addresses on every instruction fetch and memory load/store?',
      options: [
        'MMU (Memory Management Unit)',
        'DMA Controller',
        'Interrupt Vector Table',
        'Disk Actuator Arm'
      ],
      correctIndex: 0,
      explanation: 'The MMU performs hardware page-table walks and TLB lookups, raising a page-fault exception when the valid bit is 0.'
    }
  ],

  sync: [
    {
      id: 'sync_q1',
      question: 'Why do two unsynchronized threads incrementing a shared counter lose updates?',
      options: [
        'The CPU turns off L1 cache',
        'Both threads read the same stale counter value before either writes back',
        'The OS deletes idle threads',
        'Pointers automatically double'
      ],
      correctIndex: 1,
      explanation: 'Without mutual exclusion around the read-modify-write critical section, interleaved writes overwrite earlier increments.'
    },
    {
      id: 'sync_q2',
      question: 'What is the core difference between a Mutex and a Counting Semaphore?',
      options: [
        'A Mutex enforces strict ownership (same thread locks/unlocks) for binary exclusion; a Semaphore tracks N resource permits via wait()/signal()',
        'Semaphores only work on single-core CPUs',
        'Mutexes allow unlimited threads into a critical section',
        'Semaphores cannot block threads'
      ],
      correctIndex: 0,
      explanation: 'A mutex has locking ownership; a counting semaphore coordinates N concurrent permits or producer/consumer signaling across threads.'
    },
    {
      id: 'sync_q3',
      question: 'How does Resource Hierarchy prevent deadlock in Dining Philosophers?',
      options: [
        'Every philosopher picks up the lowest-numbered fork first, breaking Circular Wait',
        'All philosophers grab their left fork simultaneously',
        'Forks are duplicated endlessly',
        'Mutual Exclusion is disabled'
      ],
      correctIndex: 0,
      explanation: 'Ordering fork acquisition breaks Circular Wait so at least one philosopher always acquires both forks and eats.'
    },
    {
      id: 'sync_q4',
      question: 'In the bounded Producer-Consumer problem, what happens if a Producer calls `wait(mutex)` BEFORE `wait(empty)`?',
      options: [
        'Deadlock if the buffer is full — the Producer sleeps holding `mutex` while the Consumer needs `mutex` to consume and signal `empty`',
        'Throughput doubles because mutex is acquired early',
        'The buffer expands infinitely',
        'Nothing changes; semaphore order does not matter'
      ],
      correctIndex: 0,
      explanation: 'Holding the mutex while blocking on a full/empty buffer prevents the partner thread from ever entering to free or fill a slot.'
    },
    {
      id: 'sync_q5',
      question: 'Why must a condition variable wait ALWAYS be wrapped in a `while (!condition)` loop instead of an `if (!condition)`?',
      options: [
        'Because of spurious wakeups or another woken thread stealing the condition before this thread reacquires the mutex',
        'Because `if` statements cannot be used inside critical sections',
        'To spin at 100% CPU forever',
        'Because `signal()` releases the mutex permanently'
      ],
      correctIndex: 0,
      explanation: 'Mesa-style condition variables do not guarantee the predicate still holds when the woken thread runs again.'
    },
    {
      id: 'sync_q6',
      question: 'When is a Spinlock preferable to a sleeping/blocking Mutex?',
      options: [
        'On a multi-core CPU when the critical section is tiny (nanoseconds) — shorter than the cost of sleeping and waking a thread via OS context switch',
        'On a single-core CPU inside user space',
        'When holding a lock across disk I/O',
        'Whenever memory is fragmented'
      ],
      correctIndex: 0,
      explanation: 'Spinning avoids context-switch overhead for very brief kernel locks on multicore systems, but wastes 100% CPU on single-core or long waits.'
    },
    {
      id: 'sync_q7',
      question: 'What happens if a single-core uniprocessor thread spins on a spinlock without preemption enabled?',
      options: [
        'Instant deadlock — the lock holder can never be scheduled to release the lock while the spinner hogs the sole core',
        'The lock automatically unlocks',
        'The CPU creates a virtual second core',
        'Throughput increases'
      ],
      correctIndex: 0,
      explanation: 'If the spinning thread never yields the single CPU, the thread holding the spinlock can never run to unlock it.'
    },
    {
      id: 'sync_q8',
      question: 'What is "Priority Inversion" and how does Priority Inheritance fix it?',
      options: [
        'A high-priority thread waits on a mutex held by a low-priority thread preempted by medium-priority work; Inheritance temporarily boosts the low-priority holder',
        'Priorities invert alphabetically',
        'Medium threads delete high-priority PCBs',
        'Spinlocks turn into semaphores'
      ],
      correctIndex: 0,
      explanation: 'Boosting the lock-holding low-priority thread to the waiter’s priority lets it finish the critical section and release the lock promptly.'
    },
    {
      id: 'sync_q9',
      question: 'In the Readers-Writers problem with "Readers Preference", what risk do Writers face?',
      options: [
        'Writer starvation — a steady stream of overlapping readers keeps the write lock blocked indefinitely',
        'Readers corrupt shared read-only data',
        'Deadlock between two readers',
        'Page fault thrashing'
      ],
      correctIndex: 0,
      explanation: 'If new readers enter whenever `read_count > 0`, waiting writers may never get exclusive access.'
    },
    {
      id: 'sync_q10',
      question: 'Which three requirements must ANY valid Critical Section solution satisfy?',
      options: [
        'Mutual Exclusion, Progress, and Bounded Waiting',
        'FCFS, SJF, and Round Robin',
        'Paging, Segmentation, and Swapping',
        'Atomicity, Isolation, and Fragmentation'
      ],
      correctIndex: 0,
      explanation: 'Only one thread inside at a time (Mutual Exclusion), no indefinite delay when free (Progress), and finite wait bound (Bounded Waiting).'
    },
    {
      id: 'sync_q11',
      question: 'Why does Peterson’s 2-thread software lock fail on modern out-of-order CPUs without memory barriers?',
      options: [
        'CPUs and compilers can reorder `flag[i] = true` and `turn = j` loads/stores across threads unless fenced with memory barriers',
        'Peterson’s algorithm uses 64-bit floats',
        'Modern CPUs lack `while` loops',
        'Threads cannot share arrays'
      ],
      correctIndex: 0,
      explanation: 'Store buffers and out-of-order execution require acquire/release memory fences so both threads observe flag updates before reading the other’s flag.'
    },
    {
      id: 'sync_q12',
      question: 'What does an atomic Compare-And-Swap (`CAS(addr, expected, newVal)`) instruction guarantee?',
      options: [
        'The read, equality check, and conditional write execute as one indivisible hardware operation without interruption',
        'It puts the thread to sleep for 10ms',
        'It flushes the entire disk cache',
        'It guarantees zero cache misses'
      ],
      correctIndex: 0,
      explanation: 'CAS provides hardware atomicity for lock-free algorithms and building mutexes/spinlocks.'
    },
    {
      id: 'sync_q13',
      question: 'What is the "ABA problem" in lock-free Compare-And-Swap algorithms?',
      options: [
        'A memory location changes from A to B and back to A between read and CAS, fooling CAS into thinking nothing changed',
        'Threads A and B deadlock on lock A',
        'A CPU executes instructions backwards',
        'A semaphore drops below -100'
      ],
      correctIndex: 0,
      explanation: 'Value equality alone misses intermediate mutations (e.g., freed and reallocated nodes); tagged pointers/version counters solve ABA.'
    },
    {
      id: 'sync_q14',
      question: 'If a counting semaphore starts at `S = 3` and undergoes 5 `wait()` operations and 3 `signal()` operations, what is its final value?',
      options: ['1', '0', '-2', '5'],
      correctIndex: 0,
      explanation: '3 - 5 + 3 = 1 available permit remaining.'
    },
    {
      id: 'sync_q15',
      question: 'Why shouldn’t user-space programs rely on "disabling hardware interrupts" for mutual exclusion?',
      options: [
        'It is a privileged kernel operation AND on multi-core CPUs disabling interrupts on Core 0 does not stop Core 1 from entering the critical section',
        'Interrupts are slower than disk seeks',
        'User programs cannot declare variables',
        'It only works with Python'
      ],
      correctIndex: 0,
      explanation: 'User mode lacks privilege to mask interrupts, and multi-core parallelism requires atomic hardware synchronization across cores.'
    },
    {
      id: 'sync_q16',
      question: 'In a Java or Monitor-style `wait()` call, why does `wait()` automatically release the monitor lock before sleeping?',
      options: [
        'So another thread can enter the monitor, update the shared state, and call `notify()`/`signal()` without deadlocking',
        'Because the thread is terminating',
        'To trigger a page fault',
        'To avoid context switches'
      ],
      correctIndex: 0,
      explanation: 'Releasing the mutex atomically upon blocking lets another thread enter to satisfy the condition, then `wait()` reacquires the lock before returning.'
    }
  ],

  filesystem: [
    {
      id: 'fs_q1',
      question: 'Which allocation method eliminates external disk fragmentation while providing O(1) direct access to any block?',
      options: ['Contiguous allocation', 'Indexed allocation', 'Unlinked raw blocks', 'Sequential tape allocation'],
      correctIndex: 1,
      explanation: 'Indexed allocation stores all block pointers inside an inode/index block, supporting scattered blocks with direct lookup.'
    },
    {
      id: 'fs_q2',
      question: 'When you rename or move a file within the same filesystem (`mv a.log b.log`), what happens to its Inode number?',
      options: [
        'Its Inode number is preserved; only the directory name mapping changes',
        'All disk blocks are copied to a new Inode',
        'Its permissions are wiped',
        'The file is deleted and recreated'
      ],
      correctIndex: 0,
      explanation: 'Inodes store metadata and block pointers independently of filename strings in directory entries.'
    },
    {
      id: 'fs_q3',
      question: 'Why does Contiguous allocation fail even when total free blocks exceed a new file’s size?',
      options: [
        'Because free blocks are fragmented into smaller non-adjacent runs (external fragmentation)',
        'Because Inodes cannot point to contiguous blocks',
        'Because directories require index blocks',
        'Because contiguous blocks cannot store text'
      ],
      correctIndex: 0,
      explanation: 'Contiguous allocation needs a single unbroken run of free blocks equal to the file size.'
    },
    {
      id: 'fs_q4',
      question: 'Why is random access (seeking directly to byte offset 10,000,000) slow in Linked Allocation (like basic FAT chains without caching)?',
      options: [
        'You must sequentially traverse block pointers from block 0 through all intermediate blocks to find the target block',
        'Linked allocation compresses every byte',
        'Linked allocation suffers from external fragmentation',
        'Inodes forbid random reads'
      ],
      correctIndex: 0,
      explanation: 'Without an index table, finding the k-th block of a linked file requires O(k) pointer hops.'
    },
    {
      id: 'fs_q5',
      question: 'An inode has 12 direct block pointers and 1 single-indirect block pointer. If each block is 4 KB and each block pointer is 4 bytes, what is the maximum file size?',
      options: [
        '12 × 4 KB + 1024 × 4 KB = 4,144 KB (~4.05 MB)',
        '13 × 4 KB = 52 KB',
        '1024 × 4 bytes = 4 KB',
        '12 × 1024 KB = 12 MB'
      ],
      correctIndex: 0,
      explanation: 'One 4 KB indirect block holds 4096 / 4 = 1024 pointers, plus 12 direct pointers = 1036 data blocks × 4 KB = 4,144 KB.'
    },
    {
      id: 'fs_q6',
      question: 'You create a hard link `ln report.txt backup.txt` and then delete `report.txt` (`rm report.txt`). What happens to the file data?',
      options: [
        'The data remains intact and accessible via `backup.txt` because the inode link count dropped from 2 to 1 (not 0)',
        'The data is immediately wiped',
        '`backup.txt` becomes a broken dangling symlink',
        'Both filenames are deleted'
      ],
      correctIndex: 0,
      explanation: 'A filesystem frees an inode and its data blocks only when BOTH its hard-link count reaches 0 AND no process holds it open.'
    },
    {
      id: 'fs_q7',
      question: 'How does a Symbolic (Soft) Link differ from a Hard Link?',
      options: [
        'A symlink has its own inode storing a pathname string and breaks if the target is deleted; it CAN cross filesystems and link directories',
        'A symlink shares the exact same inode number and never breaks',
        'A hard link can span across two different disk partitions',
        'Symlinks duplicate the full file contents'
      ],
      correctIndex: 0,
      explanation: 'Symlinks store a path reference in a separate inode; hard links bind another directory name directly to the same inode within one filesystem.'
    },
    {
      id: 'fs_q8',
      question: 'What happens if a process deletes (`unlink`s) a 2 GB log file while another running daemon still holds an open file descriptor to it?',
      options: [
        'The directory entry vanishes immediately, but the inode and disk blocks remain allocated until the daemon closes the file descriptor',
        'The daemon crashes instantly with SIGSEGV',
        'The 2 GB of disk space is freed immediately even while written to',
        'The OS refuses `unlink()`'
      ],
      correctIndex: 0,
      explanation: 'POSIX semantics defer block reclamation until both link count == 0 and open-reference count == 0.'
    },
    {
      id: 'fs_q9',
      question: 'What problem does a Journaling File System (like ext4 or NTFS) solve after a sudden power loss?',
      options: [
        'By logging metadata/data intents in a write-ahead journal before updating structures, recovery replays committed transactions in seconds instead of scanning the entire disk with `fsck`',
        'It eliminates the need for RAM buffers',
        'It doubles platter RPM',
        'It removes all file permissions'
      ],
      correctIndex: 0,
      explanation: 'Journaling prevents partial metadata updates (like an allocated block not yet linked into an inode) and enables fast crash recovery.'
    },
    {
      id: 'fs_q10',
      question: 'In Unix file permissions, what does the execute bit (`x`) mean on a DIRECTORY?',
      options: [
        'Permission to traverse/enter the directory (`cd` or access paths inside it by name)',
        'Permission to execute every text file inside as a binary',
        'Permission to delete the directory without write permission',
        'Read-only access to filenames'
      ],
      correctIndex: 0,
      explanation: 'On directories, `r` lists filenames, `w` creates/renames/deletes entries, and `x` permits path traversal into the directory.'
    },
    {
      id: 'fs_q11',
      question: 'A 1 KB file is saved on a filesystem using 8 KB blocks. How much Internal Fragmentation occurs?',
      options: ['7 KB wasted inside the allocated block', '1 KB', '0 KB', '8 KB'],
      correctIndex: 0,
      explanation: 'Files are allocated in whole blocks; a 1 KB file occupies an entire 8 KB block, leaving 7 KB unused.'
    },
    {
      id: 'fs_q12',
      question: 'Why does a Free-Space Bitmap make finding `N` contiguous free blocks fast compared to a linked free-block list?',
      options: [
        'The compact bitmap fits in RAM and CPUs can scan 64 blocks per word instruction to spot runs of zero/one bits',
        'Bitmaps never store used blocks',
        'Linked free lists require an index block per bit',
        'Bitmaps automatically defragment files'
      ],
      correctIndex: 0,
      explanation: '1 bit per block keeps the free map tiny (e.g., 128 MB for a 4 TB disk with 4 KB blocks), enabling fast CPU word scans.'
    },
    {
      id: 'fs_q13',
      question: 'Two processes independently `open()` the same file `data.txt`. Which kernel structure holds each process’s separate current read/write offset?',
      options: [
        'The system-wide Open File Table entry (each `open()` creates an entry with its own offset, pointing to the shared v-node/inode)',
        'The on-disk Superblock',
        'The shared Inode itself',
        'The CPU Ready Queue'
      ],
      correctIndex: 0,
      explanation: 'Separate `open()` calls create distinct Open File Table entries (independent offsets), whereas `fork()` shares the same entry.'
    },
    {
      id: 'fs_q14',
      question: 'What information is stored in the Filesystem Superblock?',
      options: [
        'Global filesystem metadata: magic number, block size, total blocks, free block/inode counts, and offsets to bitmaps/inode tables',
        'The contents of `/etc/passwd`',
        'Every file’s filename string',
        'The CPU scheduler’s quantum'
      ],
      correctIndex: 0,
      explanation: 'The Superblock is the root descriptor read at mount time to interpret the layout of the entire partition.'
    },
    {
      id: 'fs_q15',
      question: 'Why does `mv /mnt/diskA/file.iso /mnt/diskB/file.iso` take much longer than renaming within `/mnt/diskA`?',
      options: [
        'Because diskA and diskB are separate filesystems with separate inode tables, so the OS must copy all data blocks and unlink the source',
        'Because `mv` always compresses files across directories',
        'Because diskB uses contiguous allocation',
        'Because symlinks block cross-disk moves'
      ],
      correctIndex: 0,
      explanation: 'Inodes are unique per filesystem; moving across mount points requires allocating a new inode and copying bytes.'
    },
    {
      id: 'fs_q16',
      question: 'What is the purpose of the Virtual File System (VFS) layer in modern kernels like Linux?',
      options: [
        'It provides a uniform system-call interface (`open`, `read`, `write`) across diverse filesystems (ext4, FAT32, NFS, procfs)',
        'It stores all files only in virtual memory',
        'It disables disk scheduling',
        'It replaces inodes with filenames'
      ],
      correctIndex: 0,
      explanation: 'VFS abstracts filesystem implementations behind standard vnode/inode/file operations.'
    }
  ],

  disk: [
    {
      id: 'disk_q1',
      question: 'How does LOOK differ from SCAN (Elevator)?',
      options: [
        'LOOK serves requests strictly in FIFO order',
        'LOOK reverses direction at the last pending request rather than traveling all the way to cylinder 0 or 199',
        'LOOK ignores head direction',
        'LOOK wraps back to track 0 without serving downward'
      ],
      correctIndex: 1,
      explanation: 'LOOK saves wasted seek travel to empty extreme cylinders 0 or 199.'
    },
    {
      id: 'disk_q2',
      question: 'On queue [98, 183, 37, 122, 14, 124, 65, 67] with initial head at 53, what total head movement does SSTF achieve?',
      options: ['640 cylinders', '236 cylinders', '382 cylinders', '299 cylinders'],
      correctIndex: 1,
      explanation: 'SSTF greedily picks nearest: 53→65→67→37→14→98→122→124→183 = 12+2+30+23+84+24+2+59 = 236 cylinders.'
    },
    {
      id: 'disk_q3',
      question: 'Why does C-SCAN provide more uniform wait times than standard SCAN?',
      options: [
        'C-SCAN sweeps in one service direction and resets to track 0 without starving requests just passed by a reversing head',
        'C-SCAN visits track 0 between every two requests',
        'C-SCAN avoids crossing cylinder 100',
        'C-SCAN serves requests randomly'
      ],
      correctIndex: 0,
      explanation: 'In SCAN, tracks just behind the reversing head wait nearly two full sweeps; C-SCAN makes waiting time uniform across cylinders.'
    },
    {
      id: 'disk_q4',
      question: 'Disk head is at cylinder 50, moving UP toward 199, with pending requests [20, 80, 150]. What total cylinder movement does LOOK perform?',
      options: [
        '100 + 130 = 230 cylinders (50→80→150→20)',
        '149 + 179 = 328 cylinders (50→199→20)',
        '30 + 70 + 130 = 230? Wait: 50→20→80→150 = 160',
        '298 cylinders'
      ],
      correctIndex: 0,
      explanation: 'Moving UP, LOOK goes 50→80→150 (100 cylinders), reverses at 150 without hitting 199, and goes 150→20 (130 cylinders) = 230 total.'
    },
    {
      id: 'disk_q5',
      question: 'Using the same scenario (Head at 50 moving UP, max cylinder 199, pending [20, 80, 150]), what total movement does SCAN (Elevator) perform?',
      options: [
        '230 cylinders',
        '328 cylinders (50→80→150→199→20)',
        '160 cylinders',
        '199 cylinders'
      ],
      correctIndex: 1,
      explanation: 'SCAN travels all the way to boundary 199 (199 - 50 = 149) before reversing to 20 (199 - 20 = 179), totaling 328 cylinders.'
    },
    {
      id: 'disk_q6',
      question: 'Why can Shortest Seek Time First (SSTF) cause starvation?',
      options: [
        'A steady stream of requests clustered near the current head position can keep the arm from ever traveling to far inner/outer cylinders',
        'SSTF always returns to track 0 after every request',
        'SSTF ignores cylinder numbers',
        'SSTF spins the disk backwards'
      ],
      correctIndex: 0,
      explanation: 'Just like SJF in CPU scheduling, SSTF favors nearby requests and can indefinitely delay distant tracks.'
    },
    {
      id: 'disk_q7',
      question: 'What are the three components of total HDD sector I/O time?',
      options: [
        'Seek time (move arm to track) + Rotational latency (wait for sector under head) + Transfer time',
        'TLB lookup + Page fault + Context switch',
        'Compile time + Link time + Load time',
        'Inode lookup + Semaphore wait + Barking'
      ],
      correctIndex: 0,
      explanation: 'Mechanical positioning requires radial arm seek plus platter rotation before bytes stream off the magnetic track.'
    },
    {
      id: 'disk_q8',
      question: 'A 7200 RPM hard drive completes 120 rotations per second (~8.33 ms per revolution). What is its AVERAGE rotational latency?',
      options: [
        '~4.17 ms (half of one full rotation)',
        '~8.33 ms (one full rotation)',
        '~16.67 ms (two rotations)',
        '0.01 ms'
      ],
      correctIndex: 0,
      explanation: 'On average, the desired sector is halfway around the track from the head = 0.5 × revolution time ≈ 4.17 ms.'
    },
    {
      id: 'disk_q9',
      question: 'Why do modern NVMe SSDs benefit far less from Elevator/SSTF cylinder scheduling than spinning HDDs?',
      options: [
        'SSDs have no moving actuator arm or rotating platter — flash cells have uniform electronic random access',
        'SSDs always store data on track 0',
        'SSDs cannot handle concurrent I/O',
        'SSDs use magnetic tape internally'
      ],
      correctIndex: 0,
      explanation: 'Without mechanical seek/rotational delay, SSD I/O scheduling focuses on queue depth, parallelism, and request merging (`none`/`kyber`).'
    },
    {
      id: 'disk_q10',
      question: 'Head starts at 100, pending requests [30, 60, 140, 170]. In what exact order does FCFS serve them, and what is the total head movement?',
      options: [
        '100→30→60→140→170 = 70 + 30 + 80 + 30 = 210 cylinders',
        '100→140→170→60→30 = 210 cylinders',
        '100→60→30→140→170 = 210 cylinders',
        '100→30→170→60→140 = 400 cylinders'
      ],
      correctIndex: 0,
      explanation: 'FCFS strictly follows arrival order: |30-100| + |60-30| + |140-60| + |170-140| = 70 + 30 + 80 + 30 = 210.'
    },
    {
      id: 'disk_q11',
      question: 'In C-LOOK (moving UP from 50, tracks 0..199, requests [20, 40, 80, 160]), what happens right after serving cylinder 160?',
      options: [
        'The arm jumps directly back to the lowest pending request (20) and serves 20 → 40',
        'The arm travels to 199, then to 0, then to 20',
        'The arm serves 80 again',
        'The arm reverses to 40 → 20'
      ],
      correctIndex: 0,
      explanation: 'C-LOOK reverses/wraps only between the highest pending request (160) and lowest pending request (20), skipping empty boundaries 199 and 0.'
    },
    {
      id: 'disk_q12',
      question: 'Comparing RAID 0, RAID 1, and RAID 5 across 4 identical 1 TB disks, which gives 3 TB usable capacity and survives any 1 disk failure?',
      options: [
        'RAID 5 (distributed parity)',
        'RAID 0 (striping only)',
        'RAID 1 (full mirroring)',
        'None of them'
      ],
      correctIndex: 0,
      explanation: 'RAID 0 gives 4 TB with zero fault tolerance; RAID 1 gives 2 TB mirrored; RAID 5 uses 1 disk worth of distributed parity for 3 TB usable + 1-disk fault tolerance.'
    },
    {
      id: 'disk_q13',
      question: 'Why does RAID 5 suffer a "small-write penalty" (4 I/Os per logical block write)?',
      options: [
        'Updating one data block requires reading old data and old parity, computing new parity, and writing both new data and new parity',
        'Because RAID 5 copies every block to all disks',
        'Because RAID 5 disables write caching',
        'Because parity sits only on disk 0'
      ],
      correctIndex: 0,
      explanation: 'Read-modify-write parity update costs 2 reads + 2 writes for a single partial-stripe write.'
    },
    {
      id: 'disk_q14',
      question: 'Why do OS block layers merge adjacent sector requests (e.g., blocks 400 and 401) before dispatching to the disk?',
      options: [
        'One sequential transfer avoids a second seek + rotational latency penalty and reduces controller command overhead',
        'Merging converts SSDs into HDDs',
        'It doubles fragmentation',
        'To force Belady’s Anomaly'
      ],
      correctIndex: 0,
      explanation: 'Coalescing adjacent requests turns two slow mechanical operations into one continuous read/write.'
    },
    {
      id: 'disk_q15',
      question: 'Why do modern OSes place frequently accessed directory metadata/superblocks or swap carefully rather than scattering them at opposite platter edges?',
      options: [
        'Keeping related blocks spatially close minimizes mechanical seek distance between metadata lookup and data read',
        'Outer tracks cannot store metadata',
        'Scatter increases rotational speed',
        'To prevent C-SCAN from working'
      ],
      correctIndex: 0,
      explanation: 'Cylinder groups (FFS/ext4 block groups) colocate inodes and their file data blocks to drastically cut seek latency.'
    },
    {
      id: 'disk_q16',
      question: 'Head starts at 50 (moving DOWN toward 0) with requests [10, 45, 75, 110]. Which request is served FIRST by SCAN, LOOK, and SSTF?',
      options: [
        'All three serve 45 first (nearest and in the downward sweep direction)',
        'SCAN serves 0 first',
        'SSTF serves 110 first',
        'LOOK serves 75 first'
      ],
      correctIndex: 0,
      explanation: '45 is both the closest track (distance 5 vs 25 to 75) and the first track encountered moving down from 50.'
    }
  ]
};

/**
 * Deterministic seeded PRNG (Mulberry32) for reproducible per-round randomization.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashModuleId(moduleId: LearningModuleId): number {
  let h = 2166136261;
  for (let i = 0; i < moduleId.length; i++) {
    h ^= moduleId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleOptions(q: LearningQuizQuestion, rng: () => number): LearningQuizQuestion {
  const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    ...q,
    options: indexed.map((o) => o.text),
    correctIndex: indexed.findIndex((o) => o.isCorrect)
  };
}

/**
 * Selects quiz questions for a module based on `round`:
 * - `round === 0`: deterministic baseline 3 questions (keeps automated baseline checks stable).
 * - `round > 0`: randomly selects `count` (default 5) questions from the 16-question pool,
 *   prioritizing questions NOT in `excludeIds` so restarts always serve fresh questions,
 *   and shuffles option order.
 */
export function selectModuleQuestions(
  moduleId: LearningModuleId,
  round: number,
  count = 5,
  excludeIds?: Set<string>
): LearningQuizQuestion[] {
  const pool = OS_QUESTION_BANK[moduleId];
  if (round <= 0) {
    return pool.slice(0, 3);
  }

  const rng = mulberry32(round * 7919 + hashModuleId(moduleId));
  const fresh = excludeIds ? pool.filter((q) => !excludeIds.has(q.id)) : [...pool];
  const fallback = excludeIds ? pool.filter((q) => excludeIds.has(q.id)) : [];

  const shuffleList = <T>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const ordered = [...shuffleList(fresh), ...shuffleList(fallback)];
  return ordered.slice(0, Math.min(count, ordered.length)).map((q) => shuffleOptions(q, rng));
}

/**
 * Picks a single randomized foundational question for Professor dialogue / quick checks.
 */
export function pickDistrictQuestion(
  moduleId: LearningModuleId,
  round: number,
  nonce = 0
): LearningQuizQuestion {
  const pool = OS_QUESTION_BANK[moduleId];
  if (round <= 0 && nonce <= 0) {
    return pool[0];
  }
  const rng = mulberry32((round + 1) * 104729 + nonce * 313 + hashModuleId(moduleId));
  const idx = Math.floor(rng() * pool.length);
  return shuffleOptions(pool[idx], rng);
}
