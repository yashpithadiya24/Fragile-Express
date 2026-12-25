import type { EventBus } from '../core/EventBus';
import type { SaveManager } from '../core/SaveManager';
import { WORLD1_STAGES, type StageDefinition } from '../data/world1Stages';
import { getWorldMeta, loadWorldStages, WORLD_CATALOG } from '../data/worldRegistry';
import { generateDailyTrack, getDailyChallengeNumber, getUtcDateKey } from '../systems/DailySeed';
import { evaluateMastery } from '../systems/MasteryTracker';

const WORLD_TAB_LABELS: Record<number, string> = {
  1: 'W1 Canyon',
  2: 'W2 Rooftop',
  3: 'W3 Harbor',
  4: 'W4 Construction',
  5: 'W5 Glacier',
  6: 'W6 Volcano',
};

/**
 * Multi-world stage-select overlay (Worlds 1-6 lazy tabs), Garage shortcut, Daily & Track Codes.
 */
export class StageSelectModal {
  private readonly bus: EventBus;
  private readonly saveManager: SaveManager;
  private readonly overlay: HTMLDivElement;
  private readonly titleEl: HTMLElement;
  private readonly starsEl: HTMLElement;
  private readonly coinsEl: HTMLElement;
  private readonly masteryEl: HTMLElement;
  private readonly worldTabsEl: HTMLElement;
  private readonly unlockLabelEl: HTMLElement;
  private readonly unlockFillEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly garageBtn: HTMLButtonElement;
  private readonly actionsEl: HTMLElement;
  private readonly dailyBtn: HTMLButtonElement;
  private activeStageIndex = 1;
  private activeWorld = 1;
  private activeStages: readonly StageDefinition[] = WORLD1_STAGES;
  private loadSeq = 0;
  private disposed = false;

  constructor(root: HTMLElement, bus: EventBus, saveManager: SaveManager) {
    this.bus = bus;
    this.saveManager = saveManager;
    this.overlay = document.createElement('div');
    this.overlay.className = 'stage-modal';
    this.overlay.hidden = true;
    this.overlay.setAttribute('data-interactive', 'true');
    this.overlay.innerHTML = `
      <div class="stage-modal-card" data-interactive="true">
        <div class="stage-modal-header">
          <div>
            <div class="stage-modal-title" data-role="world-title">WORLD 1 — SUNLIT CANYON</div>
            <div class="stage-modal-meta"><span data-role="total-stars">0 / 30 ★</span><span data-role="total-coins">0 coins</span><span data-role="mastery-summary"></span></div>
          </div>
          <div class="hud-actions">
            <button type="button" class="hud-retry-btn" data-role="open-garage">🔧 Garage</button>
            <button type="button" class="hud-btn stage-close-btn" data-role="close-modal" aria-label="Close">✕</button>
          </div>
        </div>
        <div class="world-tabs" data-role="world-tabs"></div>
        <div class="stage-modal-actions" data-role="modal-actions">
          <button type="button" class="hud-next-btn" data-role="open-daily">📅 Daily #1</button>
          <button type="button" class="hud-retry-btn" data-role="open-codes">🔗 Track Codes</button>
          <button type="button" class="hud-retry-btn" data-role="open-creator">🛠️ Creator</button>
          <button type="button" class="hud-retry-btn" data-role="open-settings">⚙️ Settings</button>
        </div>
        <div class="unlock-bar">
          <div class="unlock-bar-label" data-role="unlock-label"></div>
          <div class="unlock-bar-track"><div class="unlock-bar-fill" data-role="unlock-fill"></div></div>
        </div>
        <div class="stage-grid" data-role="stage-grid"></div>
      </div>
    `;

    root.appendChild(this.overlay);
    this.titleEl = this.query('[data-role="world-title"]');
    this.starsEl = this.query('[data-role="total-stars"]');
    this.coinsEl = this.query('[data-role="total-coins"]');
    this.masteryEl = this.query('[data-role="mastery-summary"]');
    this.worldTabsEl = this.query('[data-role="world-tabs"]');
    this.unlockLabelEl = this.query('[data-role="unlock-label"]');
    this.unlockFillEl = this.query('[data-role="unlock-fill"]');
    this.gridEl = this.query('[data-role="stage-grid"]');
    this.closeBtn = this.query<HTMLButtonElement>('[data-role="close-modal"]');
    this.garageBtn = this.query<HTMLButtonElement>('[data-role="open-garage"]');
    this.actionsEl = this.query('[data-role="modal-actions"]');
    this.dailyBtn = this.query<HTMLButtonElement>('[data-role="open-daily"]');

    this.closeBtn.addEventListener('click', this.onCloseClick);
    this.garageBtn.addEventListener('click', this.onGarageClick);
    this.overlay.addEventListener('click', this.onBackdropClick);
    this.worldTabsEl.addEventListener('click', this.onWorldTabClick);
    this.gridEl.addEventListener('click', this.onGridClick);
    this.actionsEl.addEventListener('click', this.onActionClick);
  }

