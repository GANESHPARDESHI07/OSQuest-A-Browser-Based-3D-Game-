export type RoadmapPriority = 'HIGH' | 'MEDIUM' | 'EXPERIMENTAL';
export type RoadmapComplexity = 'Low' | 'Medium' | 'High' | 'Research';
export type RoadmapStatus = 'Implemented' | 'Partially Implemented' | 'Planned' | 'Experimental';

export interface ImprovementRoadmapItem {
  id: number;
  name: string;
  priority: RoadmapPriority;
  complexity: RoadmapComplexity;
  status: RoadmapStatus;
  description: string;
  whyUseful: string;
  technicalIdea: string;
  dependencies: string[];
  acceptanceCriteria: string[];
}

export const IMPROVEMENT_ROADMAP: ImprovementRoadmapItem[] = [
  {
    id: 1,
    name: 'Adaptive NPC dialogue',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Partially Implemented',
    description: 'Adapt professor explanations and follow-up questions based on repeated mistakes and mastery score.',
    whyUseful: 'Targets misconceptions automatically instead of repeating identical static explanations.',
    technicalIdea: 'Feed AssessmentEngine error counters into ProfessorSystem prompt templates and branching dialogue trees.',
    dependencies: ['AssessmentEngine', 'ProfessorSystem'],
    acceptanceCriteria: ['NPC references specific mistake patterns', 'Offers remedial mini-examples after 2 failed attempts']
  },
  {
    id: 2,
    name: 'More OS simulation scenarios',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Implemented',
    description: 'Multi-level feedback queues, convoy effect presets, Belady anomaly datasets, and Thrashing scenarios.',
    whyUseful: 'Exposes subtle edge cases that textbook definitions alone fail to illustrate.',
    technicalIdea: 'Add scenario preset registries per simulation module with automated Vitest assertions.',
    dependencies: ['SimulationEngine', 'SimulationLabModal'],
    acceptanceCriteria: ['Each lab offers >= 3 curated benchmark presets', 'Anomaly detection metrics highlighted']
  },
  {
    id: 3,
    name: 'Dynamic CPU scheduling laboratory',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Implemented',
    description: 'Live configurable processes, quantum slider, step-by-step execution, and multi-algorithm comparison.',
    whyUseful: 'Lets learners compare FCFS, SJF, SRTF, Priority, and Round Robin on identical workloads.',
    technicalIdea: 'Run CpuSchedulerSimulation across multiple policies and render side-by-side Gantt & metric tables.',
    dependencies: ['CpuSchedulerSimulation'],
    acceptanceCriteria: ['Interactive Gantt playback', 'Side-by-side policy comparison and CSV/JSON export']
  },
  {
    id: 4,
    name: 'Advanced memory visualization',
    priority: 'HIGH',
    complexity: 'High',
    status: 'Planned',
    description: '3D multi-level page table walk animation showing Page Directory -> Page Table -> TLB -> RAM.',
    whyUseful: 'Clarifies hierarchical translation and why 64-bit systems require multi-level paging.',
    technicalIdea: 'Add animated light pulses traversing 3D directory racks synchronized with MemoryManagementSimulation events.',
    dependencies: ['MemoryManagementSimulation', 'ParticleManager'],
    acceptanceCriteria: ['Interactive 2-level page walk visualizer', 'TLB miss penalty comparison']
  },
  {
    id: 5,
    name: 'Deadlock graph editor',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Partially Implemented',
    description: 'Interactive node-and-edge editor for creating custom Resource Allocation Graphs and Wait-For cycles.',
    whyUseful: 'Builds intuition for cycle detection and safe/unsafe resource allocation states.',
    technicalIdea: 'SVG/Canvas graph editor wired directly into DeadlockSimulation.detectWaitForCycles & Banker checks.',
    dependencies: ['DeadlockSimulation'],
    acceptanceCriteria: ['Drag/connect process-resource edges', 'Instant cycle highlighting and safe sequence solver']
  },
  {
    id: 6,
    name: 'Interactive file system',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Implemented',
    description: 'Live creation, moving, chmod, and deletion of files across Contiguous, Linked, and Indexed disk blocks.',
    whyUseful: 'Demonstrates external fragmentation, index block overhead, and inode preservation on rename/move.',
    technicalIdea: 'Mirror FileSystemSimulation blockMap state directly onto glowing 3D disk block columns in the vault.',
    dependencies: ['FileSystemSimulation'],
    acceptanceCriteria: ['3D disk blocks reflect live allocations', 'Fragmentation counter updates in real time']
  },
  {
    id: 7,
    name: 'Better first-person interaction',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Implemented',
    description: 'Physics-backed pickup, rotation, slot placement, animated doors, switches, and raycast highlighting.',
    whyUseful: 'Replaces passive quiz modals with embodied spatial problem solving.',
    technicalIdea: 'Combine THREE.Raycaster, ObjectManipulator, and Rapier KinematicCharacterController.',
    dependencies: ['InteractionManager', 'ObjectManipulator', 'PhysicsWorld'],
    acceptanceCriteria: ['Carry & snap 3D objects into lab pedestals', 'Visual emissive highlight + audio + particles']
  },
  {
    id: 8,
    name: 'Persistent save and restore',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Implemented',
    description: 'Versioned IndexedDB persistence with schema migration, corruption recovery, checkpoints, and JSON export.',
    whyUseful: 'Prevents loss of XP, unlocked labs, and simulation experiments across browser reloads.',
    technicalIdea: 'IndexedDBAdapter + Migrations validator + SaveManager checkpoint API.',
    dependencies: ['IndexedDBAdapter', 'SaveSchema'],
    acceptanceCriteria: ['Reload restores exact position, XP, missions, and mastery', 'Malformed saves recover safely']
  },
  {
    id: 9,
    name: 'Accessibility controls',
    priority: 'HIGH',
    complexity: 'Low',
    status: 'Implemented',
    description: 'Key remapping, non-pointer-lock look mode, reduced motion, subtitles, and UI text scaling.',
    whyUseful: 'Ensures learners on trackpads, assistive devices, or motion-sensitive setups can play fully.',
    technicalIdea: 'SettingsManager CSS variables + accessible mouse-drag/arrow look fallback in PlayerController.',
    dependencies: ['SettingsManager', 'PlayerController'],
    acceptanceCriteria: ['Full gameplay possible without Pointer Lock', 'UI text scales cleanly 85%-135%']
  },
  {
    id: 10,
    name: 'Automated simulation validation',
    priority: 'HIGH',
    complexity: 'Medium',
    status: 'Implemented',
    description: 'Unit-tested numerical verification of every OS algorithm including edge cases.',
    whyUseful: 'Guarantees textbook accuracy and prevents regressions like the legacy 3.25 ms SJF bug.',
    technicalIdea: 'Vitest suite covering FCFS, SJF, SRTF, RR, Banker, LRU/Optimal, Synchronization, FS, and Disk.',
    dependencies: ['Vitest'],
    acceptanceCriteria: ['100% passing deterministic simulation test suite']
  },
  {
    id: 11,
    name: 'Multiplayer laboratory',
    priority: 'MEDIUM',
    complexity: 'High',
    status: 'Planned',
    description: 'Shared WebRTC/WebSocket sandbox where students collaborate on live scheduling and deadlock puzzles.',
    whyUseful: 'Supports classroom lab sessions and peer debugging.',
    technicalIdea: 'CRDT or authoritative room server syncing SimulationInput state and player avatars.',
    dependencies: ['EventBus', 'SimulationEngine'],
    acceptanceCriteria: ['2-8 concurrent learners in shared lab view']
  },
  {
    id: 12,
    name: 'Additional CS subject modules',
    priority: 'MEDIUM',
    complexity: 'High',
    status: 'Planned',
    description: 'Full playable worlds for Data Structures & Algorithms, Computer Networks, DBMS, COA, and Compilers.',
    whyUseful: 'Fulfills the multi-universe CS Universe vision on top of SubjectModule.',
    technicalIdea: 'Implement each subject under src/subjects/<subject>/ using src/subjects/contracts/SubjectModule.ts.',
    dependencies: ['ModuleRegistry', 'SubjectModule'],
    acceptanceCriteria: ['Zero core engine edits needed to mount a new subject']
  },
  {
    id: 13,
    name: 'More detailed 3D animations',
    priority: 'MEDIUM',
    complexity: 'Medium',
    status: 'Planned',
    description: 'Skeletal NPC gestures, animated robotic arms loading CPU queues, and articulated conveyor belts.',
    whyUseful: 'Increases spatial clarity and immersion.',
    technicalIdea: 'Blend multiple GLTF AnimationClips via THREE.AnimationMixer.',
    dependencies: ['AnimationManager', 'AssetManager'],
    acceptanceCriteria: ['Context-triggered NPC idle/talk/point animations']
  },
  {
    id: 14,
    name: 'Procedural world expansion',
    priority: 'MEDIUM',
    complexity: 'High',
    status: 'Planned',
    description: 'Chunked terrain streaming and procedural sub-laboratories for custom user-created workloads.',
    whyUseful: 'Scales world size without blowing GPU memory budgets.',
    technicalIdea: 'Chunk LOD manager + InstancedMesh batching.',
    dependencies: ['SceneManager', 'Renderer'],
    acceptanceCriteria: ['Dynamic chunk loading under 200 draw calls']
  },
  {
    id: 15,
    name: 'Advanced performance dashboard',
    priority: 'MEDIUM',
    complexity: 'Low',
    status: 'Partially Implemented',
    description: 'Live GPU profiler graph tracking draw calls, triangles, frame-time percentile, and memory allocations.',
    whyUseful: 'Helps developers and students optimize WebGL workloads on integrated/laptop GPUs.',
    technicalIdea: 'Sample Renderer.getTelemetry() into a rolling canvas sparkline inside Settings/Diagnostics.',
    dependencies: ['Renderer'],
    acceptanceCriteria: ['Real-time frame-time histogram and GPU memory readout']
  },
  {
    id: 16,
    name: 'Interactive operating system terminal',
    priority: 'MEDIUM',
    complexity: 'High',
    status: 'Planned',
    description: 'In-world 3D workstation running a simulated POSIX shell (`ps`, `top`, `kill`, `ls`, `chmod`, `vmstat`).',
    whyUseful: 'Bridges abstract OS theory with real command-line workflows.',
    technicalIdea: 'Connect virtual terminal parser directly to CpuSchedulerSimulation and FileSystemSimulation.',
    dependencies: ['FileSystemSimulation', 'CpuSchedulerSimulation'],
    acceptanceCriteria: ['Commands mutate real simulation state and 3D indicators']
  },
  {
    id: 17,
    name: 'Linux command challenges',
    priority: 'MEDIUM',
    complexity: 'Medium',
    status: 'Planned',
    description: 'Timed mission scenarios requiring pipe, permission, and process signal mastery.',
    whyUseful: 'Reinforces practical Unix systems administration.',
    technicalIdea: 'Command evaluator validating final filesystem & process states.',
    dependencies: ['Interactive OS Terminal'],
    acceptanceCriteria: ['10+ graded shell challenges with hints']
  },
  {
    id: 18,
    name: 'Networking laboratories',
    priority: 'MEDIUM',
    complexity: 'High',
    status: 'Planned',
    description: 'Packet Harbor 3D module teaching TCP congestion control, routing tables, ARP, and DNS.',
    whyUseful: 'Expands CS Universe into Computer Networks.',
    technicalIdea: 'Discrete-event packet flow simulator plugged into SubjectModule.',
    dependencies: ['SubjectModule'],
    acceptanceCriteria: ['Playable TCP handshake & sliding window 3D lab']
  },
  {
    id: 19,
    name: 'Advanced assessment reports',
    priority: 'MEDIUM',
    complexity: 'Low',
    status: 'Partially Implemented',
    description: 'Downloadable mastery transcript summarizing accuracy, hints, completion time, and weak concepts.',
    whyUseful: 'Useful for instructors, portfolios, and self-review.',
    technicalIdea: 'Format AssessmentEngine + SaveData mastery maps into Markdown/JSON reports.',
    dependencies: ['AssessmentEngine', 'SaveManager'],
    acceptanceCriteria: ['One-click export of full student mastery report']
  },
  {
    id: 20,
    name: 'Voice-controlled NPC interaction',
    priority: 'EXPERIMENTAL',
    complexity: 'High',
    status: 'Experimental',
    description: 'Optional Web Speech API voice input for asking professors conceptual questions hands-free.',
    whyUseful: 'Improves hands-free accessibility and natural dialogue.',
    technicalIdea: 'Optional browser SpeechRecognition adapter feeding ProfessorSystem.',
    dependencies: ['Web Speech API (optional)'],
    acceptanceCriteria: ['Graceful fallback when browser lacks SpeechRecognition']
  },
  {
    id: 21,
    name: 'AI-assisted learning explanations',
    priority: 'EXPERIMENTAL',
    complexity: 'Research',
    status: 'Experimental',
    description: 'Optional local/BYOK LLM tutor generating tailored analogies for simulation traces.',
    whyUseful: 'Personalizes explanations without hardcoding every edge case.',
    technicalIdea: 'Optional external adapter strictly isolated behind an opt-in interface; zero mandatory keys.',
    dependencies: ['Optional local WebLLM / user-supplied endpoint'],
    acceptanceCriteria: ['Game remains 100% functional offline without AI enabled']
  },
  {
    id: 22,
    name: 'Dynamic mission generation',
    priority: 'EXPERIMENTAL',
    complexity: 'High',
    status: 'Experimental',
    description: 'Procedural generation of valid CPU, Deadlock, and Paging workloads scaled to learner mastery.',
    whyUseful: 'Unlimited replayability for exam practice.',
    technicalIdea: 'Seeded workload generator verified automatically by SimulationEngine.',
    dependencies: ['SimulationEngine', 'AssessmentEngine'],
    acceptanceCriteria: ['Generated puzzles always possess a verified valid solution']
  },
  {
    id: 23,
    name: 'Multiplayer cooperative missions',
    priority: 'EXPERIMENTAL',
    complexity: 'Research',
    status: 'Experimental',
    description: 'Team-based missions where one player manages CPU queues while another balances RAM frames.',
    whyUseful: 'Teaches subsystem coupling across OS components.',
    technicalIdea: 'Shared simulation tick across networked clients.',
    dependencies: ['Multiplayer laboratory'],
    acceptanceCriteria: ['Synchronized multi-role mission completion']
  },
  {
    id: 24,
    name: 'VR support',
    priority: 'EXPERIMENTAL',
    complexity: 'High',
    status: 'Experimental',
    description: 'WebXR stereoscopic exploration and hand-controller manipulation of 3D processes and memory blocks.',
    whyUseful: 'Deep spatial immersion for hardware/architecture visualization.',
    technicalIdea: 'Enable Three.js renderer.xr with WebXR controller raycasting.',
    dependencies: ['WebXR Device API'],
    acceptanceCriteria: ['6DoF teleport and object grab in compatible headsets']
  },
  {
    id: 25,
    name: 'Personalized learning pathways',
    priority: 'EXPERIMENTAL',
    complexity: 'Research',
    status: 'Experimental',
    description: 'Recommends next labs and practice challenges using Bayesian mastery estimation.',
    whyUseful: 'Optimizes study time for each individual learner.',
    technicalIdea: 'Skill graph over AssessmentEngine records recommending targeted lab drills.',
    dependencies: ['AssessmentEngine'],
    acceptanceCriteria: ['Dynamic recommended next objective card in Quest Journal']
  }
];
