# Operating Systems Simulation Engine Design

All simulation engines live under `src/simulations/` and have **zero dependencies on Three.js or DOM APIs**, making them 100% deterministic and unit-testable in Node/Vitest.

Each engine implements `ISimulationEngine<TInput, TState, TMetrics>` and returns:
- `initialState` & `finalState`
- `metrics` (exact numerical outputs)
- `events` (step-by-step discrete timeline for playback)
- `explanation` (human-readable engineering summary)

## Modules
1. **`CpuSchedulerSimulation` (`src/simulations/scheduling/CpuSchedulerSimulation.ts`):**
   - Policies: `FCFS`, `SJF` (non-preemptive), `SRTF` (preemptive), `PRIORITY`, `RR` (configurable quantum).
   - Metrics: Completion, Turnaround, Waiting, Response time per process + averages, CPU utilization %, throughput.
   - Verified correction: `{P1:8, P2:2, P3:5, P4:1}` under SJF -> `P4 -> P2 -> P3 -> P1` -> **3.00 ms** average waiting time.
2. **`DeadlockSimulation` (`src/simulations/deadlock/DeadlockSimulation.ts`):**
   - Evaluates Coffman's 4 conditions, DFS cycle detection on Wait-For Graphs, Banker's Algorithm `Need <= Work` safety sequences, and multi-factor victim selection explaining rollback assumptions.
3. **`MemoryManagementSimulation` (`src/simulations/memory/MemoryManagementSimulation.ts`):**
   - `FIFO`, `LRU`, `OPTIMAL` page replacement, TLB hit/miss caching, Virtual-to-Physical paging translation (`page = floor(VA / pageSize)`, `offset = VA % pageSize`), and Segmented bounds checking.
4. **`SynchronizationSimulation` (`src/simulations/synchronization/SynchronizationSimulation.ts`):**
   - `race_condition`, `mutex_protected`, `producer_consumer`, `readers_writers`, `dining_philosophers` (`naive_deadlock` vs `resource_hierarchy`).
5. **`FileSystemSimulation` (`src/simulations/filesystem/FileSystemSimulation.ts`):**
   - `contiguous`, `linked`, and `indexed` block allocation, inode preservation across `move`, `mkdir`, `chmod`, and external fragmentation counts.
6. **`DiskSchedulingSimulation` (`src/simulations/disk/DiskSchedulingSimulation.ts`):**
   - `FCFS`, `SSTF`, `SCAN`, `C-SCAN`, `LOOK`, `C-LOOK` across cylinders `0..199`.
