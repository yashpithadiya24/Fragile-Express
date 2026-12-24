import type { EventBus } from '../core/EventBus';
import type { StageDefinition } from '../data/world1Stages';
import type { DailyProgressStore } from '../systems/DailyProgressStore';
import { formatDailyEmojiSummary, generateDailyTrack, getDailyChallengeNumber, getUtcDateKey } from '../systems/DailySeed';
import { decodeTrackCode, encodeTrackCode } from '../systems/TrackCodec';
import { stageDefinitionToTrackCode, trackCodeToStageDefinition } from '../systems/TrackStageAdapter';

/**
 * Modal for Daily Seeded Delivery, FE1- track export, and FE1- track import.
 */
export class TrackCodeModal {
  private readonly bus: EventBus;
  private readonly dailyStore: DailyProgressStore;
  private readonly overlay: HTMLDivElement;
  private readonly dailyMetaEl: HTMLElement;
  private readonly playDailyBtn: HTMLButtonElement;
  private readonly copyEmojiBtn: HTMLButtonElement;
  private readonly exportInput: HTMLInputElement;
  private readonly copyCodeBtn: HTMLButtonElement;
  private readonly importInput: HTMLTextAreaElement;
  private readonly loadTrackBtn: HTMLButtonElement;
  private readonly errorEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly timers: ReturnType<typeof setTimeout>[] = [];
  private activeSummary = '';
  private disposed = false;

  constructor(root: HTMLElement, bus: EventBus, dailyStore: DailyProgressStore) {
    this.bus = bus;
    this.dailyStore = dailyStore;

    this.overlay = document.createElement('div');
    this.overlay.className = 'stage-modal';
    this.overlay.hidden = true;
    this.overlay.setAttribute('data-interactive', 'true');
    this.overlay.innerHTML = `
      <div class="stage-modal-card track-modal-card" data-interactive="true">
        <div class="stage-modal-header">
          <div class="stage-modal-title">DAILY &amp; TRACK CODES (FE1-)</div>
          <button type="button" class="hud-btn stage-close-btn" data-role="close-track" aria-label="Close">✕</button>
        </div>
        <div class="track-section">
          <div class="track-section-title">Daily Seeded Delivery</div>
          <div class="track-daily-meta" data-role="daily-meta"></div>
          <div class="track-btn-row">
            <button type="button" class="hud-next-btn" data-role="play-daily">Play Daily</button>
            <button type="button" class="hud-retry-btn" data-role="copy-emoji">Copy Emoji Summary</button>
          </div>
        </div>
        <div class="track-section">
          <div class="track-section-title">Export Current Track (FE1-)</div>
          <div class="track-export-row">
            <input type="text" readonly class="track-input" data-role="export-code" aria-label="Current Track Code" />
            <button type="button" class="hud-retry-btn" data-role="copy-code">Copy Code</button>
          </div>
        </div>
        <div class="track-section">
          <div class="track-section-title">Import FE1- Track Code</div>
          <textarea rows="2" class="track-textarea" data-role="import-code" placeholder="Paste FE1-... code here"></textarea>
          <div class="track-error" data-role="import-error" hidden></div>
          <div class="track-btn-row">
            <button type="button" class="hud-next-btn" data-role="load-track">Load Track</button>
          </div>
        </div>
      </div>
    `;

    root.appendChild(this.overlay);
    this.dailyMetaEl = this.query('[data-role="daily-meta"]');
    this.playDailyBtn = this.query<HTMLButtonElement>('[data-role="play-daily"]');
    this.copyEmojiBtn = this.query<HTMLButtonElement>('[data-role="copy-emoji"]');
    this.exportInput = this.query<HTMLInputElement>('[data-role="export-code"]');
    this.copyCodeBtn = this.query<HTMLButtonElement>('[data-role="copy-code"]');
    this.importInput = this.query<HTMLTextAreaElement>('[data-role="import-code"]');
    this.loadTrackBtn = this.query<HTMLButtonElement>('[data-role="load-track"]');
    this.errorEl = this.query('[data-role="import-error"]');
    this.closeBtn = this.query<HTMLButtonElement>('[data-role="close-track"]');

    this.closeBtn.addEventListener('click', this.onClose);
    this.overlay.addEventListener('click', this.onBackdrop);
    this.playDailyBtn.addEventListener('click', this.onPlayDaily);
    this.copyEmojiBtn.addEventListener('click', this.onCopyEmoji);
    this.copyCodeBtn.addEventListener('click', this.onCopyCode);
    this.loadTrackBtn.addEventListener('click', this.onLoadTrack);
    if (typeof window !== 'undefined') window.addEventListener('keydown', this.onKeyDown);
  }

