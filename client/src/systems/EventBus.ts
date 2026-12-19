import Phaser from 'phaser';
import { GameEvents } from '../constants/events';
import type { GameEventPayloads } from '../constants/events';

type EventListener<E extends GameEvents> = (payload: GameEventPayloads[E]) => void;

/** Provides typed subscriptions and emissions for game-wide events. */
class TypedEventBus {
  private readonly emitter = new Phaser.Events.EventEmitter();

  on<E extends GameEvents>(event: E, listener: EventListener<E>, context?: object): this {
    this.emitter.on(event, listener, context);
    return this;
  }

  off<E extends GameEvents>(event: E, listener?: EventListener<E>, context?: object): this {
    this.emitter.off(event, listener, context);
    return this;
  }

  once<E extends GameEvents>(event: E, listener: EventListener<E>, context?: object): this {
    this.emitter.once(event, listener, context);
    return this;
  }

  emit<E extends GameEvents>(event: E, payload: GameEventPayloads[E]): boolean {
    return this.emitter.emit(event, payload);
  }
}

export const eventBus = new TypedEventBus();
