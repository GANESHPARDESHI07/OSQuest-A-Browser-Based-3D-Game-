# Asset Credits & License Verification

All external 3D models, PBR textures, HDR environment maps, and sound effects used by **CS Universe — Operating Systems** are stored locally under `public/assets/` and validated against `public/data/asset-manifest.json`. Zero paid assets or external runtime CDNs are required.

---

## Summary by License

| Category | License | Attribution Required | Count |
|---|---|---|---|
| PBR Textures (Poly Haven) | `CC0-1.0` | No (credited for transparency) | 5 |
| Environment HDRI (Poly Haven) | `CC0-1.0` | No (credited for transparency) | 1 |
| 3D Props (Poly Haven) | `CC0-1.0` | No (credited for transparency) | 2 |
| 3D Animated Models (Khronos Sample Assets / Cesium) | `CC-BY-4.0` | **Yes** | 2 |
| Audio SFX (Kenney Interface Sounds via Free-Sound-Effects) | `CC0-1.0` | No (credited for transparency) | 8 |
| Procedural Three.js Architecture & OS Machinery | `MIT` (Project Original) | N/A | Custom |

---

## Verified Asset Attribution Table

| Asset Name | Creator | License | Source URL | Local Location | Modifications |
|---|---|---|---|---|---|
| Aerial Grass & Rock Texture (`1k`) | Poly Haven | CC0 1.0 | https://polyhaven.com/a/aerial_grass_rock | `public/assets/textures/terrain_grass_diff_1k.jpg` | None (1k JPG) |
| Brushed Concrete Texture (`1k`) | Poly Haven | CC0 1.0 | https://polyhaven.com/a/brushed_concrete | `public/assets/textures/lab_concrete_diff_1k.jpg` | None (1k JPG) |
| Blue Metal Plate Texture (`1k`) | Poly Haven | CC0 1.0 | https://polyhaven.com/a/blue_metal_plate | `public/assets/textures/tech_metal_diff_1k.jpg` | None (1k JPG) |
| Clay Roof Tiles Texture (`1k`) | Poly Haven | CC0 1.0 | https://polyhaven.com/a/clay_roof_tiles | `public/assets/textures/roof_tiles_diff_1k.jpg` | None (1k JPG) |
| Cobblestone 01 Texture (`1k`) | Poly Haven | CC0 1.0 | https://polyhaven.com/a/cobblestone_01 | `public/assets/textures/plaza_cobble_diff_1k.jpg` | None (1k JPG) |
| Kloppenheim 06 Puresky HDRI (`1k`) | Greg Zaal / Sergej Majboroda (Poly Haven) | CC0 1.0 | https://polyhaven.com/a/kloppenheim_06_puresky | `public/assets/environments/kloppenheim_06_puresky_1k.hdr` | None |
| Lantern 01 (`1k` glTF) | Poly Haven | CC0 1.0 | https://polyhaven.com/a/Lantern_01 | `public/assets/models/Lantern_01/Lantern_01_1k.gltf` | None |
| School Desk 01 (`1k` glTF) | Poly Haven | CC0 1.0 | https://polyhaven.com/a/SchoolDesk_01 | `public/assets/models/SchoolDesk_01/SchoolDesk_01_1k.gltf` | None |
| **CesiumMan** (`.glb`) | Cesium (Analytical Graphics, Inc.) | **CC BY 4.0** | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan | `public/assets/models/CesiumMan.glb` | Scaled & tinted per NPC role at runtime |
| **BoxAnimated** (`.glb`) | Cesium / Khronos Group | **CC BY 4.0** | https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BoxAnimated | `public/assets/models/BoxAnimated.glb` | None |
| Interface Sounds (`click`, `switch`, `confirmation`, `error`, `open`, `toggle`, `drop`, `select`) | Kenney (via `hipdiscovery/Free-Sound-Effects`) | CC0 1.0 | https://kenney.nl/assets/interface-sounds | `public/assets/audio/*.ogg` | Selected 8 OGG files |
| OSQUEST Kernel Emblem (`osquest_kernel_emblem.jpg`) | OSQUEST Project (Generated via Nano Banana) | MIT | Local asset | `public/assets/images/osquest_kernel_emblem.jpg` | Custom emblem |
| Local Typography (`Rajdhani`, `Inter`, `JetBrains Mono`) | Fontsource / Google Fonts contributors | SIL OFL 1.1 | https://fontsource.org/ | Bundled via npm (`@fontsource/*`) | Local WOFF/WOFF2 |

### Required Attribution Notice (CC BY 4.0)
- **CesiumMan**: © 2017, Cesium. Licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/legalcode).
- **BoxAnimated**: © 2017, Cesium / Khronos Group glTF Sample Assets. Licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/legalcode).