  open(currentStage: StageDefinition, activeCode?: string, lastDailySummary?: string | null): void {
    if (this.disposed) return;
    const dateKey = getUtcDateKey();
    const challengeNum = getDailyChallengeNumber(dateKey);
    const status = this.dailyStore.getStatus(dateKey);
    const attemptTxt = status.isPracticeMode ? 'Practice Mode' : `Ranked: ${status.attemptsRemaining}/3 left`;
    const bestTxt = status.bestTime !== null ? ` • Best: ${status.bestTime.toFixed(2)}s (${status.bestStars}★)` : '';
    const streakTxt = status.streak > 0 ? ` • 🔥 Streak ${status.streak}` : '';
    this.dailyMetaEl.textContent = `Daily #${challengeNum} (${dateKey}) • ${attemptTxt}${bestTxt}${streakTxt}`;

    this.activeSummary =
      lastDailySummary ??
      formatDailyEmojiSummary({
        challengeNumber: challengeNum,
        timeSec: status.bestTime ?? 0,
        cargoRemaining: status.bestCargo,
        maxCargo: 3,
        stars: status.bestStars,
        attemptNumber: Math.max(1, status.attemptsUsed),
        ranked: !status.isPracticeMode || status.bestTime !== null,
        streak: status.streak,
      });

    try {
      this.exportInput.value = activeCode || encodeTrackCode(stageDefinitionToTrackCode(currentStage));
    } catch {
      this.exportInput.value = '';
    }
    this.errorEl.hidden = true;
    this.errorEl.textContent = '';
    this.overlay.hidden = false;
  }

  close(): void {
    if (!this.disposed) this.overlay.hidden = true;
  }

  isOpen(): boolean {
    return !this.disposed && !this.overlay.hidden;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const id of this.timers) clearTimeout(id);
    this.timers.length = 0;
    this.closeBtn.removeEventListener('click', this.onClose);
    this.overlay.removeEventListener('click', this.onBackdrop);
    this.playDailyBtn.removeEventListener('click', this.onPlayDaily);
    this.copyEmojiBtn.removeEventListener('click', this.onCopyEmoji);
    this.copyCodeBtn.removeEventListener('click', this.onCopyCode);
    this.loadTrackBtn.removeEventListener('click', this.onLoadTrack);
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this.onKeyDown);
    this.overlay.remove();
  }

  private copyText(text: string, btn: HTMLButtonElement, idleLabel: string): void {
    try {
      void navigator.clipboard?.writeText(text)?.catch(() => {});
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
    btn.textContent = 'Copied!';
    this.timers.push(setTimeout(() => { if (!this.disposed) btn.textContent = idleLabel; }, 1200));
  }

  private readonly onClose = (): void => {
    this.close();
    this.bus.emit('TRACK_MODAL_TOGGLED', { open: false });
  };

  private readonly onBackdrop = (e: MouseEvent): void => {
    if (e.target === this.overlay) this.onClose();
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.isOpen()) this.onClose();
  };

  private readonly onPlayDaily = (): void => {
    const bundle = generateDailyTrack();
    this.close();
    this.bus.emit('CUSTOM_STAGE_SELECTED', {
      source: 'daily',
      stage: bundle.stage,
      code: bundle.code,
      dailyDateKey: bundle.dateKey,
    });
  };

  private readonly onCopyEmoji = (): void => {
    this.copyText(this.activeSummary, this.copyEmojiBtn, 'Copy Emoji Summary');
  };

  private readonly onCopyCode = (): void => {
    this.copyText(this.exportInput.value, this.copyCodeBtn, 'Copy Code');
  };

  private readonly onLoadTrack = (): void => {
    const raw = this.importInput.value;
    const res = decodeTrackCode(raw);
    if (!res.ok) {
      this.errorEl.textContent = res.error;
      this.errorEl.hidden = false;
      return;
    }
    this.errorEl.hidden = true;
    this.errorEl.textContent = '';
    const stage = trackCodeToStageDefinition(res.track, `custom-${Date.now()}`);
    this.close();
    this.bus.emit('CUSTOM_STAGE_SELECTED', { source: 'code', stage, code: raw.trim() });
  };

  private query<T extends HTMLElement>(selector: string): T {
    const el = this.overlay.querySelector<T>(selector);
    if (!el) throw new Error(`TrackCodeModal missing element: ${selector}`);
    return el;
  }
}
