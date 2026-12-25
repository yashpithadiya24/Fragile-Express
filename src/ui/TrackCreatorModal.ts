import type { EventBus } from '../core/EventBus';
import type { StageDefinition } from '../data/world1Stages';
import { TRACK_BIOMES, type TrackBiome } from '../systems/TrackCodec';
import { MAX_CREATOR_BUMPS, MAX_CREATOR_PIECES, type CreatorPieceKind, type CreatorPresetId, type TrackCreatorModel } from '../systems/TrackCreatorModel';

export interface TrackCreatorCallbacks { onPlaytest?: (stage: StageDefinition, code: string) => void; }

const PIECE_META: Record<CreatorPieceKind, { label: string; color: string }> = {
  bump: { label: 'Bump', color: '#F59E0B' }, bridge: { label: 'Bridge', color: '#B45309' },
  spring: { label: 'Spring', color: '#FACC15' }, wind: { label: 'Wind', color: '#22D3EE' },
  seesaw: { label: 'Seesaw', color: '#FB923C' }, conveyor: { label: 'Conveyor', color: '#A78BFA' },
  ice: { label: 'Ice', color: '#38BDF8' },
};

const CREATOR_CSS =
  '.fe-tc-overlay{position:fixed;inset:0;z-index:32;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(15,23,42,0.78);pointer-events:auto;}.fe-tc-overlay[hidden]{display:none;}' +
  '.fe-tc-card{width:min(760px,96vw);max-height:92vh;overflow-y:auto;background:rgba(24,33,52,0.94);color:#F8FAFC;border:2px solid #FACC15;border-radius:18px;padding:16px;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 20px 44px rgba(0,0,0,0.55);}' +
  '.fe-tc-hdr{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;}.fe-tc-title{margin:0;font-size:1.1rem;font-weight:900;color:#FACC15;letter-spacing:0.05em;}.fe-tc-badge{padding:6px 10px;border-radius:999px;background:#0F172A;border:1px solid #38BDF8;color:#E0F2FE;font-size:0.82rem;font-weight:800;}' +
  '.fe-tc-meta{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:12px;}@media (max-width:640px){.fe-tc-meta{grid-template-columns:repeat(2,minmax(0,1fr));}}.fe-tc-field{display:flex;flex-direction:column;gap:4px;font-size:0.78rem;font-weight:700;color:#E2E8F0;}.fe-tc-input{min-height:40px;padding:6px 10px;border-radius:10px;border:1px solid rgba(248,250,252,0.35);background:#0F172A;color:#F8FAFC;font-size:0.88rem;}' +
  '.fe-tc-row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;}.fe-tc-btn{appearance:none;min-height:40px;min-width:40px;padding:8px 11px;border-radius:10px;border:1px solid rgba(248,250,252,0.35);background:#0F172A;color:#F8FAFC;font-size:0.82rem;font-weight:800;cursor:pointer;}.fe-tc-btn:disabled{opacity:0.45;cursor:not-allowed;}.fe-tc-btn.primary{background:#FACC15;color:#0F172A;border-color:#FACC15;}.fe-tc-btn.secondary{border-color:#38BDF8;color:#E0F2FE;}' +
  '.fe-tc-lane-wrap{background:#0F172A;border:1px solid rgba(248,250,252,0.28);border-radius:12px;padding:10px;margin-bottom:12px;}.fe-tc-markers{display:flex;justify-content:space-between;font-size:0.74rem;font-weight:800;color:#E2E8F0;margin-bottom:6px;}.fe-tc-lane{position:relative;height:88px;border-radius:10px;background:linear-gradient(180deg,rgba(30,41,59,0.9),rgba(15,23,42,0.98));border:1px dashed rgba(250,204,21,0.45);touch-action:none;overflow:hidden;}' +
  '.fe-tc-chip{position:absolute;top:50%;transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:4px;min-height:40px;padding:4px 7px;border-radius:8px;background:#1E293B;color:#F8FAFC;border:2px solid #FACC15;font-size:0.74rem;font-weight:800;cursor:grab;user-select:none;white-space:nowrap;}.fe-tc-del{appearance:none;border:none;background:rgba(248,250,252,0.16);color:#F8FAFC;border-radius:6px;min-width:26px;min-height:28px;font-weight:900;cursor:pointer;}.fe-tc-ftr{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}.fe-tc-code{flex:1;min-width:180px;font-family:ui-monospace,monospace;}';

