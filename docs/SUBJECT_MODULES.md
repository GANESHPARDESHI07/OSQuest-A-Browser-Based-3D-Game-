# Subject Plugin Architecture (`SubjectModule`)

CS Universe is architected so additional Computer Science subjects (**Data Structures & Algorithms**, **Computer Networks**, **Computer Organization & Architecture**, **Database Management Systems**, **Compiler Design**, **Distributed Systems**) can be added cleanly without altering `src/core/` or `src/engine/`.

## How to Onboard a New Subject (e.g., Data Structures & Algorithms)

1. Create `src/subjects/dsa/`:
   - `manifest.ts` — define `SubjectManifest` (`id: 'dsa'`, `code: 'CS-201'`, `version: '1.0.0'`, `worldTitle: 'Algorithmia Highlands'`).
   - `missions/dsaMissions.ts` — return `MissionDef[]`.
   - `learning/dsaLearningContent.ts` — return `LearningTopicGuide[]` and `NpcDefinition[]`.
   - `worlds/AlgorithmiaWorld.ts` — implement 3D geometry, Rapier colliders, and interactables using `SubjectWorldContext`.
   - `index.ts` — export `DsaSubjectModule implements SubjectModule`.
2. Add pure simulations under `src/simulations/dsa/` (e.g., AVL Tree Rotations, Dijkstra Shortest Path) with Vitest tests.
3. Register the module in `src/app/App.ts`:
   ```ts
   registerSubject(this.registry, new DsaSubjectModule());
   ```
4. Record the module version in `versions.toml` under `[modules]`.
