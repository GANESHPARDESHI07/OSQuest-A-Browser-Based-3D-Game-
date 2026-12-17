import { SubjectManifest } from '../contracts/SubjectManifest';

export const OS_MANIFEST: SubjectManifest = {
  id: 'operating-systems',
  code: 'CS-301',
  name: 'Operating Systems',
  version: '1.0.0',
  description:
    'Explore the Operating Systems campus in first person: dispatch CPU processes, break deadlocks, map virtual memory into RAM frames, synchronize threads, organize inodes, and optimize disk head scheduling.',
  prerequisites: [],
  assetDependencies: [
    'assets/textures/terrain_grass_diff_1k.jpg',
    'assets/textures/lab_concrete_diff_1k.jpg',
    'assets/textures/tech_metal_diff_1k.jpg',
    'assets/textures/roof_tiles_diff_1k.jpg',
    'assets/textures/plaza_cobble_diff_1k.jpg',
    'assets/models/CesiumMan.glb',
    'assets/models/BoxAnimated.glb',
    'assets/models/Lantern_01/Lantern_01_1k.gltf',
    'assets/models/SchoolDesk_01/SchoolDesk_01_1k.gltf'
  ],
  worldTitle: 'Main Campus'
};