  open(activeStageIndex: number): void {
    if (this.disposed) return;
    this.activeStageIndex = activeStageIndex;
    const worldNum = Math.max(1, Math.min(6, Math.ceil(activeStageIndex / 10)));
    this.activeWorld = worldNum;
    if (worldNum === 1) {
      this.activeStages = WORLD1_STAGES;
    } else {
      void this.selectWorld(worldNum);
    }
    this.render();
    this.overlay.hidden = false;
  }

  close(): void {
    if (this.disposed) return;
    this.overlay.hidden = true;
  }

  isOpen(): boolean {
    return !this.disposed && !this.overlay.hidden;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.closeBtn.removeEventListener('click', this.onCloseClick);
    this.garageBtn.removeEventListener('click', this.onGarageClick);
    this.overlay.removeEventListener('click', this.onBackdropClick);
    this.worldTabsEl.removeEventListener('click', this.onWorldTabClick);
    this.gridEl.removeEventListener('click', this.onGridClick);
    this.actionsEl.removeEventListener('click', this.onActionClick);
    this.overlay.remove();
  }

  private async selectWorld(worldNum: number): Promise<void> {
    const seq = ++this.loadSeq;
    this.activeWorld = worldNum;
    const stages = await loadWorldStages(worldNum);
    if (this.disposed || seq !== this.loadSeq) return;
    this.activeStages = stages;
    this.render();
  }

  private render(): void {
    const data = this.saveManager.getData();
    const meta = getWorldMeta(this.activeWorld);
    this.titleEl.textContent = meta ? `WORLD ${meta.worldNumber} — ${meta.name.toUpperCase()}` : 'WORLD 1 — SUNLIT CANYON';
    this.dailyBtn.textContent = `📅 Daily #${getDailyChallengeNumber(getUtcDateKey())}`;
    this.starsEl.textContent = `${this.saveManager.getTotalStars()} / ${this.activeStages.length * 3 || 30} ★`;
    this.coinsEl.textContent = `${data.coins} coins`;
    const mastery = evaluateMastery((id) => data.stages[id]?.stars ?? 0);
    this.masteryEl.textContent = `👑 ${mastery.crownedWorldCount}/6${mastery.hasGrandCrown ? ' ✨' : ''}`;

    this.worldTabsEl.innerHTML = WORLD_CATALOG.map((w) => {
      const cls = w.worldNumber === this.activeWorld ? 'world-tab active' : 'world-tab';
      const label = WORLD_TAB_LABELS[w.worldNumber] ?? `W${w.worldNumber}`;
      return `<button type="button" class="${cls}" data-world="${w.worldNumber}">${label}</button>`;
    }).join('');

    const vanUnlocked = data.unlockedVehicles.includes('fireworks_van');
    const cleared = Math.min(5, Object.values(data.stages).filter((rec) => rec.stars > 0).length);
    this.unlockLabelEl.textContent = vanUnlocked
      ? 'Fireworks Van: Unlocked!'
      : `Stage 5 Unlock (Fireworks Van): ${cleared}/5`;
    this.unlockFillEl.style.width = `${vanUnlocked ? 100 : (cleared / 5) * 100}%`;

    const maxUnlocked = Math.max(data.highestUnlockedStage, this.saveManager.getHighestCompletedStageNumber() + 1);
    this.gridEl.innerHTML = this.activeStages.map((stage) => {
      const unlocked = stage.world === 1 ? stage.index <= data.highestUnlockedStage : stage.index <= maxUnlocked;
      const active = stage.index === this.activeStageIndex;
      const rec = data.stages[stage.id];
      const stars = rec ? `${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)}` : '☆☆☆';
      const sub = !unlocked ? '🔒 Locked' : rec ? `${rec.bestTime.toFixed(2)}s` : 'Ready';
      const cls = ['stage-tile', active ? 'active' : '', !unlocked ? 'locked' : ''].filter(Boolean).join(' ');
      return `
        <button type="button" class="${cls}" data-stage="${stage.index}" ${unlocked ? '' : 'disabled'}>
          <span class="stage-badge">S${stage.index}</span>
          <span class="stage-name">${stage.name}</span>
          <span class="stage-stars">${stars}</span>
          <span class="stage-sub">${sub}</span>
        </button>
      `;
    }).join('');
  }

