# Asset Manifest (`docs/ASSET_MANIFEST.md`)

All 25 local assets under `public/assets/` are SHA-256 verified against `public/data/asset-manifest.json` (`npm run validate:assets`). Zero paid assets or external runtime CDNs are used.

| Asset Name | Creator | License | Attribution | Format | Size | Usage Location | Source URL |
|---|---|---|---|---|---|---|---|
| `terrain_grass_diff_1k.jpg` | Poly Haven | CC0 1.0 | None required | JPG (1024px) | 666.7 KB | Campus ground terrain | https://polyhaven.com/a/aerial_grass_rock |
| `lab_concrete_diff_1k.jpg` | Poly Haven | CC0 1.0 | None required | JPG (1024px) | 847.3 KB | Laboratory floors | https://polyhaven.com/a/brushed_concrete |
| `tech_metal_diff_1k.jpg` | Poly Haven | CC0 1.0 | None required | JPG (1024px) | 395.9 KB | Hardware casings & walls | https://polyhaven.com/a/blue_metal_plate |
| `roof_tiles_diff_1k.jpg` | Poly Haven | CC0 1.0 | None required | JPG (1024px) | 878.4 KB | Campus roofs | https://polyhaven.com/a/clay_roof_tiles |
| `plaza_cobble_diff_1k.jpg` | Poly Haven | CC0 1.0 | None required | JPG (1024px) | 487.3 KB | Courtyard plaza & paths | https://polyhaven.com/a/cobblestone_01 |
| `campus_asphalt_diff_1k.jpg` | Poly Haven | CC0 1.0 | None required | JPG (1024px) | 731.7 KB | Campus roads | https://polyhaven.com/a/asphalt_02 |
| `campus_brick_diff_1k.jpg` | Poly Haven | CC0 1.0 | None required | JPG (1024px) | 331.6 KB | Academic building & lab facades | https://polyhaven.com/a/brick_4 |
| `kloppenheim_06_puresky_1k.hdr` | Poly Haven (Greg Zaal / Sergej Majboroda) | CC0 1.0 | None required | HDR (1k) | 1.17 MB | Optional sky IBL | https://polyhaven.com/a/kloppenheim_06_puresky |
| `Lantern_01_1k.gltf` | Poly Haven | CC0 1.0 | None required | glTF + BIN | 4.9 KB (+BIN) | Indoor accent lantern | https://polyhaven.com/a/Lantern_01 |
| `SchoolDesk_01_1k.gltf` | Poly Haven | CC0 1.0 | None required | glTF + BIN | 2.7 KB (+135 KB BIN) | Learning Center desk | https://polyhaven.com/a/SchoolDesk_01 |
| `SchoolChair_01_1k.gltf` | Poly Haven | CC0 1.0 | None required | glTF + BIN | 2.7 KB (+134.9 KB BIN) | Lab & office chairs | https://polyhaven.com/a/SchoolChair_01 |
| `metal_office_desk_1k.gltf` | Poly Haven | CC0 1.0 | None required | glTF + BIN | 13.5 KB (+229.7 KB BIN) | Lab & professor office desks | https://polyhaven.com/a/metal_office_desk |
| `worn_metal_rack_1k.gltf` | Poly Haven | CC0 1.0 | None required | glTF + BIN | 2.8 KB (+269.4 KB BIN) | Server room & memory racks | https://polyhaven.com/a/worn_metal_rack |
| `painted_wooden_bench_1k.gltf` | Poly Haven | CC0 1.0 | None required | glTF + BIN | 2.8 KB (+25.4 KB BIN) | Outdoor campus seating | https://polyhaven.com/a/painted_wooden_bench |
| `CesiumMan.glb` | Cesium (Analytical Graphics, Inc.) | CC BY 4.0 | © 2017 Cesium, CC BY 4.0 | GLB (rigged) | 438.0 KB | Animated NPC Professors/Instructors | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan |
| `BoxAnimated.glb` | Cesium / Khronos Group | CC BY 4.0 | © 2017 Cesium, CC BY 4.0 | GLB (animated) | 11.9 KB | Sync Lab animated crate | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BoxAnimated |
| `click_001.ogg` .. `toggle_001.ogg` (8 files) | Kenney (via Free-Sound-Effects) | CC0 1.0 | None required | OGG | 4.8–9.8 KB each | UI & 3D interaction SFX | https://github.com/hipdiscovery/Free-Sound-Effects/tree/master/audio/kenney-interface |
| `osquest_kernel_emblem.jpg` | OSQUEST Project (Nano Banana) | MIT | None required | JPG | 616.2 KB | Credits & Learning emblem | `local://generated-nano-banana` |
| `@fontsource/rajdhani`, `inter`, `jetbrains-mono` | Fontsource contributors | SIL OFL 1.1 | License in npm/THIRD_PARTY_LICENSES | WOFF/WOFF2 | Local bundle | UI typography | https://fontsource.org/ |
| Procedural Hardware (`OsHardwareModels.ts`) | OSQUEST Project | MIT | Local procedural builders | TypeScript | 0 KB network | CPU chip/heatsink, Process Capsules, RAM DIMMs, Lock Valves, Disk Platter/Head, Network Switches, Lamp Posts | Local `src/subjects/operating-systems/assets/OsHardwareModels.ts` |
