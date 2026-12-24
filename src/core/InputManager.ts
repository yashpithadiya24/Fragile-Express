import type { EventBus } from './EventBus';

export interface InputState {
  gas: boolean;
  brake: boolean;
  throttle: number;
}

const GAS_KEYS = new Set(['KeyD', 'ArrowRight']);
const BRAKE_KEYS = new Set(['KeyA', 'ArrowLeft']);

function isTextInputFocused(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

/**
 * Unified keyboard and multi-touch pointer pedal input manager.
 */
export class InputManager {
  private readonly bus: EventBus;
  private readonly keysHeld = new Set<string>();
  private readonly brakePointers = new Set<number>();
  private readonly gasPointers = new Set<number>();
  private readonly pedalCleanups = new Set<() => void>();

  private lastState: InputState = { gas: false, brake: false, throttle: 0 };
  private disposed = false;

  constructor(bus: EventBus) {
    this.bus = bus;

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
      window.addEventListener('blur', this.clearAllInputs);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  getState(): InputState {
    return { ...this.lastState };
  }

  bindPedals(brakeBtn: HTMLElement, gasBtn: HTMLElement): () => void {
    const unbindBrake = this.bindSinglePedal(brakeBtn, this.brakePointers);
    const unbindGas = this.bindSinglePedal(gasBtn, this.gasPointers);

    const cleanup = (): void => {
      unbindBrake();
      unbindGas();
      this.pedalCleanups.delete(cleanup);
      this.syncAndEmit();
    };

    this.pedalCleanups.add(cleanup);
    return cleanup;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    for (const cleanup of [...this.pedalCleanups]) {
      cleanup();
    }
    this.pedalCleanups.clear();

    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.clearAllInputs);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }

    this.keysHeld.clear();
    this.brakePointers.clear();
    this.gasPointers.clear();
  }

  private bindSinglePedal(
    button: HTMLElement,
    activePointers: Set<number>,
  ): () => void {
    const onPointerDown = (event: PointerEvent): void => {
      if (this.disposed) {
        return;
      }
      event.preventDefault();
      activePointers.add(event.pointerId);
      button.classList.add('active');
      this.syncAndEmit();
    };

    const releasePointer = (event: PointerEvent): void => {
      if (!activePointers.delete(event.pointerId)) {
        return;
      }
      if (activePointers.size === 0) {
        button.classList.remove('active');
      }
      this.syncAndEmit();
    };

    button.addEventListener('pointerdown', onPointerDown);
    button.addEventListener('pointerup', releasePointer);
    button.addEventListener('pointercancel', releasePointer);
    button.addEventListener('pointerleave', releasePointer);

    return () => {
      button.removeEventListener('pointerdown', onPointerDown);
      button.removeEventListener('pointerup', releasePointer);
      button.removeEventListener('pointercancel', releasePointer);
      button.removeEventListener('pointerleave', releasePointer);
      activePointers.clear();
      button.classList.remove('active');
    };
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.disposed || isTextInputFocused()) {
      return;
    }

    if (event.code === 'ArrowRight' || event.code === 'ArrowLeft') {
      event.preventDefault();
    }

    if (event.code === 'KeyR' && !event.repeat) {
      this.bus.emit('RESTART_REQUESTED', { immediate: true });
      return;
    }

    if (GAS_KEYS.has(event.code) || BRAKE_KEYS.has(event.code)) {
      this.keysHeld.add(event.code);
      this.syncAndEmit();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (this.disposed || isTextInputFocused()) {
      return;
    }
    if (this.keysHeld.delete(event.code)) {
      this.syncAndEmit();
    }
  };

  private readonly onVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.clearAllInputs();
    }
  };

  private readonly clearAllInputs = (): void => {
    this.keysHeld.clear();
    this.brakePointers.clear();
    this.gasPointers.clear();

    if (typeof document !== 'undefined') {
      for (const el of document.querySelectorAll('.pedal-btn.active')) {
        el.classList.remove('active');
      }
    }

    this.syncAndEmit();
  };

  private syncAndEmit(): void {
    let keyGas = false;
    let keyBrake = false;
    for (const code of this.keysHeld) {
      if (GAS_KEYS.has(code)) keyGas = true;
      if (BRAKE_KEYS.has(code)) keyBrake = true;
    }

    const gas = keyGas || this.gasPointers.size > 0;
    const brake = keyBrake || this.brakePointers.size > 0;
    const throttle = (gas ? 1 : 0) - (brake ? 1 : 0);

    if (
      gas === this.lastState.gas &&
      brake === this.lastState.brake &&
      throttle === this.lastState.throttle
    ) {
      return;
    }

    this.lastState = { gas, brake, throttle };
    this.bus.emit('INPUT_CHANGED', this.getState());
  }
}
