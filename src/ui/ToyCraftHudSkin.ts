const BODY_CLASS = 'fe-toycraft-hud';
const TAG_ATTR = 'data-fe-toycraft';

const STOPWATCH_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
  <rect x="9" y="2" width="6" height="2.5" rx="1" fill="#FACC15"/>
  <circle cx="12" cy="13.5" r="8" fill="#1E293B" stroke="#FACC15" stroke-width="2.2"/>
  <path d="M12 9v4.8l3.2 1.8" fill="none" stroke="#F8FAFC" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const FLAG_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
  <rect x="3" y="3" width="2.4" height="18" rx="1" fill="#F8FAFC"/>
  <rect x="6" y="4" width="14" height="10" rx="1.5" fill="#111827" stroke="#FACC15" stroke-width="1.2"/>
  <rect x="6.8" y="4.8" width="3.1" height="4.2" fill="#F8FAFC"/>
  <rect x="13" y="4.8" width="3.1" height="4.2" fill="#F8FAFC"/>
  <rect x="9.9" y="9" width="3.1" height="4.2" fill="#F8FAFC"/>
  <rect x="16.1" y="9" width="3.1" height="4.2" fill="#F8FAFC"/>
</svg>`;

const BRAKE_PEDAL_SVG = `<svg viewBox="0 0 68 28" width="54" height="22" aria-hidden="true">
  <rect x="2" y="2" width="64" height="24" rx="6" fill="#CBD5E1" stroke="#475569" stroke-width="2"/>
  <rect x="6" y="5" width="56" height="4" rx="2" fill="#F8FAFC" opacity="0.65"/>
  <rect x="8" y="10" width="52" height="3.2" rx="1.5" fill="#334155"/>
  <rect x="8" y="16" width="52" height="3.2" rx="1.5" fill="#334155"/>
  <rect x="8" y="21.5" width="52" height="2.4" rx="1.2" fill="#475569"/>
  <circle cx="9" cy="6" r="1.5" fill="#64748B"/>
  <circle cx="59" cy="6" r="1.5" fill="#64748B"/>
</svg>`;

const GAS_PEDAL_SVG = `<svg viewBox="0 0 40 44" width="32" height="34" aria-hidden="true">
  <path d="M9 3h22a5 5 0 0 1 5 5v29a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a5 5 0 0 1 5-5z" fill="#CBD5E1" stroke="#475569" stroke-width="2"/>
  <rect x="8" y="6" width="24" height="3.5" rx="1.5" fill="#FEF08A" opacity="0.8"/>
  <rect x="10" y="12" width="20" height="3.2" rx="1.5" fill="#334155"/>
  <rect x="10" y="18.5" width="20" height="3.2" rx="1.5" fill="#334155"/>
  <rect x="10" y="25" width="20" height="3.2" rx="1.5" fill="#334155"/>
  <rect x="10" y="31.5" width="20" height="3.2" rx="1.5" fill="#334155"/>
</svg>`;

/**
 * Non-invasive Toy-Craft DOM enhancer adding inline SVG pedal plates, stopwatch, and finish flag.
 */
export class ToyCraftHudSkin {
  private readonly root?: HTMLElement;
  private applied = false;

  constructor(root?: HTMLElement) {
    this.root = root;
  }

  apply(): void {
    if (typeof document === 'undefined') return;
    document.body?.classList?.add(BODY_CLASS);
    const scope: ParentNode = this.root ?? document;

    const status = scope.querySelector<HTMLElement>('.hud-status');
    const timer = status?.querySelector<HTMLElement>('[data-role="timer"]');
    if (status && timer && !status.querySelector(`[${TAG_ATTR}="stopwatch"]`)) {
      const icon = document.createElement('span');
      icon.className = 'fe-stopwatch-svg';
      icon.setAttribute(TAG_ATTR, 'stopwatch');
      icon.setAttribute('aria-hidden', 'true');
      icon.innerHTML = STOPWATCH_SVG;
      status.insertBefore(icon, timer);
    }

    const track = scope.querySelector<HTMLElement>('.hud-progress-track');
    if (track && !track.querySelector(`[${TAG_ATTR}="finish-flag"]`)) {
      const flag = document.createElement('span');
      flag.className = 'fe-finish-flag';
      flag.setAttribute(TAG_ATTR, 'finish-flag');
      flag.setAttribute('aria-hidden', 'true');
      flag.innerHTML = FLAG_SVG;
      track.appendChild(flag);
    }

    this.injectPedalIcon(scope, '[data-role="brake"]', 'brake-svg', BRAKE_PEDAL_SVG);
    this.injectPedalIcon(scope, '[data-role="gas"]', 'gas-svg', GAS_PEDAL_SVG);
    this.applied = true;
  }

  isApplied(): boolean {
    return this.applied;
  }

  dispose(): void {
    if (typeof document === 'undefined') return;
    this.applied = false;
    document.body?.classList?.remove(BODY_CLASS);
    const scope: ParentNode = this.root ?? document;
    scope.querySelectorAll(`[${TAG_ATTR}]`).forEach((el) => el.remove());
  }

  private injectPedalIcon(scope: ParentNode, selector: string, tag: string, svg: string): void {
    const btn = scope.querySelector<HTMLElement>(selector);
    if (!btn || btn.querySelector(`[${TAG_ATTR}="${tag}"]`)) return;
    const span = document.createElement('span');
    span.className = 'fe-pedal-svg';
    span.setAttribute(TAG_ATTR, tag);
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = svg;
    btn.insertBefore(span, btn.firstChild);
  }
}