/** Lightweight zero-WebGL interactive 40-piece Track Creator modal. */
export class TrackCreatorModal {
  private readonly model: TrackCreatorModel;
  private readonly callbacks: TrackCreatorCallbacks;
  private readonly bus?: EventBus;
  private readonly overlay: HTMLDivElement;
  private readonly card: HTMLElement;
  private readonly nameInput: HTMLInputElement;
  private readonly biomeSelect: HTMLSelectElement;
  private readonly lengthInput: HTMLInputElement;
  private readonly parInput: HTMLInputElement;
  private readonly laneEl: HTMLElement;
  private readonly codeInput: HTMLInputElement;
  private readonly copyBtn: HTMLButtonElement;
  private readonly addBtns = new Map<CreatorPieceKind, HTMLButtonElement>();
  private readonly unsubs: Array<() => void> = [];
  private dragId: string | null = null;
  private dragChip: HTMLElement | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(model: TrackCreatorModel, callbacks: TrackCreatorCallbacks = {}, bus?: EventBus, mountParent?: HTMLElement) {
    this.model = model;
    this.callbacks = callbacks;
    this.bus = bus;
    const doc = mountParent?.ownerDocument ?? document;
    const root = mountParent ?? doc.getElementById('hud-root') ?? doc.body;

    this.overlay = doc.createElement('div');
    this.overlay.className = 'fe-tc-overlay';
    this.overlay.hidden = true;
    this.overlay.setAttribute('data-interactive', 'true');

    const biomeOpts = TRACK_BIOMES.map((b) => `<option value="${b}">${b[0].toUpperCase()}${b.slice(1)}</option>`).join('');
    const paletteHtml = (Object.keys(PIECE_META) as CreatorPieceKind[])
      .map((k) => `<button type="button" class="fe-tc-btn" data-add="${k}">+ ${PIECE_META[k].label}</button>`).join('');

    const presetHtml = (['starter', 'stunt', 'troll'] as CreatorPresetId[])
      .map((p) => `<button type="button" class="fe-tc-btn secondary" data-preset="${p}">${p[0].toUpperCase()}${p.slice(1)}</button>`).join('');

    this.overlay.innerHTML = `<style>${CREATOR_CSS}</style>
      <div class="fe-tc-card" role="dialog" aria-modal="true" aria-labelledby="fe-tc-title" data-interactive="true">
        <div class="fe-tc-hdr"><h2 id="fe-tc-title" class="fe-tc-title">TRACK CREATOR</h2><span class="fe-tc-badge" data-role="tc-count">0 / 40</span><button type="button" class="fe-tc-btn" data-role="tc-close" aria-label="Close">✕</button></div>
        <div class="fe-tc-meta">
          <label class="fe-tc-field">Name<input type="text" maxlength="24" class="fe-tc-input" data-role="tc-name" /></label>
          <label class="fe-tc-field">Biome<select class="fe-tc-input" data-role="tc-biome">${biomeOpts}</select></label>
          <label class="fe-tc-field">Length (<span data-role="tc-len-val">2400</span>)<input type="range" min="1600" max="5000" step="100" class="fe-tc-input" data-role="tc-length" /></label>
          <label class="fe-tc-field">Par (s)<input type="number" min="5" max="90" step="1" class="fe-tc-input" data-role="tc-par" /></label>
        </div>
        <div class="fe-tc-row">${paletteHtml}</div>
        <div class="fe-tc-row">${presetHtml}<button type="button" class="fe-tc-btn" data-role="tc-clear">Clear</button></div>
        <div class="fe-tc-lane-wrap"><div class="fe-tc-markers"><span>START (0m)</span><span data-role="tc-finish">FINISH (96m)</span></div><div class="fe-tc-lane" data-role="tc-lane"></div></div>
        <div class="fe-tc-ftr"><input type="text" readonly class="fe-tc-input fe-tc-code" data-role="tc-code" aria-label="Track Code" /><button type="button" class="fe-tc-btn secondary" data-role="tc-copy">Copy Code</button><button type="button" class="fe-tc-btn primary" data-role="tc-playtest">Playtest Track ▶</button></div>
      </div>`;
    root.appendChild(this.overlay);

    this.card = this.q('.fe-tc-card');
    this.nameInput = this.q('[data-role="tc-name"]');
    this.biomeSelect = this.q('[data-role="tc-biome"]');
    this.lengthInput = this.q('[data-role="tc-length"]');
    this.parInput = this.q('[data-role="tc-par"]');
    this.laneEl = this.q('[data-role="tc-lane"]');
    this.codeInput = this.q('[data-role="tc-code"]');
    this.copyBtn = this.q('[data-role="tc-copy"]');
    for (const k of Object.keys(PIECE_META) as CreatorPieceKind[]) this.addBtns.set(k, this.q(`[data-add="${k}"]`));

    this.bind(this.overlay, 'click', (e) => { if (e.target === this.overlay) this.close(); });
    this.bind(this.card, 'click', this.onCardClick);
    this.bind(this.nameInput, 'input', () => { this.model.setName(this.nameInput.value); this.codeInput.value = this.model.exportCode(); });
    this.bind(this.biomeSelect, 'change', () => { this.model.setBiome(this.biomeSelect.value as TrackBiome); this.codeInput.value = this.model.exportCode(); });
    this.bind(this.lengthInput, 'input', () => { this.model.setLength(Number(this.lengthInput.value)); this.refresh(); });
    this.bind(this.parInput, 'input', () => { this.model.setParTime(Number(this.parInput.value)); this.codeInput.value = this.model.exportCode(); });
    this.bind(this.laneEl, 'pointerdown', this.onLanePointerDown as EventListener);
    if (typeof window !== 'undefined') {
      this.bind(window, 'pointermove', this.onPointerMove as EventListener);
      this.bind(window, 'pointerup', this.onPointerUp);
      this.bind(window, 'pointercancel', this.onPointerUp);
      this.bind(window, 'keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape' && this.isOpen()) this.close(); });
    }
    this.refresh();
  }

  open(): void {
    if (this.disposed) return;
    this.refresh();
    if (!this.overlay.hidden) return;
    this.overlay.hidden = false;
    this.bus?.emit('TRACK_CREATOR_TOGGLED', { open: true });
  }

  close(): void {
    if (this.disposed || this.overlay.hidden) return;
    this.dragId = null;
    this.dragChip = null;
    this.overlay.hidden = true;
    this.bus?.emit('TRACK_CREATOR_TOGGLED', { open: false });
  }

  isOpen(): boolean { return !this.disposed && !this.overlay.hidden; }

  refresh(): void {
    if (this.disposed) return;
    const stats = this.model.getStats();
    const len = this.model.getLength();
    this.q('[data-role="tc-count"]').textContent = `${stats.totalPieces} / ${MAX_CREATOR_PIECES}`;
    this.nameInput.value = this.model.getName();
    this.biomeSelect.value = this.model.getBiome();
    this.lengthInput.value = String(len);
    this.q('[data-role="tc-len-val"]').textContent = String(len);
    this.q('[data-role="tc-finish"]').textContent = `FINISH (${Math.round(len / 25)}m)`;
    this.parInput.value = String(this.model.getParTime());
    for (const [kind, btn] of this.addBtns) {
      btn.disabled = stats.totalPieces >= MAX_CREATOR_PIECES || (kind === 'bump' && stats.bumpCount >= MAX_CREATOR_BUMPS);
    }
    this.laneEl.innerHTML = this.model.getPieces().map((p) => {
      const meta = PIECE_META[p.kind];
      const leftPct = Math.max(2, Math.min(98, (p.x / len) * 100)).toFixed(2);
      return `<div class="fe-tc-chip" data-piece-id="${p.id}" style="left:${leftPct}%;border-color:${meta.color}" title="${meta.label} @ ${p.x}"><span>${meta.label}</span><button type="button" class="fe-tc-del" data-remove-id="${p.id}" aria-label="Remove ${meta.label}">×</button></div>`;
    }).join('');
    this.codeInput.value = this.model.exportCode();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.copyTimer) clearTimeout(this.copyTimer);
    while (this.unsubs.length > 0) this.unsubs.pop()?.();
    this.overlay.remove();
  }

  private bind(target: EventTarget, event: string, fn: EventListener): void {
    target.addEventListener(event, fn);
    this.unsubs.push(() => target.removeEventListener(event, fn));
  }

  private readonly onCardClick = (e: Event): void => {
    const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('button');
    if (!btn) return;
    if (btn.dataset.add) { if (this.model.addPiece(btn.dataset.add as CreatorPieceKind)) this.refresh(); return; }
    if (btn.dataset.preset) { this.model.loadPreset(btn.dataset.preset as CreatorPresetId); this.refresh(); return; }
    if (btn.dataset.removeId) { if (this.model.removePiece(btn.dataset.removeId)) this.refresh(); return; }
    const role = btn.dataset.role;
    if (role === 'tc-close') this.close();
    else if (role === 'tc-clear') { this.model.clearPieces(); this.refresh(); }
    else if (role === 'tc-copy') this.handleCopy();
    else if (role === 'tc-playtest') {
      const stage = this.model.toStageDefinition();
      const code = this.model.exportCode();
      this.close();
      this.callbacks.onPlaytest?.(stage, code);
    }
  };

  private readonly onLanePointerDown = (e: PointerEvent): void => {
    if ((e.target as Element | null)?.closest('[data-remove-id]')) return;
    const chip = (e.target as Element | null)?.closest<HTMLElement>('[data-piece-id]');
    if (!chip?.dataset.pieceId) return;
    e.preventDefault();
    this.dragId = chip.dataset.pieceId;
    this.dragChip = chip;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (!this.dragId || !this.dragChip) return;
    const rect = this.laneEl.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const len = this.model.getLength();
    if (!this.model.movePiece(this.dragId, frac * len)) return;
    const updated = this.model.getPieces().find((p) => p.id === this.dragId);
    if (updated) {
      this.dragChip.style.left = `${Math.max(2, Math.min(98, (updated.x / len) * 100)).toFixed(2)}%`;
      this.dragChip.title = `${PIECE_META[updated.kind].label} @ ${updated.x}`;
    }
    this.codeInput.value = this.model.exportCode();
  };

  private readonly onPointerUp = (): void => {
    if (!this.dragId) return;
    this.dragId = null;
    this.dragChip = null;
    this.refresh();
  };

  private handleCopy(): void {
    try { void navigator.clipboard?.writeText(this.codeInput.value)?.catch(() => {}); } catch { /* ignore */ }
    this.copyBtn.textContent = 'Copied!';
    if (this.copyTimer) clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout(() => { if (!this.disposed) this.copyBtn.textContent = 'Copy Code'; }, 1200);
  }

  private q<T extends HTMLElement>(sel: string): T {
    const el = this.overlay.querySelector<T>(sel);
    if (!el) throw new Error(`TrackCreatorModal missing: ${sel}`);
    return el;
  }
}
