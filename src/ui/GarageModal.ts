import type { EventBus } from '../core/EventBus';
import type { SaveManager } from '../core/SaveManager';
import {
  GARAGE_PAINT_SWATCHES,
  getStabilizerUpgradeCost,
  getVehicleSpec,
  MAX_STABILIZER_TIER,
  VEHICLE_CATALOG,
  type VehicleId,
} from '../data/vehicleCatalog';
import type { GarageStore } from '../systems/GarageStore';
import { GarageTurntable } from '../world/GarageTurntable';

/**
 * Interactive 3D Garage modal supporting 8 vehicles, paint swatches, and 3-tier stabilizer upgrades.
 */
export class GarageModal {
  private readonly bus: EventBus;
  private readonly saveManager: SaveManager;
  private readonly store: GarageStore;
  private readonly overlay: HTMLDivElement;
  private readonly turntable: GarageTurntable;
  private readonly coinsEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly traitEl: HTMLElement;
  private readonly statsEl: HTMLElement;
  private readonly rosterEl: HTMLElement;
  private readonly swatchesEl: HTMLElement;
  private readonly stabilizerBtn: HTMLButtonElement;
  private readonly actionBtn: HTMLButtonElement;
  private readonly errorEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private inspectedId: VehicleId;
  private errorMsg = '';
  private disposed = false;

  constructor(eventBus: EventBus, saveManager: SaveManager, garageStore: GarageStore, root?: HTMLElement) {
    this.bus = eventBus;
    this.saveManager = saveManager;
    this.store = garageStore;
    this.inspectedId = this.store.getSelectedVehicleId();

    const mountRoot = root ?? document.getElementById('hud-root') ?? document.body;
    this.overlay = document.createElement('div');
    this.overlay.className = 'stage-modal';
    this.overlay.hidden = true;
    this.overlay.setAttribute('data-interactive', 'true');
    this.overlay.innerHTML = `
      <div class="stage-modal-card garage-modal-card" data-interactive="true">
        <div class="stage-modal-header">
          <div>
            <div class="stage-modal-title">🔧 GARAGE</div>
            <div class="stage-modal-meta"><span data-role="garage-coins">0 coins</span></div>
          </div>
          <button type="button" class="hud-btn" data-role="close-garage" aria-label="Close">✕</button>
        </div>
        <div class="garage-preview-row">
          <div class="garage-turntable-slot" data-role="turntable-slot"></div>
          <div class="garage-info">
            <div class="garage-vehicle-name" data-role="vehicle-title"></div>
            <div class="garage-trait-badge" data-role="vehicle-trait"></div>
            <div class="garage-stats" data-role="vehicle-stats"></div>
            <div class="paint-swatches" data-role="paint-swatches"></div>
          </div>
        </div>
        <div class="garage-roster" data-role="vehicle-roster"></div>
        <div class="track-error" data-role="garage-error" hidden></div>
        <div class="hud-modal-actions">
          <button type="button" class="hud-next-btn" data-role="upgrade-stabilizer"></button>
          <button type="button" class="hud-retry-btn" data-role="garage-action"></button>
        </div>
      </div>
    `;
    mountRoot.appendChild(this.overlay);

    const slot = this.query('[data-role="turntable-slot"]');
    this.turntable = new GarageTurntable(slot);
    this.coinsEl = this.query('[data-role="garage-coins"]');
    this.titleEl = this.query('[data-role="vehicle-title"]');
    this.traitEl = this.query('[data-role="vehicle-trait"]');
    this.statsEl = this.query('[data-role="vehicle-stats"]');
    this.rosterEl = this.query('[data-role="vehicle-roster"]');
    this.swatchesEl = this.query('[data-role="paint-swatches"]');
    this.stabilizerBtn = this.query<HTMLButtonElement>('[data-role="upgrade-stabilizer"]');
    this.actionBtn = this.query<HTMLButtonElement>('[data-role="garage-action"]');
    this.errorEl = this.query('[data-role="garage-error"]');
    this.closeBtn = this.query<HTMLButtonElement>('[data-role="close-garage"]');

    this.closeBtn.addEventListener('click', this.onCloseClick);
    this.overlay.addEventListener('click', this.onBackdropClick);
    this.rosterEl.addEventListener('click', this.onRosterClick);
    this.swatchesEl.addEventListener('click', this.onSwatchClick);
    this.stabilizerBtn.addEventListener('click', this.onUpgradeClick);
    this.actionBtn.addEventListener('click', this.onActionClick);
  }

  open(): void {
    if (this.disposed) return;
    this.inspectedId = this.store.getSelectedVehicleId();
    this.errorMsg = '';
    this.store.syncStageUnlocks(this.saveManager.getHighestCompletedStageNumber());
    this.overlay.hidden = false;
    this.render();
    this.turntable.mount(this.inspectedId, this.store.getPaint(this.inspectedId));
  }

  refresh(): void {
    if (this.disposed) return;
    this.store.syncStageUnlocks(this.saveManager.getHighestCompletedStageNumber());
    if (!this.overlay.hidden) this.render();
  }

  close(): void {
    if (this.disposed || this.overlay.hidden) return;
    this.overlay.hidden = true;
    this.turntable.dispose();
    this.bus.emit('GARAGE_MODAL_TOGGLED', { open: false });
  }

  isOpen(): boolean {
    return !this.disposed && !this.overlay.hidden;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.turntable.dispose();
    this.closeBtn.removeEventListener('click', this.onCloseClick);
    this.overlay.removeEventListener('click', this.onBackdropClick);
    this.rosterEl.removeEventListener('click', this.onRosterClick);
    this.swatchesEl.removeEventListener('click', this.onSwatchClick);
    this.stabilizerBtn.removeEventListener('click', this.onUpgradeClick);
    this.actionBtn.removeEventListener('click', this.onActionClick);
    this.overlay.remove();
  }

