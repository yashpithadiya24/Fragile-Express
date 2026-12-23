import { EventBus, type GamePhase } from './EventBus';

const ALLOWED_TRANSITIONS: Readonly<Record<GamePhase, readonly GamePhase[]>> = {
  BOOT: ['READY'],
  READY: ['PLAY', 'GARAGE'],
  PLAY: ['WIN', 'FAIL', 'READY', 'GARAGE'],
  WIN: ['READY', 'PLAY', 'GARAGE'],
  FAIL: ['READY', 'PLAY', 'GARAGE'],
  GARAGE: ['READY', 'PLAY'],
};

/**
 * Finite state machine governing the top-level Fragile Express game phase.
 */
export class GameState {
  private currentPhase: GamePhase;
  private readonly bus: EventBus;

  constructor(bus: EventBus, initialPhase: GamePhase = 'BOOT') {
    this.bus = bus;
    this.currentPhase = initialPhase;
  }

  get phase(): GamePhase {
    return this.currentPhase;
  }

  is(phase: GamePhase): boolean {
    return this.currentPhase === phase;
  }

  canTransition(next: GamePhase): boolean {
    if (next === this.currentPhase) {
      return false;
    }
    return ALLOWED_TRANSITIONS[this.currentPhase].includes(next);
  }

  transition(next: GamePhase): boolean {
    if (!this.canTransition(next)) {
      return false;
    }

    const prev = this.currentPhase;
    this.currentPhase = next;
    this.bus.emit('GAME_STATE_CHANGED', { prev, next });
    return true;
  }
}

/**
 * Compute the 0-3 star rating for a completed delivery run.
 */
export function computeStarRating(
  cargoRemaining: number,
  cargoTotal: number,
  timeSeconds: number,
  parTimeSeconds: number,
): 0 | 1 | 2 | 3 {
  if (cargoRemaining <= 0 || cargoTotal <= 0) {
    return 0;
  }
  if (cargoRemaining === cargoTotal && timeSeconds <= parTimeSeconds) {
    return 3;
  }
  if (cargoRemaining === cargoTotal) {
    return 2;
  }
  return 1;
}
