import * as THREE from 'three';

/**
 * Shared reusable 3D hardware & campus prop library.
 * Replaces primitive cubes with recognizable CPU chips, RAM DIMMs, server racks,
 * computer workstations, network switches, lock valves, and storage cartridges.
 */
export class OsHardwareLibrary {
  private readonly darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
  private readonly brushedAlum = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.78 });
  private readonly copperMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.8 });
  private readonly woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  private readonly pcbGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55, metalness: 0.2 });
  private readonly goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.9 });

  makeDynamicScreenTexture(title: string, lines: string[], accentHex = '#38bdf8'): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#07101f';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, 500, 244);

      ctx.fillStyle = accentHex;
      ctx.font = 'bold 28px monospace';
      ctx.fillText(title, 22, 42);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '21px monospace';
      lines.slice(0, 6).forEach((line, idx) => {
        ctx.fillText(line, 22, 82 + idx * 28);
      });
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  makeBadgeSprite(text: string, color = '#ffffff', widthWorld = 1.6): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(6, 6, 500, 116, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = text.split('\n');
      ctx.font = lines.length > 1 ? 'bold 28px sans-serif' : 'bold 30px sans-serif';
      if (lines.length === 1) {
        ctx.fillText(lines[0], 256, 64, 480);
      } else {
        ctx.fillText(lines[0], 256, 44, 480);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '22px sans-serif';
        ctx.fillText(lines[1], 256, 88, 480);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(widthWorld, widthWorld * 0.25, 1);
    return sprite;
  }

  buildDeskAndComputer(screenTitle = 'OS WORKSTATION', lines = ['Status: ONLINE']): THREE.Group {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.85), this.woodMat);
    top.position.y = 0.76;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    const legGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.76, 8);
    for (const [lx, lz] of [[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]]) {
      const leg = new THREE.Mesh(legGeo, this.darkMetal);
      leg.position.set(lx, 0.38, lz);
      g.add(leg);
    }

    // Monitor stand & curved-bezel LCD
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.26, 8), this.darkMetal);
    stand.position.set(0, 0.91, -0.18);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.05), this.darkMetal);
    frame.position.set(0, 1.18, -0.2);
    const screenTex = this.makeDynamicScreenTexture(screenTitle, lines);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.46),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(0, 1.18, -0.172);
    g.add(stand, frame, screen);

    // Keyboard & tower
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.16), this.brushedAlum);
    kb.position.set(-0.08, 0.81, 0.14);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.44), this.darkMetal);
    tower.position.set(0.62, 1.04, -0.05);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.32, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
    );
    led.position.set(0.62, 1.04, 0.175);
    g.add(kb, tower, led);

    // Chair
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.48), this.darkMetal);
    seat.position.set(0, 0.48, 0.62);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.06), this.darkMetal);
    back.position.set(0, 0.76, 0.84);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.18, 0.46, 8), this.brushedAlum);
    post.position.set(0, 0.23, 0.62);
    g.add(seat, back, post);
    return g;
  }

  buildServerRack(accentHex = 0x38bdf8): THREE.Group {
    const g = new THREE.Group();
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.35, 0.95), this.darkMetal);
    cabinet.position.y = 1.18;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    g.add(cabinet);

    const bladeGeo = new THREE.BoxGeometry(0.86, 0.14, 0.04);
    const ledGeo = new THREE.SphereGeometry(0.025, 6, 6);
    const ledMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.95
    });
    for (let i = 0; i < 7; i++) {
      const y = 0.42 + i * 0.26;
      const blade = new THREE.Mesh(bladeGeo, this.brushedAlum);
      blade.position.set(0, y, 0.47);
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0.32, y, 0.495);
      g.add(blade, led);
    }
    return g;
  }

  buildNetworkRouter(): THREE.Group {
    const g = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.24, 0.65), this.darkMetal);
    chassis.position.y = 0.92;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.8, 12), this.brushedAlum);
    ped.position.y = 0.4;
    g.add(ped, chassis);

    const antGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.42, 6);
    for (const ax of [-0.45, 0.45]) {
      const ant = new THREE.Mesh(antGeo, this.darkMetal);
      ant.position.set(ax, 1.22, -0.2);
      g.add(ant);
    }
    for (let p = 0; p < 5; p++) {
      const port = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.06, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.8 })
      );
      port.position.set(-0.36 + p * 0.18, 0.92, 0.33);
      g.add(port);
    }
    return g;
  }

  buildCpuWorkstation(): { root: THREE.Group; fanRotor: THREE.Group; coreGlow: THREE.MeshStandardMaterial } {
    const root = new THREE.Group();
    const socketBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 2.6), this.darkMetal);
    socketBase.position.y = 0.42;
    socketBase.castShadow = true;
    socketBase.receiveShadow = true;
    root.add(socketBase);

    const pcb = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 2.3), this.pcbGreen);
    pcb.position.y = 0.88;
    root.add(pcb);

    const coreGlow = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      metalness: 0.5,
      roughness: 0.2
    });
    const die = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 1.15), coreGlow);
    die.position.y = 1.02;
    root.add(die);

    // Copper heatpipes & heatsink fins
    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.36, 0.05), this.brushedAlum);
      fin.position.set(0, 1.32, i * 0.22);
      root.add(fin);
    }
    for (const px of [-0.45, 0.45]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), this.copperMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(px, 1.2, 0);
      root.add(pipe);
    }

    const fanRotor = new THREE.Group();
    fanRotor.position.set(0, 1.54, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12), this.darkMetal);
    fanRotor.add(hub);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.03, 0.14), this.copperMat);
      blade.rotation.y = (b * Math.PI) / 2;
      blade.position.set(Math.cos(blade.rotation.y) * 0.28, 0, Math.sin(blade.rotation.y) * 0.28);
      fanRotor.add(blade);
    }
    root.add(fanRotor);
    return { root, fanRotor, coreGlow };
  }

  buildProcessCapsule(pid: string, burstMs: number, colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.72, 14), mat);
    body.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), this.brushedAlum);
    cap.position.y = 0.36;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.035, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: colorHex, emissiveIntensity: 0.7 })
    );
    ring.rotation.x = Math.PI / 2;
    const badge = this.makeBadgeSprite(`${pid} (${burstMs}ms)`, '#ffffff', 1.3);
    badge.position.y = 0.85;
    g.add(body, cap, ring, badge);
    return g;
  }

  buildRamStick(pageLabel: string, colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 0.09),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.2 })
    );
    pcb.castShadow = true;
    const pins = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.07, 0.1), this.goldMat);
    pins.position.y = -0.21;
    const chipGeo = new THREE.BoxGeometry(0.18, 0.22, 0.12);
    for (const cx of [-0.28, 0, 0.28]) {
      const chip = new THREE.Mesh(chipGeo, this.darkMetal);
      chip.position.set(cx, 0.02, 0);
      g.add(chip);
    }
    const badge = this.makeBadgeSprite(pageLabel, '#ffffff', 1.2);
    badge.position.y = 0.56;
    g.add(pcb, pins, badge);
    return g;
  }

  buildLockValve(accentHex = 0xef4444): { root: THREE.Group; wheel: THREE.Group; indicator: THREE.MeshStandardMaterial } {
    const root = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.0, 12), this.darkMetal);
    body.position.y = 0.5;
    body.castShadow = true;
    root.add(body);

    const indicator = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.75
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 12), indicator);
    collar.position.y = 0.88;
    root.add(collar);

    const wheel = new THREE.Group();
    wheel.position.y = 1.15;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 8, 16), this.copperMat);
    rim.rotation.x = Math.PI / 2;
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.06), this.brushedAlum);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.72), this.brushedAlum);
    wheel.add(rim, bar1, bar2);
    root.add(wheel);
    return { root, wheel, indicator };
  }

  buildFileCartridge(label: string, colorHex = 0xf59e0b): THREE.Group {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.68, 0.16),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 })
    );
    shell.castShadow = true;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.16), this.brushedAlum);
    tab.position.set(-0.14, 0.38, 0);
    const badge = this.makeBadgeSprite(label, '#ffffff', 0.68);
    badge.position.y = 0.56;
    g.add(shell, tab, badge);
    return g;
  }

  buildBench(): THREE.Group {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 0.55), this.woodMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 0.08), this.woodMat);
    back.position.set(0, 0.76, -0.24);
    for (const lx of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.5), this.darkMetal);
      leg.position.set(lx, 0.24, 0);
      g.add(leg);
    }
    g.add(seat, back);
    return g;
  }

  buildTerminalConsole(accentHex: number, title: string, subtitle: string): THREE.Group {
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.05, 10), this.darkMetal);
    ped.position.y = 0.52;
    ped.castShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.65), this.brushedAlum);
    deck.position.set(0, 1.06, 0.05);
    deck.rotation.x = 0.15;
    const monitorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.62, 0.08), this.darkMetal);
    monitorFrame.position.set(0, 1.48, -0.15);
    monitorFrame.rotation.x = -0.2;
    const tex = this.makeDynamicScreenTexture(title, [subtitle, 'Press [E] to Operate'], `#${accentHex.toString(16).padStart(6, '0')}`);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.52), new THREE.MeshBasicMaterial({ map: tex }));
    screen.position.set(0, 1.48, -0.105);
    screen.rotation.x = -0.2;
    g.add(ped, deck, monitorFrame, screen);
    return g;
  }

  buildLampPost(): THREE.Group {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.2, 8), this.darkMetal);
    pole.position.y = 1.6;
    pole.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), this.darkMetal);
    arm.position.set(0.24, 3.18, 0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.9 })
    );
    bulb.position.set(0.45, 3.05, 0);
    g.add(pole, arm, bulb);
    return g;
  }
}
