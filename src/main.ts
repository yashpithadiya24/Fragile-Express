import './styles.css';
import { EventBus } from './core/EventBus';
import { GameState } from './core/GameState';
import { gameConfig } from './data/gameConfig';

function bootstrap(): void {
  const bus = new EventBus();
  const gameState = new GameState(bus);

  bus.on('GAME_STATE_CHANGED', ({ prev, next }) => {
    console.info(`[Fragile Express] State changed: ${prev} -> ${next}`);
  });

  console.info(
    `[Fragile Express] Config v${gameConfig.version} loaded (${gameConfig.vehicles.length} vehicles, ${gameConfig.traps.length} traps)`,
  );

  gameState.transition('READY');
}

bootstrap();
