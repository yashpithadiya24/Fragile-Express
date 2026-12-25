import type { EventBus } from '../core/EventBus';
import type { SettingsKey, SettingsStore } from '../systems/SettingsStore';

const MODAL_CSS = `
.fe-settings-overlay{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(15,23,42,0.72);pointer-events:auto;}
.fe-settings-overlay[hidden]{display:none;}
.fe-settings-card{width:min(460px,95vw);max-height:90vh;overflow-y:auto;background:rgba(24,33,52,0.94);color:#F8FAFC;border:2px solid #FACC15;border-radius:18px;padding:18px;box-shadow:0 20px 44px rgba(0,0,0,0.55);font-family:system-ui,-apple-system,sans-serif;}
.fe-settings-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;}
.fe-settings-title{margin:0;font-size:1.15rem;font-weight:900;letter-spacing:0.05em;color:#FACC15;}
.fe-settings-list{display:flex;flex-direction:column;gap:10px;margin-bottom:16px;}
.fe-setting-row{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:52px;padding:10px 12px;border-radius:12px;background:rgba(15,23,42,0.88);border:1px solid rgba(248,250,252,0.3);cursor:pointer;}
.fe-setting-row.is-disabled{opacity:0.78;cursor:not-allowed;}
.fe-setting-copy{display:flex;flex-direction:column;gap:2px;text-align:left;}
.fe-setting-label{font-size:0.95rem;font-weight:800;color:#F8FAFC;}
.fe-setting-desc{font-size:0.8rem;color:#E2E8F0;}
.fe-setting-check{width:24px;height:24px;min-width:24px;min-height:24px;accent-color:#FACC15;cursor:inherit;}
.fe-settings-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;}
.fe-settings-btn{appearance:none;min-width:44px;min-height:44px;padding:10px 16px;border-radius:12px;font-weight:800;font-size:0.92rem;cursor:pointer;border:2px solid #CBD5E1;background:#0F172A;color:#F8FAFC;}
.fe-settings-btn.fe-btn-reset{border-color:#FACC15;color:#FACC15;}
.fe-settings-btn.fe-btn-primary{background:#FACC15;color:#0F172A;border-color:#FACC15;}
.fe-settings-card :is(button,input):focus-visible{outline:3px solid #FACC15;outline-offset:2px;}
`;

const SETTINGS_ROWS: ReadonlyArray<{ key: SettingsKey; label: string; desc: string }> = [
  { key: 'reducedShake', label: 'Reduced Camera Shake', desc: 'Limits trauma shake amplitude to 20%' },
  { key: 'highContrastTells', label: 'High-Contrast Trap Tells', desc: 'Boosts emissive visibility on stage hazards' },
  { key: 'audioMuted', label: 'Mute Audio', desc: 'Silences engine, SFX, and feedback chimes' },
  { key: 'hidePedalsOnKeyboard', label: 'Hide Pedals on Keyboard', desc: 'Hides on-screen Gas/Brake buttons on desktop' },
  { key: 'mirrorMode', label: 'Mirror Mode', desc: 'Locked — Earn 180/180 ★' },
];

/**
 * WCAG AAA accessibility & preferences modal backed by SettingsStore.
 */
export class SettingsModal {
  private readonly store: SettingsStore;
  private readonly bus?: EventBus;
  private readonly overlay: HTMLDivElement;
  private readonly listEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly doneBtn: HTMLButtonElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly mirrorNoteEl: HTMLElement;
  private readonly mirrorRowEl: HTMLElement;
  private readonly inputs = new Map<SettingsKey, HTMLInputElement>();
  private readonly unsubSettings?: () => void;
  private mirrorUnlocked = false;
  private disposed = false;

