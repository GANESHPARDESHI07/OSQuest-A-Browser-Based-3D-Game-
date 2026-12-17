# Game Design Document — Kernel Valley (Operating Systems)

## World & Exploration Design
- **Perspective:** First-Person Exploration (`PointerLockControls` + optional Accessible Look Mode).
- **Hub & Districts:**
  - **Kernel Valley Plaza:** Central cobblestone hub with OS Academy, Mission Board, Simulation Lab Portal, Learning Guide Kiosk, and Prof. Ada Kernel.
  - **CPU Scheduling Arena:** Physical Process Cubes (`P1=8ms`, `P2=2ms`, `P3=5ms`, `P4=1ms`) + Ready Queue Pedestals + CPU Control Panel.
  - **Deadlock Dungeon:** Dependency pillars `T1 -> T2 -> T3 -> T1`, pulsing status beams, physical Lock-Breaker switch, and Banker's Algorithm terminal.
  - **Virtual Memory Lab:** Physical Page Cubes, 3 RAM Frame Slots, and MMU/LRU terminal.
  - **Synchronization Factory (Unlockable):** Animated crate, Mutex Lever, Dining Philosophers table, Sync Console.
  - **File System Underground (Unlockable):** Inode rack, 16 physical disk block columns, Storage Terminal.
  - **Disk Scheduling Facility (Unlockable):** Spinning 3D disk platter, sweeping actuator arm, calibration switch, Disk Console.

## Mission Progression & Assessment
- Rewards require **validated gameplay actions + simulation correctness** (no instant XP from merely opening a modal).
- `AssessmentEngine` tracks attempts, accuracy, hint usage, completion time, and repeated mistakes into a `0–100` mastery score per topic.
- `Achievements` reward milestones (`First Process Scheduled`, `Deadlock Detective`, `Memory Master`, `Synchronization Expert`, `File System Architect`, `Disk Arm Virtuoso`, `Kernel Explorer`).
