import type { EventBus } from '../core/EventBus';
import type { SaveManager } from '../core/SaveManager';
import { WORLD1_STAGES } from '../data/world1Stages';
import { generateDailyTrack, getDailyChallengeNumber, getUtcDateKey } from '../systems/DailySeed';

/**
 * World 1 stage-select overlay showing stars, coins, Fireworks Van unlock progress, and 10 stage tiles.
 */
export class StageSelectModal {
  private readonly bus: EventBus;
  private readonly saveManager: SaveManager;
  private readonly overlay: HTMLDivElement;
  private readonly starsEl: HTMLElement;
  private readonly coinsEl: HTMLElement;
  private readonly unlockLabelEl: HTMLElement;
  private readonly unlockFillEl: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly dailyBtn: HTMLButtonElement;
  private readonly codesBtn: HTMLButtonElement;
  private activeStageIndex = 1;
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
            <div class="stage-modal-title">WORLD 1 — SUNLIT CANYON</div>
            <div class="stage-modal-meta">
              <span data-role="total-stars">0 / 30 ★</span>
              <span data-role="total-coins">0 coins</span>
            </div>
          </div>
          <button type="button" class="hud-btn stage-close-btn" data-role="close-modal" aria-label="Close">✕</button>
        </div>
        <div class="stage-modal-actions">
          <button type="button" class="hud-next-btn" data-role="open-daily">📅 Daily #1</button>
          <button type="button" class="hud-retry-btn" data-role="open-codes">🔗 Track Codes</button>
        </div>
        <div class="unlock-bar">
          <div class="unlock-bar-label" data-role="unlock-label"></div>
          <div class="unlock-bar-track"><div class="unlock-bar-fill" data-role="unlock-fill"></div></div>
        </div>
        <div class="stage-grid" data-role="stage-grid"></div>
      </div>
    `;

    root.appendChild(this.overlay);
    this.starsEl = this.query('[data-role="total-stars"]');
    this.coinsEl = this.query('[data-role="total-coins"]');
    this.unlockLabelEl = this.query('[data-role="unlock-label"]');
    this.unlockFillEl = this.query('[data-role="unlock-fill"]');
    this.gridEl = this.query('[data-role="stage-grid"]');
    this.closeBtn = this.query<HTMLButtonElement>('[data-role="close-modal"]');
    this.dailyBtn = this.query<HTMLButtonElement>('[data-role="open-daily"]');
    this.codesBtn = this.query<HTMLButtonElement>('[data-role="open-codes"]');

    this.closeBtn.addEventListener('click', this.onCloseClick);
    this.overlay.addEventListener('click', this.onBackdropClick);
    this.gridEl.addEventListener('click', this.onGridClick);
    this.dailyBtn.addEventListener('click', this.onDailyClick);
    this.codesBtn.addEventListener('click', this.onCodesClick);
  }

  open(activeStageIndex: number): void {
    if (this.disposed) return;
    this.activeStageIndex = activeStageIndex;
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
    this.overlay.removeEventListener('click', this.onBackdropClick);
    this.gridEl.removeEventListener('click', this.onGridClick);
    this.dailyBtn.removeEventListener('click', this.onDailyClick);
    this.codesBtn.removeEventListener('click', this.onCodesClick);
    this.overlay.remove();
  }

  private render(): void {
    const data = this.saveManager.getData();
    this.dailyBtn.textContent = `📅 Daily #${getDailyChallengeNumber(getUtcDateKey())}`;
    const maxStars = WORLD1_STAGES.length * 3;
    this.starsEl.textContent = `${this.saveManager.getTotalStars()} / ${maxStars} ★`;
    this.coinsEl.textContent = `${data.coins} coins`;

    const vanUnlocked = data.unlockedVehicles.includes('fireworks_van');
    const cleared = Math.min(
      5,
      Object.values(data.stages).filter((rec) => rec.stars > 0).length,
    );
    this.unlockLabelEl.textContent = vanUnlocked
      ? 'Fireworks Van: Unlocked!'
      : `Stage 5 Unlock (Fireworks Van): ${cleared}/5`;
    this.unlockFillEl.style.width = `${vanUnlocked ? 100 : (cleared / 5) * 100}%`;

    this.gridEl.innerHTML = WORLD1_STAGES.map((stage) => {
      const unlocked = stage.index <= data.highestUnlockedStage;
      const active = stage.index === this.activeStageIndex;
      const rec = data.stages[stage.id];
      const stars = rec ? `${'★'.repeat(rec.stars)}${'☆'.repeat(3 - rec.stars)}` : '☆☆☆';
      const sub = !unlocked ? '🔒 Locked' : rec ? `${rec.bestTime.toFixed(2)}s` : 'Ready';
      const cls = ['stage-tile', active ? 'active' : '', !unlocked ? 'locked' : '']
        .filter(Boolean)
        .join(' ');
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

  private readonly onCloseClick = (): void => {
    this.bus.emit('STAGE_MENU_TOGGLED', {});
  };

  private readonly onBackdropClick = (event: MouseEvent): void => {
    if (event.target === this.overlay) {
      this.bus.emit('STAGE_MENU_TOGGLED', {});
    }
  };

  private readonly onCodesClick = (): void => {
    this.close();
    this.bus.emit('TRACK_MODAL_TOGGLED', { open: true });
  };

  private readonly onDailyClick = (): void => {
    const bundle = generateDailyTrack();
    this.close();
    this.bus.emit('CUSTOM_STAGE_SELECTED', {
      source: 'daily',
      stage: bundle.stage,
      code: bundle.code,
      dailyDateKey: bundle.dateKey,
    });
  };

  private readonly onGridClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const btn = target.closest<HTMLButtonElement>('button[data-stage]');
    if (!btn || btn.disabled) return;
    const stageIndex = Number(btn.dataset.stage);
    if (!Number.isFinite(stageIndex)) return;
    this.close();
    this.bus.emit('STAGE_SELECT_REQUESTED', { stageIndex });
  };

  private query<T extends HTMLElement>(selector: string): T {
    const el = this.overlay.querySelector<T>(selector);
    if (!el) throw new Error(`StageSelectModal missing element: ${selector}`);
    return el;
  }
}