  private render(): void {
    const highestStage = this.saveManager.getHighestCompletedStageNumber();
    this.store.syncStageUnlocks(highestStage);
    const coins = this.saveManager.getData().coins;
    const spec = getVehicleSpec(this.inspectedId);
    const access = this.store.getAccessState(this.inspectedId, highestStage);
    const unlocked = access === 'owned';
    const selected = this.store.getSelectedVehicleId() === this.inspectedId;
    const tier = this.store.getStabilizerTier(this.inspectedId);
    const activePaint = this.store.getPaint(this.inspectedId) ?? spec.primaryColor;

    this.coinsEl.textContent = `${coins} coins`;
    this.titleEl.textContent = `${spec.name} (${spec.cargoSlots} Cargo: ${spec.cargoLabel})`;
    this.traitEl.textContent = spec.traitDescription;
    this.statsEl.innerHTML = [
      this.renderBar('Speed', spec.speedRating),
      this.renderBar('Stability', Math.min(10, spec.stabilityRating + tier)),
    ].join('');

    this.swatchesEl.innerHTML = GARAGE_PAINT_SWATCHES.map((s) => {
      const hexStr = `#${s.hex.toString(16).padStart(6, '0')}`;
      const cls = activePaint === s.hex ? 'paint-swatch active' : 'paint-swatch';
      return `<button type="button" class="${cls}" data-paint="${s.hex}" title="${s.name}" style="background:${hexStr}"></button>`;
    }).join('');

    this.rosterEl.innerHTML = VEHICLE_CATALOG.map((v) => {
      const vState = this.store.getAccessState(v.id, highestStage);
      const cls = ['garage-chip', v.id === this.inspectedId ? 'active' : '', vState === 'stage_locked' ? 'locked' : '']
        .filter(Boolean).join(' ');
      const tag = vState === 'owned' ? '✓' : vState === 'purchasable' ? `🔓 ${v.coinCost}c` : `🔒 S${v.unlockStage}`;
      return `<button type="button" class="${cls}" data-vehicle="${v.id}">${v.name} <span>${tag}</span></button>`;
    }).join('');

    const nextCost = getStabilizerUpgradeCost(tier);
    this.stabilizerBtn.textContent = nextCost === null
      ? `Stabilizer T${MAX_STABILIZER_TIER} (MAXED)`
      : `Stabilizer T${tier}→T${tier + 1} (${nextCost}c)`;
    this.stabilizerBtn.disabled = !unlocked || nextCost === null;

    this.actionBtn.textContent = access === 'owned'
      ? (selected ? 'Equipped ✓' : 'Equip Vehicle')
      : access === 'purchasable'
        ? `Unlock (${spec.coinCost}c)`
        : `Locked (Clear S${spec.unlockStage})`;
    this.actionBtn.disabled = access === 'owned' ? selected : access === 'stage_locked' || coins < spec.coinCost;
    this.errorEl.hidden = !this.errorMsg;
    this.errorEl.textContent = this.errorMsg;
  }

  private renderBar(label: string, val: number): string {
    return `<div class="stat-row"><span>${label}</span><div class="stat-bar"><div class="stat-bar-fill" style="width:${val * 10}%"></div></div></div>`;
  }

  private readonly onCloseClick = (): void => { this.close(); };
  private readonly onBackdropClick = (e: MouseEvent): void => { if (e.target === this.overlay) this.close(); };

  private readonly onRosterClick = (e: MouseEvent): void => {
    const btn = (e.target instanceof Element) ? e.target.closest<HTMLButtonElement>('[data-vehicle]') : null;
    if (!btn?.dataset.vehicle) return;
    this.inspectedId = btn.dataset.vehicle as VehicleId;
    this.errorMsg = '';
    this.render();
    this.turntable.showVehicle(this.inspectedId, this.store.getPaint(this.inspectedId));
  };

  private readonly onSwatchClick = (e: MouseEvent): void => {
    const btn = (e.target instanceof Element) ? e.target.closest<HTMLButtonElement>('[data-paint]') : null;
    if (!btn) return;
    const hex = Number(btn.dataset.paint);
    if (!Number.isFinite(hex)) return;
    this.store.setPaint(this.inspectedId, hex);
    this.render();
    this.turntable.showVehicle(this.inspectedId, hex);
  };

  private readonly onUpgradeClick = (): void => {
    const res = this.store.upgradeStabilizer(this.inspectedId, (cost) => this.saveManager.spendCoins(cost));
    this.errorMsg = res.ok ? '' : (res.error ?? 'Upgrade failed');
    this.render();
  };

  private readonly onActionClick = (): void => {
    const highestStage = this.saveManager.getHighestCompletedStageNumber();
    if (!this.store.isUnlocked(this.inspectedId, highestStage)) {
      const res = this.store.unlockVehicle(this.inspectedId, highestStage, (c) => this.saveManager.spendCoins(c));
      this.errorMsg = res.ok ? '' : (res.error ?? 'Cannot unlock');
      this.render();
      return;
    }
    this.store.selectVehicle(this.inspectedId, highestStage);
    const cfg = this.store.getEffectiveConfig(this.inspectedId);
    this.bus.emit('VEHICLE_SELECTED', {
      vehicleId: this.inspectedId,
      paint: cfg.paint,
      stabilizerTier: cfg.stabilizerTier,
    });
    this.errorMsg = '';
    this.render();
  };

  private query<T extends HTMLElement>(selector: string): T {
    const el = this.overlay.querySelector<T>(selector);
    if (!el) throw new Error(`GarageModal missing element: ${selector}`);
    return el;
  }
}