  constructor(store: SettingsStore, bus?: EventBus, mountParent?: HTMLElement) {
    this.store = store;
    this.bus = bus;

    const doc = mountParent?.ownerDocument ?? document;
    const targetRoot = mountParent ?? doc.getElementById('hud-root') ?? doc.body;

    this.overlay = doc.createElement('div');
    this.overlay.className = 'fe-settings-overlay';
    this.overlay.hidden = true;
    this.overlay.setAttribute('data-interactive', 'true');

    const rowsHtml = SETTINGS_ROWS.map((row) => `
      <label class="fe-setting-row" data-row="${row.key}">
        <span class="fe-setting-copy">
          <span class="fe-setting-label">${row.label}</span>
          <span class="fe-setting-desc" data-note="${row.key}">${row.desc}</span>
        </span>
        <input type="checkbox" class="fe-setting-check" data-setting="${row.key}" />
      </label>
    `).join('');

    this.overlay.innerHTML = `
      <style>${MODAL_CSS}</style>
      <div class="fe-settings-card" role="dialog" aria-modal="true" aria-labelledby="fe-settings-title" data-interactive="true">
        <div class="fe-settings-header">
          <h2 id="fe-settings-title" class="fe-settings-title">SETTINGS &amp; ACCESSIBILITY</h2>
          <button type="button" class="fe-settings-btn" data-role="settings-close" aria-label="Close">✕</button>
        </div>
        <div class="fe-settings-list" data-role="settings-list">${rowsHtml}</div>
        <div class="fe-settings-actions">
          <button type="button" class="fe-settings-btn fe-btn-reset" data-role="settings-reset">Reset to Defaults</button>
          <button type="button" class="fe-settings-btn fe-btn-primary" data-role="settings-done">Close</button>
        </div>
      </div>
    `;
    targetRoot.appendChild(this.overlay);

    this.listEl = this.query('[data-role="settings-list"]');
    this.closeBtn = this.query<HTMLButtonElement>('[data-role="settings-close"]');
    this.doneBtn = this.query<HTMLButtonElement>('[data-role="settings-done"]');
    this.resetBtn = this.query<HTMLButtonElement>('[data-role="settings-reset"]');
    this.mirrorNoteEl = this.query('[data-note="mirrorMode"]');
    this.mirrorRowEl = this.query('[data-row="mirrorMode"]');
    for (const row of SETTINGS_ROWS) {
      this.inputs.set(row.key, this.query<HTMLInputElement>(`[data-setting="${row.key}"]`));
    }

    this.closeBtn.addEventListener('click', this.onCloseClick);
    this.doneBtn.addEventListener('click', this.onCloseClick);
    this.resetBtn.addEventListener('click', this.onResetClick);
    this.overlay.addEventListener('click', this.onBackdropClick);
    this.listEl.addEventListener('change', this.onToggleChange);
    if (typeof window !== 'undefined') window.addEventListener('keydown', this.onKeyDown);
    this.unsubSettings = this.bus?.on('SETTINGS_CHANGED', () => {
      if (!this.disposed) this.syncFromStore();
    });

    this.syncFromStore();
  }

  setMirrorUnlocked(unlocked: boolean): void {
    if (this.disposed) return;
    this.mirrorUnlocked = Boolean(unlocked);
    this.syncFromStore();
  }

  open(): void {
    if (this.disposed) return;
    this.syncFromStore();
    if (!this.overlay.hidden) return;
    this.overlay.hidden = false;
    this.bus?.emit('SETTINGS_MODAL_TOGGLED', { open: true });
  }

  close(): void {
    if (this.disposed || this.overlay.hidden) return;
    this.overlay.hidden = true;
    this.bus?.emit('SETTINGS_MODAL_TOGGLED', { open: false });
  }

  isOpen(): boolean {
    return !this.disposed && !this.overlay.hidden;
  }

  syncFromStore(): void {
    if (this.disposed) return;
    const settings = this.store.getAll();
    for (const [key, input] of this.inputs) {
      if (key === 'mirrorMode') {
        input.disabled = !this.mirrorUnlocked;
        input.checked = this.mirrorUnlocked && settings.mirrorMode;
      } else {
        input.checked = settings[key];
      }
    }
    this.mirrorRowEl.classList.toggle('is-disabled', !this.mirrorUnlocked);
    this.mirrorNoteEl.textContent = this.mirrorUnlocked
      ? 'Play stages mirrored right-to-left'
      : 'Locked — Earn 180/180 ★';
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubSettings?.();
    this.closeBtn.removeEventListener('click', this.onCloseClick);
    this.doneBtn.removeEventListener('click', this.onCloseClick);
    this.resetBtn.removeEventListener('click', this.onResetClick);
    this.overlay.removeEventListener('click', this.onBackdropClick);
    this.listEl.removeEventListener('change', this.onToggleChange);
    if (typeof window !== 'undefined') window.removeEventListener('keydown', this.onKeyDown);
    this.overlay.remove();
  }

  private readonly onCloseClick = (): void => { this.close(); };
  private readonly onBackdropClick = (e: MouseEvent): void => {
    if (e.target === this.overlay) this.close();
  };
  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.isOpen()) this.close();
  };
  private readonly onResetClick = (): void => {
    this.store.resetDefaults();
    this.syncFromStore();
  };

  private readonly onToggleChange = (e: Event): void => {
    const target = e.target as HTMLInputElement | null;
    const key = target?.dataset?.setting as SettingsKey | undefined;
    if (!target || !key) return;

    if (key === 'reducedShake') this.store.setReducedShake(target.checked);
    else if (key === 'highContrastTells') this.store.setHighContrastTells(target.checked);
    else if (key === 'audioMuted') this.store.setAudioMuted(target.checked);
    else if (key === 'hidePedalsOnKeyboard') this.store.setHidePedalsOnKeyboard(target.checked);
    else if (key === 'mirrorMode') {
      this.store.setMirrorMode(target.checked, this.mirrorUnlocked);
      this.syncFromStore();
    }
  };

  private query<T extends HTMLElement>(selector: string): T {
    const el = this.overlay.querySelector<T>(selector);
    if (!el) throw new Error(`SettingsModal missing element: ${selector}`);
    return el;
  }
}
