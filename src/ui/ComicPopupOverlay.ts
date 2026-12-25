export type ComicPopupVariant = 'boing' | 'crash' | 'close_call' | 'boost';

interface ActivePopup {
  el: HTMLElement;
  timer: ReturnType<typeof setTimeout>;
}

const VARIANT_COLORS: Record<ComicPopupVariant, string> = {
  boing: '#FACC15',
  crash: '#EF4444',
  close_call: '#22D3EE',
  boost: '#4ADE80',
};

const POPUP_DURATION_MS = 850;
const MAX_ACTIVE_POPUPS = 3;

/**
 * Lightweight comic-style arcade callout overlay ("BOING!!", "CRASH!", "CLOSE CALL!").
 */
export class ComicPopupOverlay {
  private readonly layer: HTMLDivElement | null = null;
  private readonly active: ActivePopup[] = [];
  private reducedMotion = false;
  private disposed = false;

  constructor(mountParent?: HTMLElement) {
    const doc = mountParent?.ownerDocument ?? (typeof document !== 'undefined' ? document : null);
    if (!doc) return;

    const root = mountParent ?? doc.getElementById('hud-root') ?? doc.body;
    if (!root) return;

    const layer = doc.createElement('div');
    layer.className = 'fe-comic-layer';
    layer.setAttribute('aria-hidden', 'true');
    root.appendChild(layer);
    this.layer = layer;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = Boolean(reduced);
    if (!this.disposed && this.layer?.classList) {
      if (this.reducedMotion) this.layer.classList.add('fe-reduced-motion');
      else this.layer.classList.remove('fe-reduced-motion');
    }
  }

  show(text: string, variant: ComicPopupVariant): void {
    if (this.disposed || !this.layer || !text) return;

    while (this.active.length >= MAX_ACTIVE_POPUPS) {
      const oldest = this.active.shift();
      if (oldest) {
        clearTimeout(oldest.timer);
        oldest.el.remove();
      }
    }

    const doc = this.layer.ownerDocument;
    const item = doc.createElement('div');
    item.className = `fe-comic-pop fe-comic-${variant}`;
    item.style.color = VARIANT_COLORS[variant];
    item.textContent = text;
    this.layer.appendChild(item);

    const entry: ActivePopup = {
      el: item,
      timer: setTimeout(() => {
        const idx = this.active.indexOf(entry);
        if (idx >= 0) this.active.splice(idx, 1);
        item.remove();
      }, POPUP_DURATION_MS),
    };
    this.active.push(entry);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    while (this.active.length > 0) {
      const entry = this.active.pop();
      if (entry) {
        clearTimeout(entry.timer);
        entry.el.remove();
      }
    }
    this.layer?.remove();
  }
}
