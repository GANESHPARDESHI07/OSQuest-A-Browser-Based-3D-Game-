import { NpcDefinition, WorldLocationMeta } from '../../subjects/contracts/SubjectModule';
import { GameState } from '../../core/GameState';
import { Vec3, ZoneId } from '../../types/common';

/**
 * Interactive zoomable & pannable 2D Spatial Campus Map showing player position,
 * all 7 OS laboratories, locked/completed states, professor locations, and fast travel.
 */
export class CampusMapView {
  private zoom = 1.0;
  private panX = 0;
  private panY = 0;
  private dragging = false;
  private lastPt = { x: 0, y: 0 };
  private selectedZoneId: ZoneId;
  private showList = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly zones: WorldLocationMeta[],
    private readonly npcs: NpcDefinition[],
    private readonly gameState: GameState,
    private readonly playerPos: Vec3,
    private readonly onFastTravel: (zoneId: ZoneId) => void
  ) {
    this.selectedZoneId = gameState.getActiveZone();
    this.render();
  }

  private render(): void {
    const selected = this.zones.find((z) => z.zoneId === this.selectedZoneId) ?? this.zones[0];
    const unlocked = this.gameState.isZoneUnlocked(selected.zoneId);
    const activeMission = this.gameState.getMissions().find((m) => m.zoneId === selected.zoneId);
    const missionDone = activeMission ? this.gameState.isMissionCompleted(activeMission.id) : false;
    const zoneNpcs = this.npcs.filter((n) => n.zoneId === selected.zoneId);

    // Map compact 88x88m campus [-44..44] into SVG [0..560 x 0..420]
    const toSvg = (wx: number, wz: number) => ({
      x: 280 + wx * 5.2,
      y: 210 + wz * 4.2
    });

    const hubPt = toSvg(0, 20);
    const roadLines = this.zones
      .filter((z) => z.zoneId !== 'kernel_hub')
      .map((z) => {
        const pt = toSvg(z.coordinates.x, z.coordinates.z);
        return `<line x1="${hubPt.x}" y1="${hubPt.y}" x2="${pt.x}" y2="${pt.y}" stroke="#283a5a" stroke-width="4" stroke-dasharray="6,4" />`;
      })
      .join('');

    const zoneNodes = this.zones
      .map((z) => {
        const pt = toSvg(z.coordinates.x, z.coordinates.z);
        const isUnlocked = this.gameState.isZoneUnlocked(z.zoneId);
        const m = this.gameState.getMissions().find((mi) => mi.zoneId === z.zoneId);
        const isDone = m ? this.gameState.isMissionCompleted(m.id) : false;
        const isSel = z.zoneId === this.selectedZoneId;
        const fill = !isUnlocked ? '#64748b' : isDone ? '#22c55e' : '#38bdf8';
        const badge = !isUnlocked ? '🔒' : isDone ? '✓' : '★';
        return `
          <g class="map-node" data-zone="${z.zoneId}" style="cursor:pointer;">
            <circle cx="${pt.x}" cy="${pt.y}" r="${isSel ? 22 : 17}" fill="${fill}" fill-opacity="0.22" stroke="${fill}" stroke-width="${isSel ? 3 : 2}" />
            <text x="${pt.x}" y="${pt.y + 5}" text-anchor="middle" fill="#fff" font-size="14" font-family="Rajdhani, sans-serif" font-weight="700">${badge}</text>
            <text x="${pt.x}" y="${pt.y + 38}" text-anchor="middle" fill="#e2e8f0" font-size="12" font-family="Inter, sans-serif" font-weight="600">${z.title}</text>
          </g>
        `;
      })
      .join('');

    const profPins = this.npcs
      .map((n) => {
        const pt = toSvg(n.position.x, n.position.z);
        return `<circle cx="${pt.x}" cy="${pt.y}" r="5" fill="#fbbf24" stroke="#070b14" stroke-width="1.5"><title>${n.name}</title></circle>`;
      })
      .join('');

    const pSvg = toSvg(this.playerPos.x, this.playerPos.z);

    this.container.innerHTML = `
      <div class="form-row" style="justify-content:space-between;">
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="btn" id="map-zoom-in">Zoom +</button>
          <button class="btn" id="map-zoom-out">Zoom -</button>
          <button class="btn" id="map-reset">Reset View</button>
          <button class="btn" id="map-toggle-list">${this.showList ? 'Hide Location List' : 'Show Location List'}</button>
        </div>
        <div style="display:flex;gap:12px;font-size:13px;font-family:var(--font-mono);">
          <span style="color:#38bdf8;">● Available</span>
          <span style="color:#22c55e;">● Completed</span>
          <span style="color:#64748b;">● Locked</span>
          <span style="color:#fbbf24;">● Instructor</span>
          <span style="color:#f43f5e;">▲ You</span>
        </div>
      </div>

      <div class="campus-map-layout">
        <div class="campus-map-canvas" id="campus-map-canvas">
          <svg width="100%" height="100%" viewBox="0 0 560 420">
            <g id="map-transform-group" transform="translate(${this.panX}, ${this.panY}) scale(${this.zoom})">
              ${roadLines}
              ${zoneNodes}
              ${profPins}
              <polygon points="${pSvg.x},${pSvg.y - 9} ${pSvg.x - 7},${pSvg.y + 7} ${pSvg.x + 7},${pSvg.y + 7}" fill="#f43f5e" stroke="#fff" stroke-width="1.5" />
            </g>
          </svg>
        </div>

        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <span class="tag ${missionDone ? 'ok' : unlocked ? '' : 'danger'}">
              ${missionDone ? 'Completed' : unlocked ? 'Accessible' : 'Locked'}
            </span>
            <h3 style="margin-top:8px;">${selected.title}</h3>
            <p style="color:var(--muted);margin:6px 0 12px;">${selected.subtitle}</p>
            <div style="font-family:var(--font-mono);font-size:14px;margin-bottom:10px;">
              Coordinates: (${selected.coordinates.x}, ${selected.coordinates.z})
            </div>
            ${
              zoneNpcs.length > 0
                ? `<div style="margin-bottom:10px;"><strong>Instructors:</strong> ${zoneNpcs.map((n) => n.name).join(', ')}</div>`
                : ''
            }
            ${
              activeMission
                ? `<div class="card" style="background:#070b14;padding:12px;">
                    <strong>Mission: ${activeMission.title}</strong>
                    <ul style="margin:6px 0 0 18px;font-size:14px;color:var(--muted);">
                      ${activeMission.objectives.map((o) => `<li>${o.description}</li>`).join('')}
                    </ul>
                    ${
                      !unlocked && activeMission.prerequisites.length > 0
                        ? `<div style="color:var(--warning);font-size:13px;margin-top:6px;">Prerequisite: Complete ${activeMission.prerequisites.join(', ')}</div>`
                        : ''
                    }
                  </div>`
                : ''
            }
          </div>
          <div style="margin-top:14px;">
            <button class="btn btn-primary" style="width:100%;" id="map-travel-btn" ${unlocked ? '' : 'disabled'}>
              ${unlocked ? `Fast Travel to ${selected.title}` : 'Locked — Complete Prerequisite First'}
            </button>
          </div>
        </div>
      </div>

      ${
        this.showList
          ? `<div class="grid-cards" style="margin-top:16px;">
              ${this.zones
                .map((z) => {
                  const ok = this.gameState.isZoneUnlocked(z.zoneId);
                  return `<div class="card"><h4>${z.title}</h4><p style="color:var(--muted);font-size:14px;">${z.subtitle}</p><button class="btn" style="margin-top:8px;" data-list-tp="${z.zoneId}" ${ok ? '' : 'disabled'}>${ok ? 'Travel' : 'Locked'}</button></div>`;
                })
                .join('')}
            </div>`
          : ''
      }
    `;

    this.container.querySelector('#map-zoom-in')?.addEventListener('click', () => {
      this.zoom = Math.min(2.2, Number((this.zoom + 0.2).toFixed(2)));
      this.render();
    });
    this.container.querySelector('#map-zoom-out')?.addEventListener('click', () => {
      this.zoom = Math.max(0.7, Number((this.zoom - 0.2).toFixed(2)));
      this.render();
    });
    this.container.querySelector('#map-reset')?.addEventListener('click', () => {
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
      this.render();
    });
    this.container.querySelector('#map-toggle-list')?.addEventListener('click', () => {
      this.showList = !this.showList;
      this.render();
    });
    this.container.querySelector('#map-travel-btn')?.addEventListener('click', () => {
      this.onFastTravel(selected.zoneId);
    });

    this.container.querySelectorAll<SVGGElement>('.map-node').forEach((node) => {
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedZoneId = node.dataset.zone as ZoneId;
        this.render();
      });
    });

    this.container.querySelectorAll<HTMLButtonElement>('[data-list-tp]').forEach((btn) => {
      btn.addEventListener('click', () => this.onFastTravel(btn.dataset.listTp as ZoneId));
    });

    const canvas = this.container.querySelector<HTMLElement>('#campus-map-canvas');
    if (canvas) {
      canvas.addEventListener('mousedown', (e) => {
        this.dragging = true;
        this.lastPt = { x: e.clientX, y: e.clientY };
      });
      canvas.addEventListener('mousemove', (e) => {
        if (!this.dragging) return;
        this.panX += e.clientX - this.lastPt.x;
        this.panY += e.clientY - this.lastPt.y;
        this.lastPt = { x: e.clientX, y: e.clientY };
        const g = canvas.querySelector('#map-transform-group');
        g?.setAttribute('transform', `translate(${this.panX}, ${this.panY}) scale(${this.zoom})`);
      });
      canvas.addEventListener('mouseup', () => {
        this.dragging = false;
      });
      canvas.addEventListener('mouseleave', () => {
        this.dragging = false;
      });
    }
  }
}
