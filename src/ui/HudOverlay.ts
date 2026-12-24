import type { EventBus, RunResult } from '../core/EventBus';

function formatTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

/**
 * Lightweight HTML/CSS HUD overlay mounted into #hud-root.
 */
export class HudOverlay {
  private readonly bus: EventBus;
  private readonly root: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly heartsEl: HTMLElement;
  private readonly stageLabelEl: HTMLElement;
  private readonly progressFillEl: HTMLElement;
  private readonly ghostDotEl: HTMLElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly restartBtn: HTMLButtonElement;
  private readonly hintEl: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly modalEl: HTMLElement;
  private readonly modalTitleEl: HTMLElement;
  private readonly modalStarsEl: HTMLElement;
  private readonly modalStatsEl: HTMLElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly nextStageBtn: HTMLButtonElement;
  private readonly brakeBtn: HTMLButtonElement;
  private readonly gasBtn: HTMLButtonElement;

  private muted = false;
  private hasDriven = false;
  private ghostProgress = 0;
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;
  private readonly unsubs: Array<() => void> = [];

  constructor(bus: EventBus, root?: HTMLElement) {
    this.bus = bus;
    const targetRoot = root ?? document.getElementById('hud-root');
    if (!targetRoot) throw new Error('HudOverlay could not find #hud-root element');
    this.root = targetRoot;

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-pill hud-status">
          <span class="hud-timer" data-role="timer">00:00.00</span>
          <span class="hud-hearts" data-role="hearts" aria-label="Cargo remaining"></span>
        </div>
        <div class="hud-pill hud-stage">
          <button type="button" class="hud-stage-label" data-role="stage-label" title="Select Stage">W1-S1 • SUNLIT WARMUP ▾</button>
          <div class="hud-progress-track">
            <div class="hud-progress-fill" data-role="progress-fill"></div>
            <div class="hud-ghost-dot" data-role="ghost-dot" title="Ghost"></div>
          </div>
        </div>
        <div class="hud-actions">
          <button type="button" class="hud-btn" data-role="restart" title="Restart (R)">R</button>
          <button type="button" class="hud-btn" data-role="mute" aria-pressed="false" title="Toggle Audio">🔊</button>
        </div>
      </div>
      <div class="hud-center">
        <div class="hud-toast" data-role="toast" hidden></div>
        <div class="hud-hint" data-role="hint">HOLD GAS [D / →] TO DRIVE</div>
      </div>
      <div class="hud-modal" data-role="modal" hidden>
        <div class="hud-card" data-interactive="true">
          <div class="hud-card-title" data-role="modal-title"></div>
          <div class="hud-stars" data-role="modal-stars"></div>
          <div class="hud-card-stats" data-role="modal-stats"></div>
          <div class="hud-modal-actions">
            <button type="button" class="hud-retry-btn" data-role="retry">Retry (R)</button>
            <button type="button" class="hud-next-btn" data-role="next-stage" hidden>Next Stage →</button>
          </div>
        </div>
      </div>
      <div class="hud-pedals">
        <button type="button" class="pedal-btn pedal-brake" data-role="brake" data-interactive="true">BRAKE</button>
        <button type="button" class="pedal-btn pedal-gas" data-role="gas" data-interactive="true">GAS</button>
      </div>
    `;

    this.timerEl = this.query('[data-role="timer"]');
    this.heartsEl = this.query('[data-role="hearts"]');
    this.stageLabelEl = this.query('[data-role="stage-label"]');
    this.progressFillEl = this.query('[data-role="progress-fill"]');
    this.ghostDotEl = this.query('[data-role="ghost-dot"]');
    this.restartBtn = this.query<HTMLButtonElement>('[data-role="restart"]');
    this.muteBtn = this.query<HTMLButtonElement>('[data-role="mute"]');
    this.hintEl = this.query('[data-role="hint"]');
    this.toastEl = this.query('[data-role="toast"]');
    this.modalEl = this.query('[data-role="modal"]');
    this.modalTitleEl = this.query('[data-role="modal-title"]');
    this.modalStarsEl = this.query('[data-role="modal-stars"]');
    this.modalStatsEl = this.query('[data-role="modal-stats"]');
    this.retryBtn = this.query<HTMLButtonElement>('[data-role="retry"]');
    this.nextStageBtn = this.query<HTMLButtonElement>('[data-role="next-stage"]');
    this.brakeBtn = this.query<HTMLButtonElement>('[data-role="brake"]');
    this.gasBtn = this.query<HTMLButtonElement>('[data-role="gas"]');

    this.setCargoHearts(3, 3);
    this.updateProgress(0);
    this.restartBtn.addEventListener('click', this.onRestartClick);
    this.retryBtn.addEventListener('click', this.onRestartClick);
    this.nextStageBtn.addEventListener('click', this.onNextStageClick);
    this.muteBtn.addEventListener('click', this.onMuteClick);
    this.stageLabelEl.addEventListener('click', this.onStageLabelClick);

    this.unsubs.push(
      this.bus.on('INPUT_CHANGED', ({ gas, brake }) => {
        if (!this.hasDriven && (gas || brake)) {
          this.hasDriven = true;
          this.hintEl.hidden = true;
        }
      }),
      this.bus.on('CARGO_HIT', ({ remaining, total, reason }) => {
        this.setCargoHearts(remaining, total);
        this.showToast(reason === 'tilt' ? 'CARGO TILTED!' : 'CARGO HIT!');
      }),
      this.bus.on('TRAP_TRIGGERED', ({ label, trapType }) => {
        this.showToast(label ?? `${trapType.toUpperCase()}!`);
      }),
      this.bus.on('RUN_WIN', (result) => this.showEndModal(true, result)),
      this.bus.on('RUN_FAIL', (result) => this.showEndModal(false, result)),
      this.bus.on('RESTART_REQUESTED', () => {
        this.modalEl.hidden = true;
      }),
      this.bus.on('RUN_STARTED', () => {
        this.modalEl.hidden = true;
      }),
      this.bus.on('GHOST_UPDATE', ({ progress, active }) => {
        this.ghostProgress = active ? progress : 0;
        this.ghostDotEl.hidden = !active;
        this.ghostDotEl.style.left = `${(Math.max(0, Math.min(1, this.ghostProgress)) * 100).toFixed(1)}%`;
      }),
      this.bus.on('GAME_STATE_CHANGED', ({ next }) => {
        if (next === 'READY') {
          this.modalEl.hidden = true;
          this.ghostProgress = 0;
          this.updateTimer(0);
          this.updateProgress(0);
        }
      }),
    );
  }

  getPedalElements(): { brakeBtn: HTMLButtonElement; gasBtn: HTMLButtonElement } {
    return { brakeBtn: this.brakeBtn, gasBtn: this.gasBtn };
  }

  setStageInfo(stageIndex: number, stageName: string): void {
    this.stageLabelEl.textContent = `W1-S${stageIndex} • ${stageName.toUpperCase()} ▾`;
  }

  updateTimer(seconds: number): void {
    this.timerEl.textContent = formatTime(seconds);
  }

  updateProgress(progress: number, ghostProgress = this.ghostProgress): void {
    const pct = Math.max(0, Math.min(1, progress)) * 100;
    const ghostPct = Math.max(0, Math.min(1, ghostProgress)) * 100;
    this.progressFillEl.style.width = `${pct.toFixed(1)}%`;
    this.ghostDotEl.style.left = `${ghostPct.toFixed(1)}%`;
  }

  setCargoHearts(remaining: number, total: number): void {
    const safeTotal = Math.max(0, Math.floor(total));
    const safeRem = Math.max(0, Math.min(safeTotal, Math.floor(remaining)));
    this.heartsEl.textContent = `${'❤️'.repeat(safeRem)}${'🖤'.repeat(safeTotal - safeRem)}`;
  }

  showToast(text: string): void {
    if (this.toastTimeout !== null) clearTimeout(this.toastTimeout);
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    this.toastTimeout = setTimeout(() => {
      this.toastEl.hidden = true;
      this.toastTimeout = null;
    }, 1500);
  }

  dispose(): void {
    if (this.toastTimeout !== null) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
    this.restartBtn.removeEventListener('click', this.onRestartClick);
    this.retryBtn.removeEventListener('click', this.onRestartClick);
    this.nextStageBtn.removeEventListener('click', this.onNextStageClick);
    this.muteBtn.removeEventListener('click', this.onMuteClick);
    this.stageLabelEl.removeEventListener('click', this.onStageLabelClick);
    for (const unsub of this.unsubs) unsub();
    this.unsubs.length = 0;
    this.root.innerHTML = '';
  }

  private showEndModal(win: boolean, result: RunResult): void {
    this.modalTitleEl.textContent = win
      ? 'DELIVERY COMPLETE!'
      : result.reason === 'fell'
        ? 'FELL IN CANYON!'
        : 'CARGO SHATTERED!';
    this.modalStarsEl.innerHTML = Array.from({ length: 3 }, (_, i) =>
      i < result.stars
        ? '<span class="star earned">★</span>'
        : '<span class="star empty">☆</span>',
    ).join('');
    const baseStats = `Time: ${result.timeSeconds.toFixed(2)}s (Par ${result.parTimeSeconds.toFixed(2)}s) • Cargo: ${result.cargoRemaining}/${result.cargoTotal}`;
    const reward = win && result.coinsEarned !== undefined ? ` • +${result.coinsEarned} coins` : '';
    const unlock = win && result.unlockedVehicleName ? ` • Unlocked: ${result.unlockedVehicleName}!` : '';
    this.modalStatsEl.textContent = `${baseStats}${reward}${unlock}`;
    this.nextStageBtn.hidden = !(win && result.hasNextStage);
    this.modalEl.hidden = false;
  }

  private readonly onRestartClick = (): void => {
    this.bus.emit('RESTART_REQUESTED', { immediate: true });
  };

  private readonly onNextStageClick = (): void => {
    this.bus.emit('NEXT_STAGE_REQUESTED', {});
  };

  private readonly onStageLabelClick = (): void => {
    this.bus.emit('STAGE_MENU_TOGGLED', {});
  };

  private readonly onMuteClick = (): void => {
    this.muted = !this.muted;
    this.muteBtn.textContent = this.muted ? '🔇' : '🔊';
    this.muteBtn.setAttribute('aria-pressed', String(this.muted));
    this.bus.emit('AUDIO_MUTE_TOGGLED', { muted: this.muted });
  };

  private query<T extends HTMLElement>(selector: string): T {
    const el = this.root.querySelector<T>(selector);
    if (!el) throw new Error(`HudOverlay missing element: ${selector}`);
    return el;
  }
}