  private readonly onCloseClick = (): void => { this.bus.emit('STAGE_MENU_TOGGLED', {}); };
  private readonly onBackdropClick = (e: MouseEvent): void => { if (e.target === this.overlay) this.bus.emit('STAGE_MENU_TOGGLED', {}); };

  private readonly onGarageClick = (): void => {
    this.close();
    this.bus.emit('GARAGE_MODAL_TOGGLED', { open: true });
  };

  private readonly onWorldTabClick = (e: MouseEvent): void => {
    const btn = (e.target instanceof Element) ? e.target.closest<HTMLButtonElement>('button[data-world]') : null;
    if (!btn) return;
    const worldNum = Number(btn.dataset.world);
    if (Number.isInteger(worldNum)) void this.selectWorld(worldNum);
  };

  private readonly onActionClick = (e: MouseEvent): void => {
    const role = (e.target instanceof Element) ? e.target.closest<HTMLButtonElement>('[data-role]')?.dataset.role : undefined;
    if (role === 'open-codes') { this.close(); this.bus.emit('TRACK_MODAL_TOGGLED', { open: true }); }
    else if (role === 'open-creator') { this.close(); this.bus.emit('TRACK_CREATOR_TOGGLED', { open: true }); }
    else if (role === 'open-settings') { this.close(); this.bus.emit('SETTINGS_MODAL_TOGGLED', { open: true }); }
    else if (role === 'open-daily') {
      const bundle = generateDailyTrack();
      this.close();
      this.bus.emit('CUSTOM_STAGE_SELECTED', { source: 'daily', stage: bundle.stage, code: bundle.code, dailyDateKey: bundle.dateKey });
    }
  };

  private readonly onGridClick = (e: MouseEvent): void => {
    const btn = (e.target instanceof Element) ? e.target.closest<HTMLButtonElement>('button[data-stage]') : null;
    if (!btn || btn.disabled) return;
    const stageIndex = Number(btn.dataset.stage);
    const stage = this.activeStages.find((s) => s.index === stageIndex);
    if (!Number.isFinite(stageIndex) || !stage) return;
    this.close();
    this.bus.emit('WORLD_STAGE_SELECTED', { world: stage.world, stageIndex, stage });
    if (stage.world === 1) this.bus.emit('STAGE_SELECT_REQUESTED', { stageIndex });
  };

  private query<T extends HTMLElement>(selector: string): T {
    const el = this.overlay.querySelector<T>(selector);
    if (!el) throw new Error(`StageSelectModal missing element: ${selector}`);
    return el;
  }
}
